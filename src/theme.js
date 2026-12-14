/**
 * 白天 / 夜晚主题
 *
 * 主题分成两层：
 *   1. 界面层：给 <html> 打 data-theme，颜色由 style.css 的 CSS 变量切换
 *   2. 场景层：更新楼体 shader 的窗光颜色、灯光强度与底板材质
 * 选择结果存在 localStorage，下次打开沿用；切换不重建场景，也不新增资源。
 */

import { CONFIG } from "./config.js";

const STORAGE_KEY = "gitrepocity:theme";

/** 读取用户上次选择的主题，默认白天 */
export function getTheme() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return CONFIG.themes[stored] ? stored : "day";
  } catch {
    return "day";
  }
}

/**
 * 应用主题
 * @param {string} name day / night
 * @param {import("./city/scene.js").CityScene} [scene]
 * @returns {string} 实际生效的主题名
 */
export function applyTheme(name, scene) {
  const theme = CONFIG.themes[name] ?? CONFIG.themes.day;
  document.documentElement.dataset.theme = theme.key;
  try {
    window.localStorage.setItem(STORAGE_KEY, theme.key);
  } catch {
    // 存储不可用时只影响下次默认值
  }
  scene?.applyTheme(theme.scene);
  return theme.key;
}
