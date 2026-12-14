/**
 * 仓库记录 → 楼房模型
 *
 * 把数据层的字段翻译成渲染层需要的视觉参数，并分配网格坐标。
 * 场景层只消费这里产出的纯数据，不再碰仓库记录。
 */

import { CONFIG } from "../config.js";
import { computeGridPositions } from "./layout.js";
import {
  colorForRepo,
  heightFromCommits,
  litFromPushedAt,
  seedForRepo,
} from "./metrics.js";

/**
 * @param {object[]} repos 仓库记录（含 commits / pushedAt / language 等）
 * @returns {{buildings: object[], side: number, cols: number, rows: number}}
 */
export function buildCity(repos) {
  const usable = repos.slice(0, CONFIG.building.capacity);
  const reference = usable.reduce(
    (max, record) => Math.max(max, Number.isFinite(record.commits) ? record.commits : 0),
    0
  );
  const { positions, cols, rows, side } = computeGridPositions(usable.length);
  const now = Date.now();

  const buildings = usable.map((record, index) => {
    const dataMissing = record.fetchedAt == null;
    return {
      id: record.id,
      name: record.nameWithOwner ?? `${record.owner}/${record.name}`,
      commits: Number.isFinite(record.commits) ? record.commits : null,
      language: record.language ?? null,
      languageColor: record.languageColor ?? null,
      pushedAt: record.pushedAt ?? null,
      stars: record.stars ?? 0,
      height: heightFromCommits(record.commits, reference),
      color: colorForRepo(record),
      lit: litFromPushedAt(record.pushedAt, now),
      seed: seedForRepo(record.id),
      dataMissing,
      x: positions[index].x,
      z: positions[index].z,
    };
  });

  return { buildings, side, cols, rows };
}
