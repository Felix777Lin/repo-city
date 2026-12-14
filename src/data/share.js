/**
 * URL 分享：把仓库列表写进地址栏，方便直接分享整座城市
 *
 * 约定：?repos=owner/repo,owner2/repo2
 *   - 读取时兼容多行 / 逗号，交给 parseRepoInput 统一解析
 *   - 写回使用 replaceState，不产生历史记录，避免返回键要按几十次
 *   - 只保留不会破坏 URL 的字符（仓库名限定在 [A-Za-z0-9._-]）
 */

const PARAM = "repos";

/** 从查询串中读出分享的仓库列表（换行分隔，直接喂给 parseRepoInput） */
export function readSharedRepos(search = window.location.search) {
  const raw = new URLSearchParams(search).get(PARAM);
  if (!raw) return "";
  return raw
    .split(/[,\s]+/)
    .map((item) => item.trim())
    .filter(Boolean)
    .join("\n");
}

/** 把当前仓库列表写回地址栏；列表为空时移除参数 */
export function writeSharedRepos(ids) {
  const url = new URL(window.location.href);
  if (!ids || ids.length === 0) {
    if (!url.searchParams.has(PARAM)) return;
    url.searchParams.delete(PARAM);
  } else {
    url.searchParams.set(PARAM, ids.join(","));
    // %2F / %2C 还原成 / 和 , 让链接保持可读
    url.search = url.search.replace(/%2F/gi, "/").replace(/%2C/gi, ",");
  }
  if (url.href !== window.location.href) {
    window.history.replaceState(null, "", url);
  }
}
