/**
 * GitHub GraphQL 查询（浏览器实时刷新与 CLI 预生成共用）
 *
 * token 由调用方显式传入：
 * - CLI 读取仓库 Secret / 本地环境变量
 * - 浏览器只读取 localStorage
 * 请求目标固定为 GitHub 官方 GraphQL 端点，不向任何第三方发送凭证。
 */

import { CityProfile } from "@/lib/contracts/city";
import { upstreamFetch } from "./limiter";

const GRAPHQL_ENDPOINT = "https://api.github.com/graphql";

const CITY_QUERY = `
query City($login: String!, $after: String) {
  repositoryOwner(login: $login) {
    login
    avatarUrl
    ... on User {
      name
      bio
      followers { totalCount }
      publicRepos
    }
    ... on Organization {
      name
      description
    }
    repositories(
      first: 100
      after: $after
      ownerAffiliations: OWNER
      isFork: false
      orderBy: { field: PUSHED_AT, direction: DESC }
    ) {
      totalCount
      pageInfo { hasNextPage endCursor }
      nodes {
        nameWithOwner
        pushedAt
        stargazerCount
        diskUsage
        isArchived
        isFork
        visibility
        primaryLanguage { name color }
        defaultBranchRef {
          name
          target {
            ... on Commit {
              history(first: 1) { totalCount }
            }
          }
        }
      }
    }
  }
}`;

export class GithubAuthError extends Error {
  constructor(message = "GitHub 认证失败") {
    super(message);
    this.name = "GithubAuthError";
  }
}

export class GithubNotFoundError extends Error {
  constructor(login: string) {
    super(`GitHub 用户不存在: ${login}`);
    this.name = "GithubNotFoundError";
  }
}

export class GithubRateLimitError extends Error {
  constructor(message = "GitHub 限流") {
    super(message);
    this.name = "GithubRateLimitError";
  }
}

export interface RepoSeed {
  nameWithOwner: string;
  branch: string | null;
  /** 原始 commit 总数（未封顶） */
  commits: number;
  stars: number;
  sizeKb: number;
  language: string | null;
  languageColor: string | null;
  pushedAt: string | null;
  archived: boolean;
  fork: boolean;
  visibility: string;
}

export interface OwnerPage {
  profile: CityProfile;
  repos: RepoSeed[];
  totalCount: number;
  hasNextPage: boolean;
  endCursor: string | null;
}

interface GraphqlNode {
  nameWithOwner: string;
  pushedAt: string | null;
  stargazerCount: number;
  diskUsage: number | null;
  isArchived: boolean;
  isFork: boolean;
  visibility: string;
  primaryLanguage: { name: string; color: string | null } | null;
  defaultBranchRef: {
    name: string;
    target: { history?: { totalCount: number } } | null;
  } | null;
}

interface GraphqlResponse {
  data?: {
    repositoryOwner:
      | {
          login: string;
          avatarUrl: string;
          name?: string | null;
          bio?: string | null;
          description?: string | null;
          followers?: { totalCount: number };
          publicRepos?: number;
          repositories: {
            totalCount: number;
            pageInfo: { hasNextPage: boolean; endCursor: string | null };
            nodes: GraphqlNode[];
          };
        }
      | null;
  };
  errors?: Array<{ type?: string; message?: string }>;
}

export async function fetchOwnerPage(  login: string,
  after: string | null,
  token: string
): Promise<OwnerPage | null> {
  const response = await upstreamFetch(
    GRAPHQL_ENDPOINT,
    {
      method: "POST",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "User-Agent": "repo-city",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      body: JSON.stringify({ query: CITY_QUERY, variables: { login, after } }),
    },
    12_000
  );

  if (response.status === 401) throw new GithubAuthError();

  let body: GraphqlResponse;
  try {
    body = (await response.json()) as GraphqlResponse;
  } catch {
    throw new GithubAuthError("GitHub 响应无法解析");
  }

  if (body.errors?.length) {
    if (body.errors.some((error) => error.type === "NOT_FOUND")) {
      throw new GithubNotFoundError(login);
    }
    if (body.errors.some((error) => error.type === "RATE_LIMITED")) {
      throw new GithubRateLimitError(body.errors.map((error) => error.message).join("; "));
    }
    throw new GithubAuthError(body.errors.map((error) => error.message).join("; "));
  }

  const owner = body.data?.repositoryOwner;
  if (!owner) return null;

  const profile: CityProfile = {
    login: owner.login,
    name: owner.name ?? null,
    avatarUrl: owner.avatarUrl,
    bio: owner.bio ?? owner.description ?? null,
    followers: owner.followers?.totalCount ?? 0,
    publicRepos: owner.publicRepos ?? owner.repositories.totalCount,
  };

  const repos: RepoSeed[] = owner.repositories.nodes.map((node) => ({
    nameWithOwner: node.nameWithOwner,
    branch: node.defaultBranchRef?.name ?? null,
    commits: node.defaultBranchRef?.target?.history?.totalCount ?? 0,
    stars: node.stargazerCount,
    sizeKb: node.diskUsage ?? 0,
    language: node.primaryLanguage?.name ?? null,
    languageColor: node.primaryLanguage?.color ?? null,
    pushedAt: node.pushedAt,
    archived: node.isArchived,
    fork: node.isFork,
    visibility: node.visibility,
  }));

  return {
    profile,
    repos,
    totalCount: owner.repositories.totalCount,
    hasNextPage: owner.repositories.pageInfo.hasNextPage,
    endCursor: owner.repositories.pageInfo.endCursor,
  };
}
