/**
 * GitHub GraphQL 批量取数
 *
 * 一次请求用别名同时查多个仓库，减少请求次数；失败按仓库粒度回报，
 * 单个仓库不存在不会影响其它仓库。
 */

import { CONFIG } from "../config.js";

export class GitHubAuthError extends Error {
  constructor(message = "GitHub Token 无效或已过期") {
    super(message);
    this.name = "GitHubAuthError";
  }
}

class GitHubRateLimitError extends Error {
  constructor(message = "GitHub API 触发限流，请稍后重试") {
    super(message);
    this.name = "GitHubRateLimitError";
  }
}

const REPO_FIELDS = `
  nameWithOwner
  pushedAt
  isArchived
  primaryLanguage { name color }
  defaultBranchRef {
    name
    target {
      ... on Commit {
        history(first: 1) { totalCount }
      }
    }
  }
`;

/** 仓库名只允许 GitHub 合法字符，防止拼进 GraphQL 查询时注入 */
function assertSafeName(value) {
  if (!/^[A-Za-z0-9._-]+$/.test(value)) {
    throw new Error(`非法的仓库标识：${value}`);
  }
}

function buildQuery(entries) {
  const aliases = entries
    .map((entry, index) => {
      assertSafeName(entry.owner);
      assertSafeName(entry.name);
      return `repo${index}: repository(owner: "${entry.owner}", name: "${entry.name}") { ${REPO_FIELDS} }`;
    })
    .join("\n");
  return `query BatchRepos {\n${aliases}\n}`;
}

function chunk(items, size) {
  const result = [];
  for (let index = 0; index < items.length; index += size) {
    result.push(items.slice(index, index + size));
  }
  return result;
}

function toMetric(entry, node) {
  const commitCount = node.defaultBranchRef?.target?.history?.totalCount;
  return {
    id: entry.id,
    nameWithOwner: node.nameWithOwner ?? `${entry.owner}/${entry.name}`,
    branch: node.defaultBranchRef?.name ?? null,
    commits: Number.isFinite(commitCount) ? commitCount : 0,
    pushedAt: node.pushedAt ?? null,
    language: node.primaryLanguage?.name ?? null,
    languageColor: node.primaryLanguage?.color ?? null,
    archived: Boolean(node.isArchived),
    fetchedAt: Date.now(),
  };
}

async function requestBatch(entries, token) {
  const response = await fetch(CONFIG.github.endpoint, {
    method: "POST",
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": "gitrepocity",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    body: JSON.stringify({ query: buildQuery(entries) }),
    signal: AbortSignal.timeout(CONFIG.github.requestTimeoutMs),
    cache: "no-store",
    // 不携带任何 Cookie，也不把当前页面地址作为 Referer 泄露给 GitHub
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });

  if (response.status === 401) {
    throw new GitHubAuthError();
  }
  if (response.status === 403 || response.status === 429) {
    const remaining = response.headers.get("x-ratelimit-remaining");
    if (response.status === 429 || remaining === "0") {
      throw new GitHubRateLimitError();
    }
  }
  if (!response.ok) {
    throw new Error(`GitHub 请求失败（HTTP ${response.status}）`);
  }

  const body = await response.json();
  const metrics = new Map();
  const errors = new Map();

  // 每个别名对应一个仓库：repo0 → entries[0]
  const failedAliases = new Set();
  if (Array.isArray(body.errors)) {
    for (const error of body.errors) {
      const alias = Array.isArray(error.path) ? String(error.path[0]) : null;
      if (!alias) continue;
      const index = Number(alias.replace("repo", ""));
      const entry = entries[index];
      if (!entry) continue;
      failedAliases.add(alias);
      const notFound = error.type === "NOT_FOUND";
      errors.set(
        entry.id,
        notFound ? "仓库不存在或无访问权限" : error.message || "查询失败"
      );
    }
  }

  const data = body.data ?? {};
  entries.forEach((entry, index) => {
    const alias = `repo${index}`;
    if (failedAliases.has(alias)) return;
    const node = data[alias];
    if (!node) {
      errors.set(entry.id, "仓库不存在或无访问权限");
      return;
    }
    metrics.set(entry.id, toMetric(entry, node));
  });

  return { metrics, errors };
}

/**
 * 批量拉取仓库指标
 * @param {{id: string, owner: string, name: string}[]} entries
 * @param {string} token
 * @returns {Promise<{metrics: Map<string, object>, errors: Map<string, string>}>}
 */
export async function fetchRepoBatch(entries, token) {
  if (!token) throw new GitHubAuthError("未配置 GitHub Token");

  const metrics = new Map();
  const errors = new Map();

  for (const batch of chunk(entries, CONFIG.github.batchSize)) {
    const result = await requestBatch(batch, token);
    result.metrics.forEach((value, key) => metrics.set(key, value));
    result.errors.forEach((value, key) => errors.set(key, value));
  }

  return { metrics, errors };
}

const TREE_ENDPOINT = "https://api.github.com/repos";

const headersFor = (token) => ({
  Accept: "application/vnd.github+json",
  Authorization: `Bearer ${token}`,
  "User-Agent": "gitrepocity",
  "X-GitHub-Api-Version": "2022-11-28",
});

/**
 * 拉取一个仓库的完整文件树，并按一级目录汇总。
 * 一次请求拿到全部路径，比逐个目录查询省下大量配额。
 */
async function fetchTreeSummary(entry, token) {
  const branch = entry.branch;
  if (!branch) return { folders: [], rootFiles: 0, truncated: false };

  const url = `${TREE_ENDPOINT}/${encodeURIComponent(entry.owner)}/${encodeURIComponent(
    entry.name
  )}/git/trees/${encodeURIComponent(branch)}?recursive=1`;
  const response = await fetch(url, {
    headers: headersFor(token),
    signal: AbortSignal.timeout(CONFIG.github.requestTimeoutMs),
    cache: "no-store",
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });

  // 空仓库（没有任何提交）会返回 404/409，视作没有目录结构
  if (response.status === 404 || response.status === 409) {
    return { folders: [], rootFiles: 0, truncated: false };
  }
  if (response.status === 401) throw new GitHubAuthError();
  if (!response.ok) {
    throw new Error(`读取仓库结构失败（HTTP ${response.status}）`);
  }

  const body = await response.json();
  const counters = new Map();
  let rootFiles = 0;

  for (const item of body.tree ?? []) {
    if (item.type !== "blob") continue;
    const slash = item.path.indexOf("/");
    if (slash === -1) {
      rootFiles += 1;
      continue;
    }
    const name = item.path.slice(0, slash);
    counters.set(name, (counters.get(name) ?? 0) + 1);
  }

  const folders = Array.from(counters, ([name, files]) => ({ name, files })).sort(
    (a, b) => b.files - a.files
  );

  return { folders, rootFiles, truncated: Boolean(body.truncated) };
}

/**
 * 并发拉取多个仓库的目录结构
 * @param {{id: string, owner: string, name: string, branch: string|null}[]} entries
 * @param {string} token
 * @param {number} concurrency 同时进行的请求数
 * @returns {Promise<{summaries: Map<string, object>, errors: Map<string, string>}>}
 */
export async function fetchFolderSummaries(entries, token, concurrency = 4) {
  const summaries = new Map();
  const errors = new Map();
  let cursor = 0;

  async function worker() {
    while (cursor < entries.length) {
      const entry = entries[cursor];
      cursor += 1;
      try {
        summaries.set(entry.id, await fetchTreeSummary(entry, token));
      } catch (error) {
        errors.set(entry.id, error instanceof Error ? error.message : "读取目录失败");
      }
    }
  }

  const workers = Array.from(
    { length: Math.min(concurrency, entries.length) },
    () => worker()
  );
  await Promise.all(workers);

  return { summaries, errors };
}
