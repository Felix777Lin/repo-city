/**
 * GitHub token 仅保存在当前浏览器的 localStorage。
 * 不写入 Cookie、不发往除 GitHub 官方 API 以外的任何地址。
 */

const TOKEN_KEY = "repo-city:github-token";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  const token = window.localStorage.getItem(TOKEN_KEY);
  return token && token.trim().length > 0 ? token.trim() : null;
}

export function setToken(token: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(TOKEN_KEY, token.trim());
}

export function clearToken(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_KEY);
}

export function hasToken(): boolean {
  return getToken() !== null;
}
