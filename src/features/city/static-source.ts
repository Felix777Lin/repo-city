/**
 * 静态快照数据源：读取同源 `public/cities/*.json`
 * 不产生任何 GitHub 请求。
 */

import { CityIndex, CityPayload, parseCityIndex, parseCityPayload } from "@/lib/contracts/city";

const BASE = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/cities`;

export class CityNotPreparedError extends Error {
  login: string;

  constructor(login: string) {
    super(`用户 ${login} 的城市尚未预生成`);
    this.name = "CityNotPreparedError";
    this.login = login;
  }
}

export async function loadCityIndex(): Promise<CityIndex> {
  const response = await fetch(`${BASE}/index.json`, { cache: "no-store" });
  if (!response.ok) return { generatedAt: new Date(0).toISOString(), cities: [] };
  return parseCityIndex(await response.json());
}

export async function loadStaticCity(login: string): Promise<CityPayload> {
  const file = `${BASE}/${encodeURIComponent(login.trim().toLowerCase())}.json`;
  const response = await fetch(file, { cache: "no-store" });
  if (response.status === 404) throw new CityNotPreparedError(login);
  if (!response.ok) throw new Error(`城市快照读取失败（${response.status}）`);
  return parseCityPayload(await response.json());
}
