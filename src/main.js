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
import { getToken } from "./data/token.js";
import { buildCity } from "./city/model.js";
import { CityScene } from "./city/scene.js";
import { createSidebar } from "./ui/sidebar.js";
import { createTooltip } from "./ui/tooltip.js";

async function main() {
  const store = new RepoStore();
  const emptyState = document.getElementById("empty-state");
  const tooltip = createTooltip(document.getElementById("tooltip"));

  const scene = new CityScene(document.getElementById("viewport"), {
    onHoverChange: (building) => {
      if (building) tooltip.show(building);
      else tooltip.hide();
    },
    onSelect: (building) => {
      if (!building) return;
      window.open(`https://github.com/${building.id}`, "_blank", "noopener,noreferrer");
    },
  });

  // 提示框跟随鼠标
  window.addEventListener("pointermove", (event) => {
    tooltip.move(event.clientX, event.clientY);
  });

  function syncCity() {
    const { buildings, side } = buildCity(store.list);
    scene.setCity({ buildings, side });
    emptyState.classList.toggle("hidden", buildings.length > 0);
  }

  store.addEventListener("change", syncCity);

  await store.init();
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
