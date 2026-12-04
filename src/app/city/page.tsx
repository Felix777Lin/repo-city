"use client";

import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { BuildingData } from "@/types";
import { CityIndex } from "@/lib/contracts/city";
import { payloadToBuildings } from "@/features/city/view-model";
import { computeCityLayout } from "@/features/city/layout";
import { loadCityIndex } from "@/features/city/static-source";
import { useCity } from "@/features/city/useCity";
import SearchBar from "@/components/ui/SearchBar";
import SortControl from "@/components/ui/SortControl";
import LanguageFilter from "@/components/ui/LanguageFilter";
import UserProfile from "@/components/ui/UserProfile";
import BuildingTooltip from "@/components/ui/BuildingTooltip";
import Navigation from "@/components/ui/Navigation";
import TokenPanel from "@/components/ui/TokenPanel";
import RepoList from "@/components/ui/RepoList";
import CityFallback from "@/components/city/CityFallback";

const CityCanvas = lazy(() => import("@/components/city/CityCanvas"));

function formatNumber(value: number): string {
  return new Intl.NumberFormat("zh-CN").format(value);
}

export default function CityPage() {
  const [username, setUsername] = useState<string | null>(null);
  const [index, setIndex] = useState<CityIndex | null>(null);
  const [hoveredBuilding, setHoveredBuilding] = useState<BuildingData | null>(null);
  const [selectedBuildingId, setSelectedBuildingId] = useState<string | null>(null);
  const [mousePosition, setMousePosition] = useState<{ x: number; y: number } | null>(null);
  const [sortBy, setSortBy] = useState<"stars" | "name" | "language">("stars");
  const [filterLanguage, setFilterLanguage] = useState<string | null>(null);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [isNarrow, setIsNarrow] = useState(false);
  const [webglSupported, setWebglSupported] = useState(true);

  const { payload, loading, error, notPrepared, source, refresh } = useCity(username);

  // 窄屏 / 无 WebGL 时降级为只读列表 + 静态画面
  useEffect(() => {
    const check = () => {
      setIsNarrow(window.matchMedia("(max-width: 767px)").matches);
      try {
        const canvas = document.createElement("canvas");
        setWebglSupported(Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl")));
      } catch {
        setWebglSupported(false);
      }
    };
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  // 读取 URL 上的 ?u= 并支持浏览器前进/后退
  useEffect(() => {
    const read = () => {
      const value = new URLSearchParams(window.location.search).get("u");
      setUsername(value && value.trim() ? value.trim() : null);
    };
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, []);

  useEffect(() => {
    loadCityIndex()
      .then(setIndex)
      .catch(() => setIndex(null));
  }, []);

  useEffect(() => {
    setSelectedBuildingId(null);
  }, [payload]);

  const buildings = useMemo(() => (payload ? payloadToBuildings(payload) : []), [payload]);

  const filteredBuildings = useMemo(() => {
    let filtered = [...buildings];
    if (filterLanguage) {
      filtered = filtered.filter((building) => building.language === filterLanguage);
    }
    filtered.sort((a, b) => {
      switch (sortBy) {
        case "stars":
          return (b.stars || 0) - (a.stars || 0);
        case "name":
          return (a.repositoryName || a.username).localeCompare(b.repositoryName || b.username);
        case "language":
          return (a.language || "").localeCompare(b.language || "");
        default:
          return 0;
      }
    });
    return filtered;
  }, [buildings, sortBy, filterLanguage]);

  const selectedBuilding = useMemo(
    () => buildings.find((building) => building.id === selectedBuildingId) ?? null,
    [buildings, selectedBuildingId]
  );

  const fallback = isNarrow || !webglSupported;

  // 语言街区 treemap：过滤/排序变化时重新计算，渲染层做 300ms 过渡
  const layout = useMemo(
    () =>
      computeCityLayout(
        filteredBuildings.map((building) => ({
          id: building.id,
          language: building.language ?? null,
          commits: building.commits ?? 0,
        }))
      ),
    [filteredBuildings]
  );

  const placedBuildings = useMemo(
    () =>
      filteredBuildings.map((building) => ({
        ...building,
        position: layout.positions.get(building.id) ?? building.position,
      })),
    [filteredBuildings, layout]
  );

  const navigateToCity = (login: string | null) => {
    const url = new URL(window.location.href);
    if (login) url.searchParams.set("u", login);
    else url.searchParams.delete("u");
    window.history.pushState({}, "", url.toString());
    setUsername(login);
  };

  const handleSearchUser = (login: string) => {
    navigateToCity(login.trim());
  };

  const handleMouseMove = (event: React.MouseEvent) => {
    setMousePosition({ x: event.clientX, y: event.clientY });
  };

  return (
    <div
      className={`relative w-full h-screen overflow-hidden transition-colors duration-300 ${
        theme === "dark"
          ? "bg-gradient-to-b from-gray-900 to-black"
          : "bg-gradient-to-b from-gray-100 to-gray-200"
      }`}
      onMouseMove={handleMouseMove}
    >
      <Navigation />

      {/* 右侧状态与刷新 */}
      {username && (
        <div className="fixed top-4 right-4 z-50 hidden md:flex items-center gap-2">
          <div
            className={`px-3 py-2 rounded-xl border text-xs backdrop-blur ${
              theme === "dark"
                ? "bg-gray-900/90 border-gray-700/50 text-gray-300"
                : "bg-white/90 border-gray-300 text-gray-700"
            }`}
          >
            <span className="font-medium">@{username}</span>
            {payload && (
              <span className="ml-2 text-gray-400">
                {payload.stats.repos} 仓库 / {formatNumber(payload.stats.commits)} commits
              </span>
            )}
            {source === "live" && <span className="ml-2 text-[#00ff88]">实时</span>}
            {source === "static" && <span className="ml-2 text-gray-400">预生成</span>}
            {payload?.partial && <span className="ml-2 text-amber-400">部分数据</span>}
          </div>
          <button
            onClick={refresh}
            disabled={loading}
            className={`px-3 py-2 rounded-xl border text-xs transition-colors cursor-pointer ${
              theme === "dark"
                ? "bg-gray-900/90 border-gray-700/50 text-gray-200 hover:bg-gray-800/90"
                : "bg-white/90 border-gray-300 text-gray-700 hover:bg-gray-50"
            } disabled:opacity-50`}
            title="配置 token 后为实时刷新；否则重新读取静态快照"
          >
            {loading ? "刷新中…" : "刷新数据"}
          </button>
        </div>
      )}

      {/* 场景 / 空态 */}
      {!username ? (
        <div className="absolute inset-0 z-10 overflow-y-auto pt-32 pb-16 px-6">
          <div className="max-w-4xl mx-auto">
            <h1 className="text-3xl md:text-4xl font-bold text-white text-center mb-3">
              选择一座已经预生成的 GitHub 城市
            </h1>
            <p className="text-gray-400 text-center mb-8">
              静态快照不产生任何 GitHub 请求；填写自己的 token 可实时生成任意公开或私有仓库城市。
            </p>
            {index && index.cities.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {index.cities.map((city) => (
                  <button
                    key={city.login}
                    onClick={() => navigateToCity(city.login)}
                    className="text-left bg-gray-900/80 hover:bg-gray-800/90 border border-gray-700/60 hover:border-[#00ff88]/40 rounded-2xl p-4 transition-all cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={city.avatarUrl}
                        alt={city.login}
                        className="w-12 h-12 rounded-full border border-gray-700"
                      />
                      <div className="min-w-0">
                        <div className="text-white font-semibold truncate">
                          {city.name || city.login}
                        </div>
                        <div className="text-xs text-gray-400 truncate">@{city.login}</div>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between text-xs text-gray-400">
                      <span>{city.repos} 仓库</span>
                      <span>{formatNumber(city.commits)} commits</span>
                    </div>
                    {city.partial && <div className="mt-2 text-xs text-amber-400">部分数据</div>}
                  </button>
                ))}
              </div>
            ) : (
              <div className="text-center text-gray-400 bg-gray-900/70 border border-gray-700/50 rounded-2xl p-8">
                <div className="text-4xl mb-3">🏙️</div>
                <div className="text-white mb-2">还没有预生成的城市</div>
                <div className="text-sm">
                  运行 <code className="text-[#00ff88]">npm run generate:cities</code> 生成快照，或在右下角配置 token 后直接搜索用户名。
                </div>
              </div>
            )}
          </div>
        </div>
      ) : loading ? (
        <div className="absolute inset-0 z-10 flex items-center justify-center">
          <div className={theme === "dark" ? "text-white" : "text-gray-900"}>
            正在加载 @{username} 的城市…
          </div>
        </div>
      ) : notPrepared ? (
        <div className="absolute inset-0 z-10 flex items-center justify-center px-6">
          <div className="max-w-lg w-full bg-gray-900/90 border border-gray-700/60 rounded-2xl p-8 text-center">
            <div className="text-4xl mb-3">🧭</div>
            <div className="text-white text-lg font-semibold mb-2">
              @{username} 的城市尚未预生成
            </div>
            <p className="text-gray-400 text-sm mb-5 leading-relaxed">
              静态快照只包含公开仓库。你可以在左下角填入自己的 GitHub token，实时生成该用户的公开/私有仓库城市（token 仅保存在本机）。
            </p>
            <button
              onClick={() => navigateToCity(null)}
              className="px-4 py-2 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-500 text-white text-sm font-medium cursor-pointer"
            >
              查看已预生成城市
            </button>
          </div>
        </div>
      ) : error ? (
        <div className="absolute inset-0 z-10 flex items-center justify-center px-6">
          <div className="max-w-lg w-full bg-gray-900/90 border border-red-500/30 rounded-2xl p-8 text-center">
            <div className="text-4xl mb-3">⚠️</div>
            <div className="text-white text-lg font-semibold mb-2">城市加载失败</div>
            <p className="text-gray-400 text-sm mb-5">{error}</p>
            <button
              onClick={refresh}
              className="px-4 py-2 rounded-lg bg-gray-800 border border-gray-600 text-white text-sm cursor-pointer"
            >
              重试
            </button>
          </div>
        </div>
      ) : fallback ? (
        <CityFallback
          buildings={placedBuildings}
          districts={layout.districts}
          side={layout.side}
          login={username}
        />
      ) : (
        <>
          <Suspense
            fallback={
              <div className="absolute inset-0 z-10 flex items-center justify-center">
                <div className={theme === "dark" ? "text-white" : "text-gray-900"}>
                  加载 3D 城市场景中…
                </div>
              </div>
            }
          >
            <CityCanvas
              buildings={placedBuildings}
              districts={layout.districts}
              onBuildingHover={setHoveredBuilding}
              onBuildingClick={(building) => setSelectedBuildingId(building.id)}
              onGroundClick={() => setSelectedBuildingId(null)}
              selectedBuildingId={selectedBuildingId}
              theme={theme}
            />
          </Suspense>

          {payload && filteredBuildings.length === 0 && (
            <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none">
              <div className="bg-gray-900/85 border border-gray-700/60 rounded-2xl px-6 py-4 text-gray-300 text-sm">
                还没有可展示的仓库（空仓库不计入城市）
              </div>
            </div>
          )}

          <RepoList
            buildings={filteredBuildings}
            districts={layout.districts}
            selectedId={selectedBuildingId}
            onSelect={(building) => setSelectedBuildingId(building.id)}
          />
        </>
      )}

      <SearchBar onSearchUser={handleSearchUser} />

      {username && !selectedBuildingId && payload && !fallback && (
        <>
          <SortControl onSortChange={setSortBy} currentSort={sortBy} />
          <LanguageFilter
            buildings={buildings}
            selectedLanguage={filterLanguage}
            onLanguageChange={setFilterLanguage}
          />
        </>
      )}

      {selectedBuilding && (
        <UserProfile
          building={selectedBuilding}
          profile={payload?.profile ?? null}
          onClose={() => setSelectedBuildingId(null)}
        />
      )}

      <BuildingTooltip building={hoveredBuilding} position={mousePosition} />

      <TokenPanel onTokenChange={refresh} />

      {/* 主题切换 */}
      <button
        onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        className={`fixed bottom-4 right-4 z-50 px-4 py-2 rounded-xl border transition-all duration-200 cursor-pointer ${
          theme === "dark"
            ? "bg-gray-900/95 border-gray-700/50 text-white hover:bg-gray-800/80"
            : "bg-white/95 border-gray-300 text-gray-900 hover:bg-gray-50"
        }`}
      >
        {theme === "dark" ? "🌙 深色" : "☀️ 浅色"}
      </button>
    </div>
  );
}
