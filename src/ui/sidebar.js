/**
 * 侧栏面板：Token 管理、批量录入、列表操作
 *
 * 所有网络与存储动作都委托给 RepoStore，这里只负责 DOM 与提示文案。
 */

import {
  clearToken,
  getPreferredMode,
  getToken,
  getTokenStorage,
  setPreferredMode,
  setToken,
} from "../data/token.js";
import { formatNumber, formatRelativeTime } from "./format.js";

/** 只接受标准十六进制色值，避免外部数据被当成任意 CSS 注入 */
const COLOR_PATTERN = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

function safeColor(value) {
  return typeof value === "string" && COLOR_PATTERN.test(value) ? value : "#5eead4";
}

export function createSidebar({ store }) {
  const byId = (id) => document.getElementById(id);

  const sidebar = byId("sidebar");
  const sidebarOpen = byId("sidebar-open");
  const sidebarClose = byId("sidebar-close");
  const tokenInput = byId("token-input");
  const tokenSave = byId("token-save");
  const tokenClear = byId("token-clear");
  const tokenMode = byId("token-mode");
  const clearLocal = byId("clear-local");
  const repoInput = byId("repo-input");
  const addButton = byId("add-btn");
  const refreshAllButton = byId("refresh-all");
  const statusLine = byId("status-line");
  const repoList = byId("repo-list");
  const listEmpty = byId("list-empty");
  const repoCount = byId("repo-count");

  tokenInput.value = getToken() ?? "";
  const storedMode = getTokenStorage();
  tokenMode.value = storedMode === "none" ? getPreferredMode() : storedMode;

  function setStatus(text, type = "") {
    statusLine.textContent = text;
    statusLine.className = type ? `status ${type}` : "status";
  }

  function describe(record) {
    if (record.status === "loading") return "拉取中…";
    if (record.status === "error" && record.error) return record.error;
    if (record.fetchedAt == null) return "尚未拉取数据";

    const parts = [record.language ?? "未标注"];
    if (Number.isFinite(record.commits)) parts.push(`${formatNumber(record.commits)} commits`);
    if (record.pushedAt) parts.push(`${formatRelativeTime(record.pushedAt)}推送`);
    if (record.archived) parts.push("archived");
    return parts.join(" · ");
  }

  function renderItem(record) {
    const item = document.createElement("li");
    item.className = "repo-item";
    if (record.status === "loading") item.classList.add("loading");
    if (record.status === "error") item.classList.add("error");

    const dot = document.createElement("span");
    dot.className = "dot";
    const color = safeColor(record.languageColor);
    dot.style.background = color;
    dot.style.color = color;

    const info = document.createElement("div");
    info.className = "info";
    const name = document.createElement("div");
    name.className = "name";
    name.textContent = record.nameWithOwner ?? record.id;
    const meta = document.createElement("div");
    meta.className = "meta";
    meta.textContent = describe(record);
    if (record.status === "error" && record.error) meta.title = record.error;
    info.append(name, meta);

    const refreshButton = document.createElement("button");
    refreshButton.type = "button";
    refreshButton.className = "icon-btn";
    refreshButton.textContent = "↻";
    refreshButton.title = "刷新该仓库";
    refreshButton.disabled = record.status === "loading";
    refreshButton.addEventListener("click", () => {
      refresh([record.id]);
    });

    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.className = "icon-btn danger";
    removeButton.textContent = "✕";
    removeButton.title = "从城市中删除";
    removeButton.addEventListener("click", async () => {
      const confirmed = window.confirm(`确定从城市中删除 ${record.id} 吗？`);
      if (!confirmed) return;
      await store.remove(record.id);
      setStatus(`已删除 ${record.id}`, "warn");
    });

    item.append(dot, info, refreshButton, removeButton);
    return item;
  }

  function render() {
    const records = store.list;
    const totalCommits = records.reduce(
      (sum, record) => sum + (Number.isFinite(record.commits) ? record.commits : 0),
      0
    );
    repoCount.textContent = `${records.length} 个仓库 · ${formatNumber(totalCommits)} commits`;

    repoList.replaceChildren(...records.map(renderItem));
    listEmpty.hidden = records.length > 0;
  }

  async function refresh(ids = null) {
    try {
      setStatus("正在拉取 GitHub 数据…");
      const { updated, failed } = await store.refresh(ids);
      if (updated === 0 && failed === 0) {
        setStatus("没有需要拉取的仓库", "warn");
        return;
      }
      setStatus(
        failed > 0 ? `已更新 ${updated} 个，${failed} 个失败` : `已更新 ${updated} 个仓库`,
        failed > 0 ? "warn" : "ok"
      );
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "拉取失败", "error");
    }
  }

  tokenSave.addEventListener("click", () => {
    const value = tokenInput.value.trim();
    if (!value) {
      setStatus("请先粘贴 GitHub Token", "warn");
      return;
    }
    const persist = tokenMode.value === "persistent";
    setToken(value, { persist });
    setPreferredMode(tokenMode.value);
    tokenInput.value = value;
    setStatus(persist ? "Token 已保存到本机 localStorage" : "Token 仅保存在本次会话中", "ok");

    const pending = store.list.filter((record) => record.fetchedAt == null).map((record) => record.id);
    if (pending.length > 0) refresh(pending);
  });

  tokenClear.addEventListener("click", () => {
    clearToken();
    tokenInput.value = "";
    setStatus("Token 已清除，之后无法再请求 GitHub", "warn");
  });

  clearLocal.addEventListener("click", async () => {
    const confirmed = window.confirm(
      "将清除本机保存的 Token 与全部缓存仓库数据，页面会回到空城市。确定继续吗？"
    );
    if (!confirmed) return;
    clearToken();
    tokenInput.value = "";
    await store.clearAll();
    setStatus("已清空本机 Token 与缓存数据", "ok");
  });

  addButton.addEventListener("click", async () => {
    if (!getToken()) {
      setStatus("请先填写 GitHub Token（GraphQL 必须鉴权）", "error");
      return;
    }
    const raw = repoInput.value;
    if (!raw.trim()) {
      setStatus("请输入至少一个 owner/repo", "warn");
      return;
    }

    const { added, duplicates, invalid } = await store.add(raw);
    repoInput.value = "";

    const summary = [];
    if (added.length > 0) summary.push(`新增 ${added.length} 个`);
    if (duplicates.length > 0) summary.push(`重复 ${duplicates.length} 个`);
    if (invalid.length > 0) summary.push(`格式错误 ${invalid.length} 个`);

    if (added.length === 0) {
      setStatus(summary.join("，") || "没有新增仓库", invalid.length > 0 ? "warn" : "");
      if (invalid.length > 0) {
        setStatus(`无法识别：${invalid.slice(0, 3).join("，")}`, "warn");
      }
      return;
    }

    setStatus(summary.join("，"), invalid.length > 0 ? "warn" : "ok");
    await refresh(added.map((record) => record.id));
  });

  refreshAllButton.addEventListener("click", () => {
    if (store.size === 0) {
      setStatus("列表为空，先添加仓库", "warn");
      return;
    }
    if (!getToken()) {
      setStatus("请先填写 GitHub Token（GraphQL 必须鉴权）", "error");
      return;
    }
    refresh(null);
  });

  sidebarClose.addEventListener("click", () => sidebar.classList.add("collapsed"));
  sidebarOpen.addEventListener("click", () => sidebar.classList.remove("collapsed"));

  store.addEventListener("change", render);
  render();

  return { refresh, render };
}
