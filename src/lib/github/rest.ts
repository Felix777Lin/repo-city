/**
 * GitHub REST 客户端（浏览器与 CLI 共用）
 *
 * 用途：无 token 预生成、GraphQL 不可用时的兜底。
 * commit 总数通过 `per_page=1` 响应头的 Link rel="last" 推断。
 */

import { CityProfile, RepoMetric } from "@/lib/contracts/city";
import { upstreamFetch, UpstreamError } from "./limiter";

const REST_BASE = "https://api.github.com";

export class RestNotFoundError extends Error {
  constructor(login: string) {
    super(`GitHub 用户不存在: ${login}`);
    this.name = "RestNotFoundError";
  }
}

function headers(token?: string | null): Record<string, string> {
  const base: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "repo-city",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (token) base.Authorization = `Bearer ${token}`;
  return base;
}

interface RestUserResponse {
  login: string;
  name: string | null;
  avatar_url: string;
  bio: string | null;
  followers: number;
  public_repos: number;
}

export async function fetchUserRest(login: string, token?: string | null): Promise<CityProfile> {
  const response = await upstreamFetch(
    `${REST_BASE}/users/${encodeURIComponent(login)}`,
    { headers: headers(token) },
    8_000
  );
  if (response.status === 404) throw new RestNotFoundError(login);
  if (!response.ok) throw new UpstreamError(`REST 用户请求失败 ${response.status}`, response.status);
  const data = (await response.json()) as RestUserResponse;
  return {
    login: data.login,
    name: data.name ?? null,
    avatarUrl: data.avatar_url,
    bio: data.bio ?? null,
    followers: data.followers ?? 0,
    publicRepos: data.public_repos ?? 0,
  };
}

interface RestRepoResponse {
  full_name: string;
  name: string;
  default_branch: string | null;
  stargazers_count: number;
  size: number;
  language: string | null;
  pushed_at: string | null;
  archived: boolean;
  fork: boolean;
  visibility?: string;
  private?: boolean;
}

export interface RestRepo {
  nameWithOwner: string;
  branch: string | null;
  stars: number;
  sizeKb: number;
  language: string | null;
  pushedAt: string | null;
  archived: boolean;
  fork: boolean;
  visibility: string;
}

export async function fetchReposRest(
  login: string,
  page: number,
  token?: string | null
): Promise<RestRepo[]> {
  const response = await upstreamFetch(
    `${REST_BASE}/users/${encodeURIComponent(login)}/repos?per_page=100&page=${page}&type=owner&sort=pushed`,
    { headers: headers(token) },
    10_000
  );
  if (!response.ok) throw new UpstreamError(`REST 仓库请求失败 ${response.status}`, response.status);
  const data = (await response.json()) as RestRepoResponse[];
  return data.map((repo) => ({
    nameWithOwner: repo.full_name,
    branch: repo.default_branch,
    stars: repo.stargazers_count ?? 0,
    sizeKb: repo.size ?? 0,
    language: repo.language,
    pushedAt: repo.pushed_at,
    archived: Boolean(repo.archived),
    fork: Boolean(repo.fork),
    visibility: repo.visibility ?? (repo.private ? "private" : "public"),
  }));
}

/** REST 仓库 → RepoMetric，commit 待补（unknown 占位） */
export function restRepoToMetric(repo: RestRepo): RepoMetric {
  return {
    nameWithOwner: repo.nameWithOwner,
    branch: repo.branch,
    commits: 0,
    commitsCapped: false,
    stars: repo.stars,
    sizeKb: repo.sizeKb,
    language: repo.language,
    languageColor: null,
    pushedAt: repo.pushedAt,
    archived: repo.archived,
    fork: repo.fork,
    visibility: repo.visibility,
    source: "unknown",
    unknown: true,
  };
}

export interface CommitCount {
  commits: number;
  unknown: boolean;
}

function parseLastPage(linkHeader: string | null): number | null {
  if (!linkHeader) return null;
  const match = /[?&]page=(\d+)[^>]*>;\s*rel="last"/.exec(linkHeader);
  if (!match) return null;
  const page = Number(match[1]);
  return Number.isFinite(page) ? page : null;
}

export async function countCommitsRest(
  nameWithOwner: string,
  branch: string | null,
  token?: string | null
): Promise<CommitCount> {
  if (!branch) return { commits: 0, unknown: false };
  try {
    const response = await upstreamFetch(
      `${REST_BASE}/repos/${nameWithOwner}/commits?sha=${encodeURIComponent(branch)}&per_page=1&page=1`,
      { headers: headers(token) },
      2_500,
      2
    );
    if (response.status === 409) return { commits: 0, unknown: false };
    if (response.status === 404) return { commits: 0, unknown: true };
    if (!response.ok) return { commits: 0, unknown: true };

    const lastPage = parseLastPage(response.headers.get("link"));
    if (lastPage !== null) return { commits: lastPage, unknown: false };

    const data = (await response.json()) as unknown[];
    return { commits: Array.isArray(data) ? data.length : 0, unknown: false };
  } catch {
    return { commits: 0, unknown: true };
  }
}
