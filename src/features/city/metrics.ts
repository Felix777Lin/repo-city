/**
 * 指标 → 视觉通道的确定性映射（纯函数）
 *
 * 约束：
 * - 禁止 Math.random：同一 payload 必须得到同一座城市
 * - 高度只用 commit；stars 只影响窗户亮度；size 只影响底面积
 */

import { COMMIT_CAP, RepoMetric } from "@/lib/contracts/city";
import { getLanguageColor } from "@/lib/languageColors";

export const HEIGHT_MIN = 2;
export const HEIGHT_MAX = 60;
export const FOOTPRINT_MIN = 2;
export const FOOTPRINT_MAX = 6;

/** FNV-1a 32 位哈希，用于稳定种子/色相/抖动 */
export function hash32(input: string): number {
  let hash = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** 稳定的 0..1 浮点数 */
export function hashUnit(input: string): number {
  return hash32(input) / 0xffffffff;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** 取分位数（p=0.95 → P95），空数组返回 0 */
export function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = clamp(Math.ceil(p * sorted.length) - 1, 0, sorted.length - 1);
  return sorted[index];
}

/** commit → 高度（世界单位），对数压缩，0 commit 不建楼 */
export function heightFromCommits(commits: number, commitsRef: number): number {
  if (!Number.isFinite(commits) || commits <= 0) return 0;
  const capped = Math.min(commits, COMMIT_CAP);
  const reference = Math.max(commitsRef, 1_000);
  const ratio = Math.log1p(capped) / Math.log1p(reference);
  return clamp(HEIGHT_MIN + (HEIGHT_MAX - HEIGHT_MIN) * ratio, HEIGHT_MIN, HEIGHT_MAX);
}

/** 仓库大小 → 底边长度（世界单位） */
export function footprintFromSizeKb(sizeKb: number, sizeRef: number): number {
  if (!Number.isFinite(sizeKb) || sizeKb <= 0 || sizeRef <= 0) return FOOTPRINT_MIN;
  const ratio = Math.sqrt(Math.min(1, sizeKb / sizeRef));
  return FOOTPRINT_MIN + (FOOTPRINT_MAX - FOOTPRINT_MIN) * ratio;
}

/** 主语言 → 颜色；无语言时用名字哈希生成稳定色相 */
export function colorForRepo(repo: RepoMetric): string {
  if (repo.languageColor) return repo.languageColor;
  if (repo.language) return getLanguageColor(repo.language);
  const hue = hash32(repo.nameWithOwner) % 360;
  return hslToHex(hue, 55, 45);
}

export function hslToHex(h: number, s: number, l: number): string {
  const saturation = s / 100;
  const lightness = l / 100;
  const a = saturation * Math.min(lightness, 1 - lightness);
  const channel = (n: number) => {
    const k = (n + h / 30) % 12;
    const color = lightness - a * Math.max(-1, Math.min(k - 3, Math.min(9 - k, 1)));
    return Math.round(255 * color)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

/** stars → 亮灯比例（窗户只是材质属性，不是 mesh） */
export function litRatioFromStars(stars: number): number {
  return clamp(0.2 + Math.log1p(Math.max(0, stars)) / Math.log1p(5000), 0.2, 0.9);
}

/** 确定性窗户图案：同一仓库每次生成完全一致 */
export function windowPatternFor(
  nameWithOwner: string,
  floors: number,
  columns: number,
  litRatio: number
): boolean[][] {
  const rows = Math.max(1, Math.min(floors, 24));
  const cols = Math.max(2, Math.min(12, Math.round(columns)));
  const pattern: boolean[][] = [];
  for (let row = 0; row < rows; row++) {
    const line: boolean[] = [];
    for (let col = 0; col < cols; col++) {
      const value = hashUnit(`${nameWithOwner}:${row}:${col}`);
      line.push(value < litRatio);
    }
    pattern.push(line);
  }
  return pattern;
}

/** 稳定抖动，范围 ±amount */
export function stableJitter(key: string, amount: number): number {
  return (hashUnit(key) * 2 - 1) * amount;
}

/** 用户仓库集合的 commit 参考值：P95，下限 1000 */
export function commitsReference(repos: RepoMetric[]): number {
  const values = repos.filter((repo) => repo.commits > 0 && !repo.unknown).map((repo) => repo.commits);
  return Math.max(1_000, percentile(values, 0.95));
}

/** 用户仓库集合的体量参考值：P95，下限 1KB */
export function sizeReference(repos: RepoMetric[]): number {
  const values = repos.filter((repo) => repo.sizeKb > 0).map((repo) => repo.sizeKb);
  return Math.max(1, percentile(values, 0.95));
}
