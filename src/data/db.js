/**
 * IndexedDB 缓存层（Dexie）
 *
 * 只存仓库指标与列表，不存 Token。
 * 表结构：repos
 *   id            主键，"owner/repo" 小写
 *   addedAt       加入城市的时间戳，用于稳定排序
 *   pushedAt      最近推送时间（字符串），用于刷新判断
 *   language      主语言，便于后续筛选
 */

import Dexie from "dexie";

export const db = new Dexie("gitrepocity");

db.version(1).stores({
  repos: "&id, addedAt, pushedAt, language",
});

/** 写入前去掉纯内存态字段，避免把 loading 状态持久化 */
function toRow(record) {
  const { status, error, ...row } = record;
  return row;
}

export async function loadRepos() {
  const rows = await db.repos.orderBy("addedAt").toArray();
  return rows.map((row) => ({ ...row, status: "idle", error: null }));
}

export async function saveRepo(record) {
  await db.repos.put(toRow(record));
}

export async function saveRepos(records) {
  if (records.length === 0) return;
  await db.repos.bulkPut(records.map(toRow));
}

export async function removeRepo(id) {
  await db.repos.delete(id);
}

export async function clearRepos() {
  await db.repos.clear();
}
