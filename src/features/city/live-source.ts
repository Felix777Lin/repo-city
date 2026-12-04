/**
 * 浏览器端实时刷新：使用用户自己的 token 直连 GitHub GraphQL。
 * token 由调用方从 localStorage 读取，本模块不持久化。
 */

import { CityPayload, RepoMetric } from "@/lib/contracts/city";
import { buildCityPayload } from "@/lib/city/build-payload";
import {
  GithubNotFoundError,
  RepoSeed,
  fetchOwnerPage,
} from "@/lib/github/city-query";
import { getRequestCount, resetRequestCount } from "@/lib/github/limiter";

export class LiveCityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LiveCityError";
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

/**
 * 取该用户（含 token 可见的私有仓库）的城市数据。
 * 100 仓库以内只发 1 次 GraphQL。
 */
export async function loadLiveCity(login: string, token: string): Promise<CityPayload> {
  resetRequestCount();
  try {
    let after: string | null = null;
    let profile: CityPayload["profile"] | null = null;
    const metrics: RepoMetric[] = [];
    let truncated = false;

    for (let page = 0; page < 10; page++) {
      const data = await fetchOwnerPage(login, after, token);
      if (!data) throw new GithubNotFoundError(login);
      if (!profile) profile = data.profile;
      metrics.push(...data.repos.map(seedToMetric));
      if (!data.hasNextPage) break;
      after = data.endCursor;
      if (page === 9) truncated = true;
    }

    if (!profile) throw new GithubNotFoundError(login);
    return buildCityPayload({
      login,
      profile,
      repos: metrics,
      scope: "self",
      partial: truncated,
    });
  } catch (error) {
    if (error instanceof GithubNotFoundError) {
      throw new LiveCityError(`GitHub 用户 ${login} 不存在`);
    }
    if (error instanceof Error) throw new LiveCityError(error.message);
    throw new LiveCityError("实时刷新失败");
  }
}

export function lastLiveRequestCount(): number {
  return getRequestCount();
}
