/** UI 展示用的格式化工具 */

const numberFormatter = new Intl.NumberFormat("zh-CN");

export function formatNumber(value) {
  return numberFormatter.format(Number.isFinite(value) ? value : 0);
}

export function formatRelativeTime(isoString) {
  if (!isoString) return "未知";
  const time = Date.parse(isoString);
  if (!Number.isFinite(time)) return "未知";

  const diff = Date.now() - time;
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;

  if (diff < minute) return "刚刚";
  if (diff < hour) return `${Math.floor(diff / minute)} 分钟前`;
  if (diff < day) return `${Math.floor(diff / hour)} 小时前`;
  if (diff < 30 * day) return `${Math.floor(diff / day)} 天前`;
  if (diff < 365 * day) return `${Math.floor(diff / (30 * day))} 个月前`;
  return `${Math.floor(diff / (365 * day))} 年前`;
}

export function formatDate(isoString) {
  if (!isoString) return "未知";
  const time = Date.parse(isoString);
  if (!Number.isFinite(time)) return "未知";
  return new Date(time).toLocaleDateString("zh-CN");
}
