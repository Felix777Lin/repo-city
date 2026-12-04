/**
 * 城市布局：按主语言分区的 squarified treemap
 *
 * - 每种语言一个街区（超过 8 种语言时，权重最低的合并为「其他」）
 * - 街区面积按语言总 commit 权重分配，街区之间留出道路
 * - 街区内按传入顺序（即页面排序）依次切分，格点面积按 commit 权重
 * - 完全确定性：同一输入永远得到同一座城市，禁止随机
 */

import { RepoMetric } from "@/lib/contracts/city";
import { getLanguageColor } from "@/lib/languageColors";
import { stableJitter } from "./metrics";

export interface Plot {
  x: number;
  z: number;
  /** 所在格点的可用尺寸，渲染层据此避免楼体溢出 */
  cellW?: number;
  cellD?: number;
}

export interface DistrictRect {
  key: string;
  label: string;
  color: string;
  /** 街区中心与尺寸（世界坐标） */
  x: number;
  z: number;
  width: number;
  depth: number;
  repos: number;
  commits: number;
}

export interface LayoutInput {
  id: string;
  language?: string | null;
  commits?: number;
}

export interface CityLayout {
  positions: Map<string, Plot>;
  districts: DistrictRect[];
  /** 城市边长，供相机与地面使用 */
  side: number;
  roadWidth: number;
}

interface Rect {
  x: number;
  z: number;
  width: number;
  depth: number;
}

interface WeightedItem<T> {
  item: T;
  weight: number;
}

const MAX_LANGUAGES = 8;
const MIN_SIDE = 120;
const MAX_SIDE = 320;
const CELL_TARGET = 18;

/** 布局权重：commit 对数压缩并保底 1，避免 0 commit/未知仓库被完全挤掉 */
function layoutWeight(commits: number | undefined): number {
  return 1 + Math.log1p(Math.max(0, commits ?? 0));
}

/** 向白色混合，用于街区底色/描边，让深色语言也能看清 */
function tintColor(hex: string, amount: number): string {
  const value = hex.replace("#", "");
  if (value.length !== 6) return hex;
  const channels = [0, 2, 4].map((offset) => parseInt(value.slice(offset, offset + 2), 16));
  const mixed = channels.map((channel) => Math.round(channel + (255 - channel) * amount));
  return `#${mixed.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

/**
 * Squarified treemap（Bruls et al.）
 * 按传入顺序处理，格点面积严格按权重；返回与输入同序的矩形。
 */
function squarify<T>(items: WeightedItem<T>[], rect: Rect): { item: T; rect: Rect }[] {
  const results: { item: T; rect: Rect }[] = [];
  const totalWeight = items.reduce((sum, entry) => sum + entry.weight, 0);
  if (totalWeight <= 0 || rect.width <= 0 || rect.depth <= 0) return results;

  const scale = (rect.width * rect.depth) / totalWeight;
  const remaining = items.map((entry) => ({ ...entry, area: entry.weight * scale }));

  let { x, z, width, depth } = rect;
  let index = 0;

  while (index < remaining.length && width > 0.0001 && depth > 0.0001) {
    const shortSide = Math.min(width, depth);
    let rowArea = 0;
    let rowCount = 0;
    let worst = Infinity;

    // 贪心扩展当前 row，直到最差长宽比变差
    while (index + rowCount < remaining.length) {
      const nextArea = remaining[index + rowCount].area;
      const candidateArea = rowArea + nextArea;
      const thickness = candidateArea / shortSide;
      let candidateWorst = 0;
      for (let k = 0; k < rowCount; k++) {
        const side = remaining[index + k].area / thickness;
        candidateWorst = Math.max(candidateWorst, thickness / side, side / thickness);
      }
      const nextSide = nextArea / thickness;
      candidateWorst = Math.max(candidateWorst, thickness / nextSide, nextSide / thickness);

      if (rowCount === 0 || candidateWorst <= worst) {
        rowArea = candidateArea;
        rowCount++;
        worst = candidateWorst;
      } else {
        break;
      }
    }

    const rowItems = remaining.slice(index, index + rowCount);

    if (width >= depth) {
      const rowWidth = rowArea / depth;
      let cursor = z;
      for (const entry of rowItems) {
        const entryDepth = entry.area / rowWidth;
        results.push({ item: entry.item, rect: { x, z: cursor, width: rowWidth, depth: entryDepth } });
        cursor += entryDepth;
      }
      x += rowWidth;
      width -= rowWidth;
    } else {
      const rowDepth = rowArea / width;
      let cursor = x;
      for (const entry of rowItems) {
        const entryWidth = entry.area / rowDepth;
        results.push({ item: entry.item, rect: { x: cursor, z, width: entryWidth, depth: rowDepth } });
        cursor += entryWidth;
      }
      z += rowDepth;
      depth -= rowDepth;
    }

    index += rowCount;
  }

  return results;
}

function insetRect(rect: Rect, inset: number): Rect {
  const width = Math.max(0, rect.width - inset * 2);
  const depth = Math.max(0, rect.depth - inset * 2);
  return {
    x: rect.x + inset,
    z: rect.z + inset,
    width,
    depth,
  };
}

function centerOf(rect: Rect): { x: number; z: number } {
  return { x: rect.x + rect.width / 2, z: rect.z + rect.depth / 2 };
}

interface LanguageGroup {
  key: string;
  label: string;
  color: string;
  items: LayoutInput[];
  weight: number;
  commits: number;
}

export function computeCityLayout(items: LayoutInput[], sideOverride?: number): CityLayout {
  if (items.length === 0) {
    return { positions: new Map(), districts: [], side: MIN_SIDE, roadWidth: 4 };
  }

  const side = sideOverride ?? Math.min(MAX_SIDE, Math.max(MIN_SIDE, Math.ceil(Math.sqrt(items.length)) * CELL_TARGET));
  const groupsByKey = new Map<string, LanguageGroup>();

  for (const item of items) {
    const language = item.language ?? null;
    const key = language ?? "__unknown__";
    let group = groupsByKey.get(key);
    if (!group) {
      group = {
        key,
        label: language ?? "未标注",
        color: tintColor(language ? getLanguageColor(language) : "#64748b", 0.18),
        items: [],
        weight: 0,
        commits: 0,
      };
      groupsByKey.set(key, group);
    }
    group.items.push(item);
    group.weight += layoutWeight(item.commits);
    group.commits += Math.max(0, item.commits ?? 0);
  }

  let groups = Array.from(groupsByKey.values()).sort(
    (a, b) => b.weight - a.weight || a.label.localeCompare(b.label)
  );

  // 超过 8 种语言：保留权重最高的 8 种，其余合并为「其他」
  if (groups.length > MAX_LANGUAGES) {
    const kept = groups.slice(0, MAX_LANGUAGES);
    const rest = groups.slice(MAX_LANGUAGES);
    const merged: LanguageGroup = {
      key: "__other__",
      label: "其他",
      color: tintColor("#94a3b8", 0.18),
      items: rest.flatMap((group) => group.items),
      weight: rest.reduce((sum, group) => sum + group.weight, 0),
      commits: rest.reduce((sum, group) => sum + group.commits, 0),
    };
    const existingOther = kept.find((group) => group.key === "__other__");
    if (existingOther) {
      existingOther.items.push(...merged.items);
      existingOther.weight += merged.weight;
      existingOther.commits += merged.commits;
      groups = kept;
    } else {
      groups = [...kept, merged];
    }
  }

  const roadWidth = Math.min(8, Math.max(3.5, side * 0.024));
  const worldRect: Rect = { x: -side / 2, z: -side / 2, width: side, depth: side };
  const districtRects = squarify(
    groups.map((group) => ({ item: group, weight: group.weight })),
    worldRect
  );

  const positions = new Map<string, Plot>();
  const districts: DistrictRect[] = [];

  for (const { item: group, rect: rawRect } of districtRects) {
    const pad = insetRect(rawRect, roadWidth / 2);
    const inner = insetRect(pad, Math.max(1.2, roadWidth * 0.4));
    const center = centerOf(pad);

    districts.push({
      key: group.key,
      label: group.label,
      color: group.color,
      x: center.x,
      z: center.z,
      width: pad.width,
      depth: pad.depth,
      repos: group.items.length,
      commits: group.commits,
    });

    if (group.items.length === 0) continue;

    const cells = squarify(
      group.items.map((item) => ({ item, weight: layoutWeight(item.commits) })),
      inner.width > 0 && inner.depth > 0 ? inner : pad
    );

    for (const { item, rect: cell } of cells) {
      const cellCenter = centerOf(cell);
      positions.set(item.id, {
        x: cellCenter.x + stableJitter(`${item.id}:x`, 0.2),
        z: cellCenter.z + stableJitter(`${item.id}:z`, 0.2),
        cellW: cell.width,
        cellD: cell.depth,
      });
    }
  }

  // 极端情况下（数值误差）未分配到的仓库放在中心
  for (const item of items) {
    if (!positions.has(item.id)) positions.set(item.id, { x: 0, z: 0, cellW: 6, cellD: 6 });
  }

  return { positions, districts, side, roadWidth };
}

/** 兼容旧调用：直接给 RepoMetric 列表分配位置 */
export function layoutRepos(repos: RepoMetric[]): Map<string, Plot> {
  return computeCityLayout(
    repos.map((repo) => ({
      id: repo.nameWithOwner,
      language: repo.language,
      commits: repo.commits,
    }))
  ).positions;
}
