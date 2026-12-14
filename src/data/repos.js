/**
 * 仓库清单状态机
 *
 * 职责：解析输入、维护列表、编排缓存读写与 GitHub 拉取。
 * 对外只暴露数据与事件（change），UI 与 3D 场景都订阅它。
 */

import { CONFIG } from "../config.js";
import { clearRepos, loadRepos, removeRepo, saveRepo, saveRepos } from "./db.js";
import { GitHubAuthError, fetchFolderSummaries, fetchRepoBatch } from "./github.js";
import { getToken } from "./token.js";

const OWNER_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
const NAME_PATTERN = /^[A-Za-z0-9._-]{1,100}$/;

/**
 * 解析用户输入，支持：
 *   owner/repo
 *   https://github.com/owner/repo
 *   github.com/owner/repo/tree/main
 * 多行、逗号、空格分隔都可以。
 */
export function parseRepoInput(text) {
  const tokens = String(text ?? "")
    .split(/[\s,;]+/)
    .map((token) => token.trim())
    .filter(Boolean);

  const valid = [];
  const invalid = [];
  const seen = new Set();

  for (const token of tokens) {
    const parsed = parseSingleToken(token);
    if (!parsed) {
      invalid.push(token);
      continue;
    }
    if (seen.has(parsed.id)) continue;
    seen.add(parsed.id);
    valid.push(parsed);
  }

  return { valid, invalid };
}

function parseSingleToken(token) {
  let value = token.replace(/^https?:\/\//i, "").replace(/^www\./i, "");
  if (value.toLowerCase().startsWith("github.com/")) {
    value = value.slice("github.com/".length);
  }
  const parts = value.split("/").filter(Boolean);
  if (parts.length < 2) return null;

  const owner = parts[0];
  // 兼容 owner/repo.git、owner/repo?tab=readme、owner/repo#readme 这类写法
  const name = parts[1].replace(/\.git$/i, "").replace(/[?#].*$/, "");
  if (!OWNER_PATTERN.test(owner) || !NAME_PATTERN.test(name)) return null;

  return { id: `${owner}/${name}`.toLowerCase(), owner, name };
}

export class RepoStore extends EventTarget {
  #repos = new Map();
  #refreshing = new Set();

  /** 按加入顺序排序的仓库数组 */
  get list() {
    return Array.from(this.#repos.values()).sort((a, b) => a.addedAt - b.addedAt);
  }

  get size() {
    return this.#repos.size;
  }

  #emit() {
    this.dispatchEvent(new Event("change"));
  }

  #patch(id, partial) {
    const record = this.#repos.get(id);
    if (!record) return;
    this.#repos.set(id, { ...record, ...partial });
  }

  /** 从 IndexedDB 恢复列表 */
  async init() {
    const rows = await loadRepos();
    this.#repos = new Map(rows.map((row) => [row.id, row]));
    this.#emit();
    return this.list;
  }

  /** 新增仓库（只落库，不自动拉取），返回新增 / 重复 / 非法明细 */
  async add(text) {
    const { valid, invalid } = parseRepoInput(text);
    const added = [];
    const duplicates = [];

    for (const entry of valid) {
      if (this.#repos.has(entry.id)) {
        duplicates.push(entry.id);
        continue;
      }
      const record = {
        id: entry.id,
        owner: entry.owner,
        name: entry.name,
        nameWithOwner: `${entry.owner}/${entry.name}`,
        addedAt: Date.now(),
        fetchedAt: null,
        commits: null,
        branch: null,
        pushedAt: null,
        language: null,
        languageColor: null,
        archived: false,
        /** 一级文件夹汇总：[{ name, files }]，由文件树聚合而来 */
        folders: [],
        rootFiles: 0,
        treeFetchedAt: null,
        treeTruncated: false,
        status: "idle",
        error: null,
      };
      this.#repos.set(record.id, record);
      await saveRepo(record);
      added.push(record);
    }

    if (added.length > 0) this.#emit();
    return { added, duplicates, invalid };
  }

  /** 删除单个仓库 */
  async remove(id) {
    if (!this.#repos.has(id)) return;
    this.#repos.delete(id);
    await removeRepo(id);
    this.#emit();
  }

  /** 清空全部本地缓存（隐私清理入口） */
  async clearAll() {
    this.#repos.clear();
    await clearRepos();
    this.#emit();
  }

  /** 缓存是否过期：指标与目录结构任一缺失或过期都要重拉 */
  isStale(record) {
    if (!record.fetchedAt || !record.treeFetchedAt) return true;
    return Date.now() - record.fetchedAt > CONFIG.github.cacheTtlMs;
  }

  /**
   * 拉取指定仓库（默认全部）的数据。
   * 单个仓库失败只标记该行错误，整体失败（鉴权 / 限流）会抛出。
   */
  async refresh(ids = null) {
    const token = getToken();
    if (!token) throw new GitHubAuthError("请先填写 GitHub Token（GraphQL 必须鉴权）");

    const targets = (ids ?? this.list.map((record) => record.id)).filter(
      (id) => this.#repos.has(id) && !this.#refreshing.has(id)
    );
    if (targets.length === 0) return { updated: 0, failed: 0 };

    for (const id of targets) {
      this.#refreshing.add(id);
      this.#patch(id, { status: "loading", error: null });
    }
    this.#emit();

    let updated = 0;
    let failed = 0;

    try {
      const entries = targets.map((id) => {
        const record = this.#repos.get(id);
        return { id, owner: record.owner, name: record.name };
      });
      const { metrics, errors } = await fetchRepoBatch(entries, token);
      const writes = [];

      metrics.forEach((metric, id) => {
        const previous = this.#repos.get(id);
        if (!previous) return;
        const next = { ...previous, ...metric, status: "idle", error: null };
        this.#repos.set(id, next);
        writes.push(next);
        updated += 1;
      });

      errors.forEach((message, id) => {
        const previous = this.#repos.get(id);
        if (!previous) return;
        const next = { ...previous, status: "error", error: message };
        this.#repos.set(id, next);
        writes.push(next);
        failed += 1;
      });

      await saveRepos(writes);

      // 目录结构另用 REST 请求补：失败只影响该仓库的社区形态，不标记仓库错误
      const treeEntries = targets
        .map((id) => this.#repos.get(id))
        .filter((record) => record && record.treeFetchedAt == null && record.branch)
        .map((record) => ({
          id: record.id,
          owner: record.owner,
          name: record.name,
          branch: record.branch,
        }));

      if (treeEntries.length > 0) {
        const { summaries } = await fetchFolderSummaries(treeEntries, token);
        const treeWrites = [];
        summaries.forEach((summary, id) => {
          const previous = this.#repos.get(id);
          if (!previous) return;
          const next = {
            ...previous,
            folders: summary.folders,
            rootFiles: summary.rootFiles,
            treeTruncated: summary.truncated,
            treeFetchedAt: Date.now(),
          };
          this.#repos.set(id, next);
          treeWrites.push(next);
        });
        if (treeWrites.length > 0) await saveRepos(treeWrites);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "拉取失败";
      for (const id of targets) {
        this.#patch(id, { status: "error", error: message });
      }
      throw error;
    } finally {
      for (const id of targets) this.#refreshing.delete(id);
      this.#emit();
    }

    return { updated, failed };
  }

  /** 启动时按 TTL 自动补拉过期数据 */
  async refreshStale() {
    const stale = this.list.filter((record) => this.isStale(record)).map((record) => record.id);
    if (stale.length === 0) return { updated: 0, failed: 0 };
    return this.refresh(stale);
  }
}
