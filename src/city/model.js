/**
 * 仓库记录 → 社区模型
 *
 * 一个仓库对应一块用地（社区），一级文件夹各占一栋楼；
 * 仓库根目录下散落的文件合并为「根目录」这一栋。
 * 场景层只消费这里产出的纯数据，不再碰仓库记录。
 */

import { CONFIG } from "../config.js";
import { layoutCommunities, layoutTowerSlots } from "./layout.js";
import { colorForRepo, heightFromFiles, litFromPushedAt, seedForRepo } from "./metrics.js";

const ROOT_LABEL = "根目录";

/** 在 #rrggbb 上乘一个亮度系数，让同一仓库里的楼有轻微色差 */
function tint(hex, factor) {
  const value = String(hex).replace("#", "");
  const full = value.length === 3 ? value.split("").map((c) => c + c).join("") : value;
  const num = Number.parseInt(full, 16);
  if (!Number.isFinite(num)) return hex;
  const channels = [16, 8, 0].map((shift) => {
    const channel = Math.min(255, Math.round(((num >> shift) & 0xff) * factor));
    return channel.toString(16).padStart(2, "0");
  });
  return `#${channels.join("")}`;
}

/** 一级文件夹 + 根目录散落文件，统一成「可建楼的单元」 */
function folderUnits(record) {
  const folders = Array.isArray(record.folders) ? record.folders : [];
  const units = folders.map((folder) => ({
    key: folder.name,
    label: folder.name,
    files: Number.isFinite(folder.files) ? folder.files : 0,
    path: folder.name,
  }));
  if (record.rootFiles > 0) {
    units.push({ key: "__root__", label: ROOT_LABEL, files: record.rootFiles, path: "" });
  }
  return units;
}

/**
 * @param {object[]} repos 仓库记录（含 folders / rootFiles / commits 等）
 * @returns {{buildings: object[], side: number}}
 */
export function buildCity(repos) {
  const usable = repos.slice(0, CONFIG.building.capacity);
  const { minSide, maxSide, sidePerFile, minTower, maxTowerRatio } = CONFIG.community;
  const now = Date.now();

  const plans = usable.map((record) => {
    const units = folderUnits(record);
    const totalFiles = units.reduce((sum, unit) => sum + unit.files, 0);
    const side = Math.min(
      maxSide,
      Math.max(minSide, Math.sqrt(totalFiles) * sidePerFile)
    );
    return { record, units, totalFiles, side };
  });

  const { positions, side } = layoutCommunities(plans.map((plan) => plan.side));

  // 楼高按整座城市里最大的文件夹归一化，保证不同社区之间可比
  const reference = plans.reduce(
    (max, plan) => plan.units.reduce((inner, unit) => Math.max(inner, unit.files), max),
    0
  );

  const buildings = [];

  plans.forEach((plan, planIndex) => {
    const { record, units } = plan;
    const center = positions[planIndex];
    const repoName = record.nameWithOwner ?? `${record.owner}/${record.name}`;
    const repoUrl = `https://github.com/${repoName}`;
    const baseColor = colorForRepo(record);
    const lit = litFromPushedAt(record.pushedAt, now);
    const dataMissing = record.fetchedAt == null;
    const branch = record.branch ?? null;
    const shared = {
      repoId: record.id,
      repoName,
      commits: Number.isFinite(record.commits) ? record.commits : null,
      language: record.language ?? null,
      pushedAt: record.pushedAt ?? null,
      lit,
      dataMissing,
    };

    // 还没取到目录结构（仓库为空 / 请求失败）时，用一栋占位楼代表整个社区
    if (units.length === 0) {
      buildings.push({
        ...shared,
        id: record.id,
        name: repoName,
        files: null,
        height: CONFIG.building.heightMin,
        color: baseColor,
        seed: seedForRepo(record.id),
        treeMissing: true,
        x: center.x,
        z: center.z,
        size: plan.side * 0.5,
        url: repoUrl,
      });
      return;
    }

    const slots = layoutTowerSlots(units.length, plan.side);
    const inner = Math.max(1, plan.side - CONFIG.community.padding * 2);
    const totalFiles = Math.max(1, plan.totalFiles);

    units.forEach((unit, index) => {
      const slot = slots[index];
      // 底面按文件夹占本仓库文件量的比例开方缩放，主导目录会明显更粗壮
      const share = Math.sqrt(unit.files / totalFiles);
      const size = Math.min(
        slot.cell * maxTowerRatio,
        Math.max(minTower, inner * 0.82 * share)
      );
      const id = `${record.id}/${unit.key}`;
      // 底面窄的楼不拉太高，避免细长的「针状」天际线
      const slenderness = Math.min(1, size / 8);
      const rawHeight = heightFromFiles(unit.files, reference);

      buildings.push({
        ...shared,
        id,
        name: unit.label,
        files: unit.files,
        height: rawHeight * (0.6 + 0.4 * slenderness),
        color: tint(baseColor, 0.94 + (index % 3) * 0.04),
        seed: seedForRepo(id),
        treeMissing: false,
        x: center.x + slot.x,
        z: center.z + slot.z,
        size,
        url: unit.path && branch ? `${repoUrl}/tree/${branch}/${unit.path}` : repoUrl,
      });
    });
  });

  return {
    buildings,
    side,
    communities: plans.map((plan, index) => ({
      x: positions[index].x,
      z: positions[index].z,
      side: plan.side,
    })),
  };
}
