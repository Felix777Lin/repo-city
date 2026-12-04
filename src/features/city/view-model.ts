/**
 * CityPayload → BuildingData（现有渲染层的视图模型）
 *
 * P2 会移除逐窗 mesh，但数据映射规则在此固定：
 * 高度=commits（log 压缩）、底面=size、颜色=语言、窗户亮度=stars。
 */

import { CityPayload, RepoMetric } from "@/lib/contracts/city";
import { BuildingData } from "@/types";
import { layoutRepos } from "./layout";
import {
  colorForRepo,
  commitsReference,
  footprintFromSizeKb,
  heightFromCommits,
  litRatioFromStars,
  sizeReference,
  windowPatternFor,
} from "./metrics";

function repoToBuilding(
  repo: RepoMetric,
  payload: CityPayload,
  commitsRef: number,
  sizeRef: number,
  position: { x: number; z: number }
): BuildingData {
  const worldHeight = repo.unknown ? 0 : heightFromCommits(repo.commits, commitsRef);
  const floors = worldHeight > 0 ? Math.max(2, Math.round(worldHeight / 3)) : 1;
  const footprint = footprintFromSizeKb(repo.sizeKb, sizeRef);
  const halfFootprint = Math.round((footprint / 2) * 10) / 10;
  const color = colorForRepo(repo);
  const lit = litRatioFromStars(repo.stars);

  return {
    id: repo.nameWithOwner,
    username: payload.profile.login,
    avatarUrl: payload.profile.avatarUrl,
    repositoryName: repo.nameWithOwner.split("/")[1] ?? repo.nameWithOwner,
    repositoryFullName: repo.nameWithOwner,
    language: repo.language ?? undefined,
    languageColor: repo.languageColor ?? undefined,
    stars: repo.stars,
    commits: repo.commits,
    commitsCapped: repo.commitsCapped,
    archived: repo.archived,
    unknown: repo.unknown,
    height: floors,
    width: halfFootprint,
    depth: halfFootprint,
    windowPattern: windowPatternFor(repo.nameWithOwner, floors, footprint * 1.4, lit),
    windowColor: color,
    position,
  };
}

export function payloadToBuildings(payload: CityPayload): BuildingData[] {
  const repos = payload.repos.filter((repo) => {
    if (repo.fork) return false;
    // commit=0 的空仓库不建楼；unknown 按最小高度绘制
    return repo.unknown || repo.commits > 0;
  });
  const commitsRef = commitsReference(repos);
  const sizeRef = sizeReference(repos);
  const plots = layoutRepos(repos);

  return repos.map((repo) => {
    const plot = plots.get(repo.nameWithOwner) ?? { x: 0, z: 0 };
    return repoToBuilding(repo, payload, commitsRef, sizeRef, plot);
  });
}
