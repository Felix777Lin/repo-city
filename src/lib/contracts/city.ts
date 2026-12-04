/**
 * 城市数据契约（唯一事实来源）
 *
 * 语义口径：
 * - 高度 = 默认分支上可达的 commit 总数（对数压缩，20 万封顶）
 * - 底面积 = 仓库大小（diskUsage，KB）
 * - 颜色 = 主语言（GitHub linguist 颜色）
 * - fork 不计入城市；archived 保留但灰显；公开版不含私有仓库
 * - 任何视觉参数都必须由 payload 确定性推导，禁止随机
 */

export type CityScope = "public" | "self";

export type RepoSource = "graphql" | "rest" | "capped" | "unknown";

/** 单个仓库的指标，前端只消费这一种仓库形态 */
export interface RepoMetric {
  /** 归一化后的 owner/name（小写） */
  nameWithOwner: string;
  /** 默认分支名，空仓库为 null */
  branch: string | null;
  /** 默认分支 commit 总数（已按 COMMIT_CAP 封顶） */
  commits: number;
  /** 原始 commit 数超过上限 */
  commitsCapped: boolean;
  stars: number;
  /** 仓库大小（KB） */
  sizeKb: number;
  language: string | null;
  /** GitHub linguist 颜色，无语言时为 null */
  languageColor: string | null;
  pushedAt: string | null;
  archived: boolean;
  fork: boolean;
  /** public / private / internal */
  visibility: string;
  source: RepoSource;
  /** 数据缺失（超时/限流/未取到），前端按最小高度绘制并标注 */
  unknown: boolean;
}

export interface CityProfile {
  login: string;
  name: string | null;
  avatarUrl: string;
  bio: string | null;
  followers: number;
  publicRepos: number;
}

export interface CityStats {
  repos: number;
  commits: number;
  capped: number;
  unknown: number;
}

export interface CityPayload {
  login: string;
  generatedAt: string;
  scope: CityScope;
  /** 返回的是过期快照 */
  stale: boolean;
  /** 部分仓库未加载（预算/超时/限流） */
  partial: boolean;
  /** 布局种子，由 login 确定性派生 */
  seed: number;
  stats: CityStats;
  profile: CityProfile;
  repos: RepoMetric[];
}

export const COMMIT_CAP = 200_000;

/** 预生成城市索引（public/cities/index.json） */
export interface CityIndexEntry {
  login: string;
  name: string | null;
  avatarUrl: string;
  repos: number;
  commits: number;
  generatedAt: string;
  partial: boolean;
}

export interface CityIndex {
  generatedAt: string;
  cities: CityIndexEntry[];
}

export class CityContractError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CityContractError";
  }
}

function fail(path: string, expected: string, value: unknown): never {
  throw new CityContractError(`${path} 期望 ${expected}，实际 ${JSON.stringify(value)}`);
}

function asString(value: unknown, path: string): string {
  if (typeof value !== "string") fail(path, "string", value);
  return value;
}

function asNullableString(value: unknown, path: string): string | null {
  if (value === null) return null;
  return asString(value, path);
}

function asNumber(value: unknown, path: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) fail(path, "number", value);
  return value;
}

function asBoolean(value: unknown, path: string): boolean {
  if (typeof value !== "boolean") fail(path, "boolean", value);
  return value;
}

function asRecord(value: unknown, path: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    fail(path, "object", value);
  }
  return value as Record<string, unknown>;
}

function parseProfile(input: unknown, path: string): CityProfile {
  const value = asRecord(input, path);
  return {
    login: asString(value.login, `${path}.login`),
    name: asNullableString(value.name, `${path}.name`),
    avatarUrl: asString(value.avatarUrl, `${path}.avatarUrl`),
    bio: asNullableString(value.bio, `${path}.bio`),
    followers: asNumber(value.followers, `${path}.followers`),
    publicRepos: asNumber(value.publicRepos, `${path}.publicRepos`),
  };
}

function parseRepo(input: unknown, path: string): RepoMetric {
  const value = asRecord(input, path);
  const source = asString(value.source, `${path}.source`);
  if (!["graphql", "rest", "capped", "unknown"].includes(source)) {
    fail(`${path}.source`, "graphql|rest|capped|unknown", source);
  }
  return {
    nameWithOwner: asString(value.nameWithOwner, `${path}.nameWithOwner`),
    branch: asNullableString(value.branch, `${path}.branch`),
    commits: asNumber(value.commits, `${path}.commits`),
    commitsCapped: asBoolean(value.commitsCapped, `${path}.commitsCapped`),
    stars: asNumber(value.stars, `${path}.stars`),
    sizeKb: asNumber(value.sizeKb, `${path}.sizeKb`),
    language: asNullableString(value.language, `${path}.language`),
    languageColor: asNullableString(value.languageColor, `${path}.languageColor`),
    pushedAt: asNullableString(value.pushedAt, `${path}.pushedAt`),
    archived: asBoolean(value.archived, `${path}.archived`),
    fork: asBoolean(value.fork, `${path}.fork`),
    visibility: asString(value.visibility, `${path}.visibility`),
    source: source as RepoSource,
    unknown: asBoolean(value.unknown, `${path}.unknown`),
  };
}

/** BFF 出口校验，防止 GitHub 字段缺失直接打到渲染层 */
export function parseCityPayload(input: unknown): CityPayload {
  const value = asRecord(input, "payload");
  const scope = asString(value.scope, "payload.scope");
  if (scope !== "public" && scope !== "self") {
    fail("payload.scope", "public|self", scope);
  }
  if (!Array.isArray(value.repos)) {
    fail("payload.repos", "array", value.repos);
  }
  const stats = asRecord(value.stats, "payload.stats");
  return {
    login: asString(value.login, "payload.login"),
    generatedAt: asString(value.generatedAt, "payload.generatedAt"),
    scope,
    stale: asBoolean(value.stale, "payload.stale"),
    partial: asBoolean(value.partial, "payload.partial"),
    seed: asNumber(value.seed, "payload.seed"),
    stats: {
      repos: asNumber(stats.repos, "payload.stats.repos"),
      commits: asNumber(stats.commits, "payload.stats.commits"),
      capped: asNumber(stats.capped, "payload.stats.capped"),
      unknown: asNumber(stats.unknown, "payload.stats.unknown"),
    },
    profile: parseProfile(value.profile, "payload.profile"),
    repos: value.repos.map((repo, index) => parseRepo(repo, `payload.repos[${index}]`)),
  };
}

/** 校验预生成城市索引 */
export function parseCityIndex(input: unknown): CityIndex {
  const value = asRecord(input, "index");
  if (!Array.isArray(value.cities)) fail("index.cities", "array", value.cities);
  return {
    generatedAt: asString(value.generatedAt, "index.generatedAt"),
    cities: value.cities.map((entry, index) => {
      const city = asRecord(entry, `index.cities[${index}]`);
      return {
        login: asString(city.login, `index.cities[${index}].login`),
        name: asNullableString(city.name, `index.cities[${index}].name`),
        avatarUrl: asString(city.avatarUrl, `index.cities[${index}].avatarUrl`),
        repos: asNumber(city.repos, `index.cities[${index}].repos`),
        commits: asNumber(city.commits, `index.cities[${index}].commits`),
        generatedAt: asString(city.generatedAt, `index.cities[${index}].generatedAt`),
        partial: asBoolean(city.partial, `index.cities[${index}].partial`),
      };
    }),
  };
}
