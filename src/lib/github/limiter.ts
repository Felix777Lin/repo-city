/**
 * GitHub 上游调用：并发 / 速率 / 退避 / 熔断（浏览器与 CLI 共用）
 *
 * 不依赖 Node API；限流状态为模块级内存状态，页面刷新即重置。
 */

const MAX_CONCURRENCY = 4;
const RATE_PER_SECOND = 5;
const MAX_CONSECUTIVE_FAILURES = 5;
const CIRCUIT_OPEN_MS = 60_000;

let active = 0;
const waiters: Array<() => void> = [];
let tokens = RATE_PER_SECOND;
let lastRefill = Date.now();
let consecutiveFailures = 0;
let circuitOpenUntil = 0;
let requestCount = 0;

export class UpstreamError extends Error {
  status: number;
  rateLimited: boolean;

  constructor(message: string, status = 0, rateLimited = false) {
    super(message);
    this.name = "UpstreamError";
    this.status = status;
    this.rateLimited = rateLimited;
  }
}

export class CircuitOpenError extends Error {
  constructor() {
    super("GitHub 调用熔断中，请稍后重试");
    this.name = "CircuitOpenError";
  }
}

export function resetRequestCount(): void {
  requestCount = 0;
}

export function getRequestCount(): number {
  return requestCount;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function backoffMs(attempt: number): number {
  return 1000 * Math.pow(2, attempt - 1) + Math.floor(Math.random() * 250);
}

function openCircuit(): void {
  circuitOpenUntil = Date.now() + CIRCUIT_OPEN_MS;
}

async function acquireSlot(): Promise<void> {
  if (active < MAX_CONCURRENCY) {
    active++;
    return;
  }
  await new Promise<void>((resolve) => {
    waiters.push(() => {
      active++;
      resolve();
    });
  });
}

function releaseSlot(): void {
  active--;
  const next = waiters.shift();
  if (next) next();
}

async function takeToken(): Promise<void> {
  for (;;) {
    const now = Date.now();
    const elapsedSeconds = (now - lastRefill) / 1000;
    if (elapsedSeconds > 0) {
      tokens = Math.min(RATE_PER_SECOND, tokens + elapsedSeconds * RATE_PER_SECOND);
      lastRefill = now;
    }
    if (tokens >= 1) {
      tokens -= 1;
      return;
    }
    await sleep(Math.ceil(((1 - tokens) / RATE_PER_SECOND) * 1000));
  }
}

function isRateLimited(response: Response): boolean {
  if (response.status === 429) return true;
  if (response.status !== 403) return false;
  return (
    response.headers.get("x-ratelimit-remaining") === "0" ||
    response.headers.get("retry-after") !== null
  );
}

function retryAfterMs(response: Response): number | null {
  const retryAfter = response.headers.get("retry-after");
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
    const date = Date.parse(retryAfter);
    if (Number.isFinite(date)) return Math.max(0, date - Date.now());
  }
  const reset = response.headers.get("x-ratelimit-reset");
  if (reset) {
    const resetMs = Number(reset) * 1000;
    if (Number.isFinite(resetMs)) return Math.max(0, resetMs - Date.now());
  }
  return null;
}

export async function upstreamFetch(
  url: string,
  init: RequestInit,
  timeoutMs = 10_000,
  maxAttempts = 3
): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    if (Date.now() < circuitOpenUntil) throw new CircuitOpenError();
    await acquireSlot();
    await takeToken();
    requestCount += 1;

    let response: Response;
    try {
      response = await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(timeoutMs),
        cache: "no-store",
      });
    } catch (error) {
      releaseSlot();
      consecutiveFailures++;
      if (consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) openCircuit();
      if (attempt >= maxAttempts) {
        throw new UpstreamError(error instanceof Error ? error.message : "network error");
      }
      await sleep(backoffMs(attempt));
      continue;
    }
    releaseSlot();

    if (response.ok) {
      consecutiveFailures = 0;
      return response;
    }

    if (isRateLimited(response) || response.status >= 500) {
      consecutiveFailures++;
      if (consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) openCircuit();
      if (attempt >= maxAttempts) {
        throw new UpstreamError(
          `GitHub 请求失败 ${response.status}`,
          response.status,
          isRateLimited(response)
        );
      }
      const wait = retryAfterMs(response) ?? backoffMs(attempt);
      if (response.body) await response.body.cancel().catch(() => undefined);
      await sleep(wait);
      continue;
    }

    consecutiveFailures = 0;
    return response;
  }
}
