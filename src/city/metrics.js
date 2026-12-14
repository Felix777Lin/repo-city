/**
 * 指标 → 视觉通道的映射（纯函数）
 *
 * 规则固定：
 *   楼高   = 默认分支 commit 总数（对数压缩）
 *   底面   = 固定大小（见 config.building.footprint）
 *   颜色   = 主语言（GitHub linguist 颜色，缺失时按 id 哈希兜底）
 *   亮度   = pushedAt 距今时间，指数衰减
 * 同一份数据必须得到同一座城市，这里不允许出现随机数。
 */

import { CONFIG } from "../config.js";

/** 数值夹在 [min, max] 区间内 */
function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/** FNV-1a 32 位哈希，用于稳定种子与兜底配色 */
function hash32(input) {
  let hash = 2166136261 >>> 0;
  const text = String(input);
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function hashUnit(input) {
  return hash32(input) / 0xffffffff;
}

/**
 * commit 数 → 楼高（世界单位）
 * 对数压缩避免大仓库独占天际线；reference 取当前城市里的最大 commit 数。
 */
export function heightFromCommits(commits, reference) {
  const { heightMin, heightMax, commitCap, referenceMin, curveExponent } = CONFIG.building;
  const safeCommits = Number.isFinite(commits) ? Math.max(0, commits) : 0;
  if (safeCommits === 0) return heightMin;

  const capped = Math.min(safeCommits, commitCap);
  const referenceValue = Math.max(reference, referenceMin);
  const logRatio = clamp(Math.log1p(capped) / Math.log1p(referenceValue), 0, 1);
  const ratio = Math.pow(logRatio, curveExponent);
  return heightMin + (heightMax - heightMin) * ratio;
}

/**
 * pushedAt → 亮灯比例（0..1）
 * 半衰期衰减：刚推送接近最亮，越久越暗，下限保证楼体仍有可辨识的窗户。
 */
export function litFromPushedAt(pushedAt, now = Date.now()) {
  const { halfLifeDays, min, max } = CONFIG.glow;
  if (!pushedAt) return min;

  const pushedTime = Date.parse(pushedAt);
  if (!Number.isFinite(pushedTime)) return min;

  const ageDays = Math.max(0, (now - pushedTime) / 86_400_000);
  const decay = Math.pow(0.5, ageDays / halfLifeDays);
  return clamp(min + (max - min) * decay, min, max);
}

/** 仓库 → 楼体颜色（#rrggbb） */
export function colorForRepo(record) {
  if (record.languageColor) return record.languageColor;
  const palette = CONFIG.colors.fallback;
  const index = hash32(record.id) % palette.length;
  return palette[index];
}

/** 每栋楼的确定性种子（0..1），用于窗户图案差异 */
export function seedForRepo(id) {
  return hashUnit(`${id}:seed`);
}
