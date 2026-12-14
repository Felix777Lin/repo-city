/**
 * 棋盘网格布局
 *
 * 行优先顺延：第 0 个仓库在左上角，先向右填满一行再换行。
 * 网格始终以原点为中心，所以城市变大时整体向两侧对称扩张。
 */

import { CONFIG } from "../config.js";

export function computeGridPositions(count) {
  const { footprint } = CONFIG.building;
  const { gap } = CONFIG.grid;
  const cell = footprint + gap;

  const safeCount = Math.max(0, count);
  const cols = Math.max(1, Math.ceil(Math.sqrt(safeCount)));
  const rows = Math.max(1, Math.ceil(safeCount / cols));
  const side = Math.max(cols, rows) * cell;

  const originX = -((cols - 1) * cell) / 2;
  const originZ = -((rows - 1) * cell) / 2;

  const positions = [];
  for (let index = 0; index < safeCount; index += 1) {
    const col = index % cols;
    const row = Math.floor(index / cols);
    positions.push({
      x: originX + col * cell,
      z: originZ + row * cell,
    });
  }

  return { positions, cols, rows, side };
}
