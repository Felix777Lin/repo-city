/**
 * 社区布局
 *
 * 一个仓库 = 一块用地（社区），用地边长由仓库规模决定；
 * 社区之间用街道隔开，整体按「货架」逐个排布：先填满一行再换行。
 * 社区内部再切成一个方阵，每个一级文件夹占一格。
 */

import { CONFIG } from "../config.js";

/** 内部方阵：把地块切成 cols × cols 的格子，返回每格中心与格子边长 */
export function layoutTowerSlots(count, plotSide) {
  const { padding } = CONFIG.community;
  const safeCount = Math.max(1, count);
  const cols = Math.max(1, Math.ceil(Math.sqrt(safeCount)));
  const inner = Math.max(1, plotSide - padding * 2);
  const cell = inner / cols;
  const slots = [];

  for (let index = 0; index < safeCount; index += 1) {
    const col = index % cols;
    const row = Math.floor(index / cols);
    slots.push({
      x: -inner / 2 + cell * (col + 0.5),
      z: -inner / 2 + cell * (row + 0.5),
      cell,
    });
  }

  return slots;
}

/**
 * 排布所有社区
 * @param {number[]} sides 每个社区的用地边长（按加入顺序）
 * @returns {{positions: {x: number, z: number}[], side: number}}
 */
export function layoutCommunities(sides) {
  const { gap } = CONFIG.community;
  const safeSides = sides.length > 0 ? sides : [CONFIG.community.minSide];
  const totalArea = safeSides.reduce((sum, side) => sum + (side + gap) ** 2, 0);
  // 目标行宽：让整座城市接近正方形，避免出现一条极长的走廊
  const targetWidth = Math.max(
    CONFIG.community.maxSide + gap,
    Math.sqrt(totalArea) * 1.2
  );

  const rows = [];
  let current = { items: [], width: 0, height: 0 };

  safeSides.forEach((side) => {
    const width = side + gap;
    if (current.items.length > 0 && current.width + side > targetWidth) {
      rows.push(current);
      current = { items: [], width: 0, height: 0 };
    }
    current.items.push(side);
    current.width += width;
    current.height = Math.max(current.height, side);
  });
  rows.push(current);

  const totalHeight = rows.reduce((sum, row) => sum + row.height + gap, 0) - gap;
  let zCursor = -totalHeight / 2;
  let maxWidth = 0;

  const positions = [];
  rows.forEach((row) => {
    const rowWidth = row.width - gap;
    maxWidth = Math.max(maxWidth, rowWidth);
    let xCursor = -rowWidth / 2;
    row.items.forEach((side) => {
      positions.push({
        x: xCursor + side / 2,
        z: zCursor + row.height / 2,
      });
      xCursor += side + gap;
    });
    zCursor += row.height + gap;
  });

  return { positions, side: Math.max(maxWidth, totalHeight) };
}
