/**
 * 预生成城市快照
 *
 * 用法：
 *   npm run generate:cities                 # 生成 scripts/cities.json 中全部 login
 *   npm run generate:city -- --login octocat
 *   npm run generate:cities -- --max-repos 10
 *
 * 有 token（CITY_GITHUB_TOKEN / GITHUB_TOKEN）时走 GraphQL 全量生成；
 * 无 token 时走匿名 REST（60 次/小时），默认每个城市限制 10 个仓库。
 */

import fs from "node:fs";
import path from "node:path";
import { CityIndex, CityIndexEntry, CityPayload, RepoMetric, parseCityPayload } from "../src/lib/contracts/city";
import { buildCityPayload } from "../src/lib/city/build-payload";
import {
  fetchOwnerPage,
  GithubNotFoundError,
  GithubRateLimitError,
  RepoSeed,
} from "../src/lib/github/city-query";
import {
  RestNotFoundError,
  RestRepo,
  countCommitsRest,
  fetchReposRest,
  fetchUserRest,
  restRepoToMetric,
} from "../src/lib/github/rest";
import { getRequestCount, resetRequestCount } from "../src/lib/github/limiter";

const ROOT = process.cwd();
const CITIES_FILE = path.join(ROOT, "scripts", "cities.json");
const DEFAULT_OUT = path.join(ROOT, "public", "cities");
const COMMIT_REUSE_MS = 7 * 24 * 60 * 60 * 1000;

interface CitiesConfig {
  logins: string[];
  maxRepos?: number;
}

interface Args {
  all: boolean;
  logins: string[];
  maxRepos: number | null;
  outDir: string;
}

function parseArgs(argv: string[]): Args {
  const args: Args = { all: false, logins: [], maxRepos: null, outDir: DEFAULT_OUT };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--all") args.all = true;
    else if (arg === "--login") args.logins.push(...(argv[++i] ?? "").split(",").filter(Boolean));
    else if (arg === "--max-repos") args.maxRepos = Number(argv[++i]);
    else if (arg === "--out") args.outDir = path.resolve(ROOT, argv[++i] ?? DEFAULT_OUT);
  }
  return args;
}

function readConfig(): CitiesConfig {
  return JSON.parse(fs.readFileSync(CITIES_FILE, "utf8")) as CitiesConfig;
}

function readPrevious(outDir: string, login: string): CityPayload | null {
  const file = path.join(outDir, `${login.toLowerCase()}.json`);
  if (!fs.existsSync(file)) return null;
  try {
    return parseCityPayload(JSON.parse(fs.readFileSync(file, "utf8")));
  } catch {
    return null;
  }
}

function seedToMetric(seed: RepoSeed): RepoMetric {
  return {
    nameWithOwner: seed.nameWithOwner,
    branch: seed.branch,
    commits: seed.commits,
    commitsCapped: false,
    stars: seed.stars,
    sizeKb: seed.sizeKb,
    language: seed.language,
    languageColor: seed.languageColor,
    pushedAt: seed.pushedAt,
    archived: seed.archived,
    fork: seed.fork,
    visibility: seed.visibility,
    source: "graphql",
    unknown: false,
  };
}

async function generateWithToken(login: string, token: string, maxRepos: number): Promise<CityPayload> {
  let after: string | null = null;
  let profile: CityPayload["profile"] | null = null;
  const metrics: RepoMetric[] = [];
  let truncated = false;

  for (let page = 0; page < 10; page++) {
    const data = await fetchOwnerPage(login, after, token);
    if (!data) throw new GithubNotFoundError(login);
    if (!profile) profile = data.profile;
    // 静态快照会提交进公开仓库，只保留公开仓库（token 可能带出自己账号的私有仓库）
    metrics.push(...data.repos.filter((repo) => repo.visibility === "PUBLIC").map(seedToMetric));
    if (!data.hasNextPage) break;
    after = data.endCursor;
    if (metrics.length >= maxRepos) {
      truncated = true;
      break;
    }
  }

  if (!profile) throw new GithubNotFoundError(login);
  const sliced = metrics.slice(0, maxRepos);
  return buildCityPayload({
    login,
    profile,
    repos: sliced,
    scope: "public",
    partial: truncated || metrics.length > maxRepos,
  });
}

async function generateAnonymous(
  login: string,
  maxRepos: number,
  previous: CityPayload | null
): Promise<CityPayload> {
  const token = null;
  const profile = await fetchUserRest(login, token);

  const restRepos: RestRepo[] = [];
  for (let page = 1; page <= 5 && restRepos.length < maxRepos; page++) {
    const list = await fetchReposRest(login, page, token);
    restRepos.push(...list);
    if (list.length < 100) break;
  }

  const truncated = restRepos.length > maxRepos;
  const sliced = restRepos.slice(0, maxRepos);
  const previousByName = new Map(
    (previous?.repos ?? []).map((repo) => [repo.nameWithOwner.toLowerCase(), repo])
  );

  const metrics: RepoMetric[] = [];
  for (const repo of sliced) {
    const metric = restRepoToMetric(repo);
    const cached = previousByName.get(repo.nameWithOwner.toLowerCase());
    const cacheFresh =
      cached &&
      !cached.unknown &&
      cached.pushedAt === repo.pushedAt &&
      previous &&
      Date.now() - Date.parse(previous.generatedAt) < COMMIT_REUSE_MS;

    if (cacheFresh) {
      metric.commits = cached.commits;
      metric.commitsCapped = cached.commitsCapped;
      metric.source = "rest";
      metric.unknown = false;
      metrics.push(metric);
      continue;
    }

    const counted = await countCommitsRest(repo.nameWithOwner, repo.branch, token);
    metric.commits = counted.commits;
    metric.unknown = counted.unknown;
    metric.source = counted.unknown ? "unknown" : "rest";
    metrics.push(metric);
  }

  return buildCityPayload({
    login,
    profile,
    repos: metrics,
    scope: "public",
    partial: truncated || metrics.some((repo) => repo.unknown),
  });
}

function buildIndexEntry(payload: CityPayload): CityIndexEntry {
  return {
    login: payload.profile.login,
    name: payload.profile.name,
    avatarUrl: payload.profile.avatarUrl,
    repos: payload.stats.repos,
    commits: payload.stats.commits,
    generatedAt: payload.generatedAt,
    partial: payload.partial,
  };
}

function writeIndex(outDir: string, entries: CityIndexEntry[]): void {
  const file = path.join(outDir, "index.json");
  const existing = fs.existsSync(file)
    ? (JSON.parse(fs.readFileSync(file, "utf8")) as CityIndex)
    : { generatedAt: new Date().toISOString(), cities: [] };
  const byLogin = new Map(existing.cities.map((entry) => [entry.login.toLowerCase(), entry]));
  for (const entry of entries) byLogin.set(entry.login.toLowerCase(), entry);
  const cities = Array.from(byLogin.values()).sort((a, b) => b.commits - a.commits);
  const index: CityIndex = { generatedAt: new Date().toISOString(), cities };
  fs.writeFileSync(file, `${JSON.stringify(index, null, 2)}\n`, "utf8");
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const config = readConfig();
  const token = process.env.CITY_GITHUB_TOKEN?.trim() || process.env.GITHUB_TOKEN?.trim() || "";
  const maxRepos = args.maxRepos ?? config.maxRepos ?? (token ? 200 : 10);
  const logins = args.logins.length > 0 ? args.logins : config.logins;

  if (logins.length === 0) {
    throw new Error("没有可生成的 login，请检查 scripts/cities.json 或 --login");
  }

  fs.mkdirSync(args.outDir, { recursive: true });
  console.log(`[cities] token=${token ? "yes" : "anonymous"} maxRepos=${maxRepos} count=${logins.length}`);

  const entries: CityIndexEntry[] = [];
  for (const login of logins) {
    resetRequestCount();
    try {
      const previous = readPrevious(args.outDir, login);
      const payload = token
        ? await generateWithToken(login, token, maxRepos)
        : await generateAnonymous(login, maxRepos, previous);
      fs.writeFileSync(
        path.join(args.outDir, `${login.toLowerCase()}.json`),
        `${JSON.stringify(payload, null, 2)}\n`,
        "utf8"
      );
      entries.push(buildIndexEntry(payload));
      console.log(
        `[cities] ${login}: repos=${payload.stats.repos} commits=${payload.stats.commits} capped=${payload.stats.capped} unknown=${payload.stats.unknown} partial=${payload.partial} upstream=${getRequestCount()}`
      );
    } catch (error) {
      if (error instanceof GithubNotFoundError || error instanceof RestNotFoundError) {
        console.error(`[cities] ${login}: 用户不存在，跳过`);
        continue;
      }
      if (error instanceof GithubRateLimitError) {
        console.error(`[cities] ${login}: GitHub 限流，停止本次生成`);
        break;
      }
      console.error(`[cities] ${login}: 生成失败`, error);
    }
  }

  if (entries.length > 0) writeIndex(args.outDir, entries);
  console.log(`[cities] 完成，写入 ${entries.length} 个城市到 ${path.relative(ROOT, args.outDir)}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
