/**
 * 入口：装配数据层、3D 场景与侧栏
 *
 * 数据流：
 *   RepoStore（IndexedDB + GraphQL）
 *     └─ change 事件 → buildCity() → CityScene.setCity()
 *                      └─ 侧栏列表重绘
 */

import "./style.css";
import { RepoStore } from "./data/repos.js";
import { readSharedRepos, writeSharedRepos } from "./data/share.js";
import { getToken } from "./data/token.js";
import { buildCity } from "./city/model.js";
import { CityScene } from "./city/scene.js";
import { createSidebar } from "./ui/sidebar.js";
import { createTooltip } from "./ui/tooltip.js";
import { applyTheme, getTheme } from "./theme.js";

/** 主题按钮显示的是「点击后切换到的目标」，所以文案与当前主题相反 */
const THEME_TOGGLE_LABEL = { day: "☾ 夜晚", night: "☀ 白天" };

/** 活跃度筛选存在 localStorage，刷新后沿用 */
const FILTER_KEY = "gitrepocity:activity-filter";
const DAY_MS = 24 * 60 * 60 * 1000;

async function main() {
  const store = new RepoStore();
  const emptyState = document.getElementById("empty-state");
  const tooltip = createTooltip(document.getElementById("tooltip"));

  // 必须在任何写回地址栏之前读取，否则会被空列表覆盖掉
  const sharedInput = readSharedRepos();

  const scene = new CityScene(document.getElementById("viewport"), {
    onHoverChange: (building) => {
      if (building) tooltip.show(building);
      else tooltip.hide();
    },
    onSelect: (building) => {
      if (!building) return;
      window.open(
        building.url ?? `https://github.com/${building.repoId}`,
        "_blank",
        "noopener,noreferrer"
      );
    },
  });

  // 提示框跟随鼠标
  window.addEventListener("pointermove", (event) => {
    tooltip.move(event.clientX, event.clientY);
  });

  // ---------- 白天 / 夜晚 ----------

  const themeToggle = document.getElementById("theme-toggle");
  let theme = getTheme();

  function paintThemeToggle() {
    themeToggle.textContent = THEME_TOGGLE_LABEL[theme] ?? THEME_TOGGLE_LABEL.day;
    themeToggle.title = theme === "night" ? "切换到白天" : "切换到夜晚";
  }

  theme = applyTheme(theme, scene);
  paintThemeToggle();
  themeToggle.addEventListener("click", () => {
    theme = applyTheme(theme === "night" ? "day" : "night", scene);
    paintThemeToggle();
  });

  // ---------- 活跃度筛选 ----------

  const filterSelect = document.getElementById("activity-filter");
  const filterNote = document.getElementById("filter-note");
  let activityDays = 0;

  try {
    activityDays = Number(window.localStorage.getItem(FILTER_KEY)) || 0;
  } catch {
    // 存储不可用时按「全部仓库」处理
  }
  filterSelect.value = String(activityDays);

  /** 按 pushedAt 距今时间筛选；没拉到数据的仓库一并算作隐藏 */
  function filterRepos(repos) {
    if (!activityDays) return { visible: repos, hidden: 0 };

    const cutoff = Date.now() - activityDays * DAY_MS;
    const visible = [];
    let hidden = 0;

    for (const record of repos) {
      const pushed = record.pushedAt ? Date.parse(record.pushedAt) : NaN;
      if (Number.isFinite(pushed) && pushed >= cutoff) visible.push(record);
      else hidden += 1;
    }

    return { visible, hidden };
  }

  filterSelect.addEventListener("change", () => {
    activityDays = Number(filterSelect.value) || 0;
    try {
      window.localStorage.setItem(FILTER_KEY, String(activityDays));
    } catch {
      // 存储不可用时只影响下次默认值
    }
    syncCity();
  });

  function syncCity() {
    const { visible, hidden } = filterRepos(store.list);
    const { buildings, side, communities } = buildCity(visible);
    scene.setCity({ buildings, side, communities });
    // 有仓库但被筛选隐藏时也要收起空态，否则会显示「还没有楼」的误导文案
    emptyState.classList.toggle("hidden", store.size > 0);

    if (hidden > 0) {
      filterNote.textContent = `已按活跃度隐藏 ${hidden} 栋楼（含未拉取到数据的仓库）`;
    }
    filterNote.hidden = hidden === 0;
  }

  // 列表变化时同步 3D 城市与地址栏，保证链接随时可分享
  function syncAll() {
    syncCity();
    writeSharedRepos(store.list.map((record) => record.nameWithOwner ?? record.id));
  }

  store.addEventListener("change", syncAll);

  await store.init();

  // 分享链接里带的仓库：不在本地缓存中的会被补进来
  if (sharedInput) await store.add(sharedInput);

  createSidebar({ store });
  syncCity();

  // 启动时静默补拉过期缓存；没有 Token 就跳过，避免每次都弹错误
  if (getToken() && store.size > 0) {
    store.refreshStale().catch(() => {
      // 静默失败：用户仍可手动点「刷新全部」看具体错误
    });
  }
}

main().catch((error) => {
  console.error("[GitRepoCity] 初始化失败", error);
});
