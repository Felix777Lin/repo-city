/**
 * 悬浮提示框
 *
 * 只负责 DOM 内容与位置，不参与拾取；拾取由场景层完成。
 */

import { formatDate, formatNumber, formatRelativeTime } from "./format.js";

export function createTooltip(element) {
  const title = element.querySelector(".tooltip-title");
  const subtitle = element.querySelector(".tooltip-sub");
  const files = element.querySelector('[data-field="files"]');
  const commits = element.querySelector('[data-field="commits"]');
  const language = element.querySelector('[data-field="language"]');
  const pushed = element.querySelector('[data-field="pushed"]');

  let current = null;

  function position(x, y) {
    if (element.hidden) return;
    const margin = 18;
    const rect = element.getBoundingClientRect();
    let left = x + margin;
    let top = y + margin;

    if (left + rect.width > window.innerWidth - 8) left = x - rect.width - margin;
    if (top + rect.height > window.innerHeight - 8) top = y - rect.height - margin;

    element.style.left = `${Math.max(8, left)}px`;
    element.style.top = `${Math.max(8, top)}px`;
  }

  function show(building) {
    if (!building) {
      hide();
      return;
    }
    current = building;
    title.textContent = building.name;
    subtitle.textContent = building.dataMissing
      ? "尚未取到数据 · 点击可打开仓库"
      : building.treeMissing
        ? `${building.repoName} · 未取到目录结构`
        : [building.repoName, building.language ?? "未标注语言"].join(" · ");

    files.textContent = Number.isFinite(building.files) ? formatNumber(building.files) : "—";
    commits.textContent = building.dataMissing ? "—" : formatNumber(building.commits ?? 0);
    language.textContent = building.language ?? "未标注";
    pushed.textContent = building.pushedAt
      ? `${formatRelativeTime(building.pushedAt)}（${formatDate(building.pushedAt)}）`
      : "未知";

    element.hidden = false;
    element.style.left = "-9999px";
    element.style.top = "-9999px";
  }

  function hide() {
    current = null;
    element.hidden = true;
  }

  function move(x, y) {
    if (!current) return;
    position(x, y);
  }

  return { show, hide, move };
}
