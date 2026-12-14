/**
 * GitHub Token 存取
 *
 * 保存方式有两种，都由用户显式选择：
 *   session     → sessionStorage，关闭标签页即失效（默认，风险最低）
 *   persistent  → localStorage，刷新与重开浏览器后仍在
 * 两种方式都只存在本机，且只在请求 api.github.com 时作为 Authorization 头发送。
 */

const TOKEN_KEY = "gitrepocity:token";
const MODE_KEY = "gitrepocity:token-mode";

function read(storage) {
  try {
    const value = storage.getItem(TOKEN_KEY);
    return value && value.trim() ? value.trim() : null;
  } catch {
    return null;
  }
}

export function getToken() {
  return read(window.sessionStorage) ?? read(window.localStorage);
}

/** 当前 Token 存在哪里：session / persistent / none */
export function getTokenStorage() {
  if (read(window.sessionStorage)) return "session";
  if (read(window.localStorage)) return "persistent";
  return "none";
}

/** 用户上次选择的保存方式，默认仅本次会话 */
export function getPreferredMode() {
  try {
    return window.localStorage.getItem(MODE_KEY) === "persistent" ? "persistent" : "session";
  } catch {
    return "session";
  }
}

export function setPreferredMode(mode) {
  try {
    window.localStorage.setItem(MODE_KEY, mode === "persistent" ? "persistent" : "session");
  } catch {
    // 记录偏好失败不影响主流程
  }
}

/** 写入 Token：先清掉旧值，保证同一时刻只存在一处 */
export function setToken(token, { persist = false } = {}) {
  const value = String(token ?? "").trim();
  if (!value) return;
  clearToken();
  try {
    const storage = persist ? window.localStorage : window.sessionStorage;
    storage.setItem(TOKEN_KEY, value);
  } catch {
    // 存储被禁用时静默失败，本次会话仍可正常使用
  }
}

export function clearToken() {
  for (const storage of [window.localStorage, window.sessionStorage]) {
    try {
      storage.removeItem(TOKEN_KEY);
    } catch {
      // ignore
    }
  }
}

export function hasToken() {
  return getToken() !== null;
}
