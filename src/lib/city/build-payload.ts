/**
 * 仓库种子 → CityPayload（纯函数，无网络、无 Node 依赖）
 *
 * 口径：fork 排除；archived 保留；public 快照只含公开仓库；self 快照按 token 权限包含私有仓库；
 * commit 20 万封顶并标记 capped。
 */

import {
  COMMIT_CAP,
  CityPayload,
  CityProfile,
  CityScope,
  RepoMetric,
} from "@/lib/contracts/city";
import { hash32 } from "@/features/city/metrics";

export interface BuildCityInput {
  login: string;
  profile: CityProfile;
  repos: RepoMetric[];
  scope: CityScope;
  partial: boolean;
  generatedAt?: string;
}

export function buildCityPayload(input: BuildCityInput): CityPayload {
  const visible = input.repos.filter((repo) => {
    if (repo.fork) return false;
    if (input.scope === "public" && repo.visibility.toLowerCase() !== "public") return false;
    return true;
  });

  const repos = visible.map((repo) => {
    const raw = Number.isFinite(repo.commits) ? repo.commits : 0;
    const commitsCapped = repo.commitsCapped || raw > COMMIT_CAP;
    return {
      ...repo,
      commits: Math.min(raw, COMMIT_CAP),
      commitsCapped,
      source: repo.unknown ? "unknown" : repo.source,
    } satisfies RepoMetric;
  });

  repos.sort((a, b) => {
    if (a.unknown !== b.unknown) return a.unknown ? 1 : -1;
    return b.commits - a.commits || a.nameWithOwner.localeCompare(b.nameWithOwner);
  });

  const stats = {
    repos: repos.length,
    commits: repos.reduce((sum, repo) => sum + repo.commits, 0),
    capped: repos.filter((repo) => repo.commitsCapped).length,
    unknown: repos.filter((repo) => repo.unknown).length,
  };

  return {
    login: input.profile.login,
    generatedAt: input.generatedAt ?? new Date().toISOString(),
    scope: input.scope,
    stale: false,
    partial: input.partial || stats.unknown > 0,
    seed: hash32(input.login.trim().toLowerCase()),
    stats,
    profile: input.profile,
    repos,
  };
}
