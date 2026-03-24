"use client";

import { useState, useMemo, useEffect } from "react";
import { lazy, Suspense } from "react";
import { BuildingData } from "@/types";
import SearchBar from "@/components/ui/SearchBar";
import SortControl from "@/components/ui/SortControl";
import LanguageFilter from "@/components/ui/LanguageFilter";
import UserProfile from "@/components/ui/UserProfile";
import BuildingTooltip from "@/components/ui/BuildingTooltip";
import Navigation from "@/components/ui/Navigation";
import { XIcon } from "@/components/ui/Icons";
import { GitHubRepo } from "@/types/github";
import { getInitialBuildings, addRepoToCity } from "@/lib/data";

// 懒加载 3D 场景
const CityScene = lazy(() => import("@/components/city/CityScene"));

export default function CityPage() {
  const [buildings, setBuildings] = useState<BuildingData[]>([]);
  const [newBuildingIds, setNewBuildingIds] = useState<Set<string>>(new Set());
  const [hoveredBuilding, setHoveredBuilding] = useState<BuildingData | null>(null);
  const [selectedBuildingId, setSelectedBuildingId] = useState<string | null>(null);
  const [mousePosition, setMousePosition] = useState<{ x: number; y: number } | null>(null);
  const [sortBy, setSortBy] = useState<'stars' | 'name' | 'language'>('stars');
  const [filterLanguage, setFilterLanguage] = useState<string | null>(null);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [isLoading, setIsLoading] = useState(true);

  // 初始化建筑数据
  useEffect(() => {
    async function loadBuildings() {
      try {
        setIsLoading(true);
        const initialBuildings = await getInitialBuildings();
        setBuildings(initialBuildings);
      } catch (error) {
        console.error('Failed to load initial buildings:', error);
      } finally {
        setIsLoading(false);
      }
    }
    loadBuildings();
  }, []);

  // 获取过滤和排序后的建筑
  const filteredBuildings = useMemo(() => {
    let filtered = [...buildings];
    
    // 语言过滤
    if (filterLanguage) {
      filtered = filtered.filter(b => b.language === filterLanguage);
    }
    
    // 排序
    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'stars':
          return (b.stars || 0) - (a.stars || 0);
        case 'name':
          return (a.repositoryName || a.username).localeCompare(b.repositoryName || b.username);
        case 'language':
          return (a.language || '').localeCompare(b.language || '');
        default:
          return 0;
      }
    });
    
    return filtered;
  }, [buildings, sortBy, filterLanguage]);

  // 添加仓库
  const handleAddRepo = async (repoName: string) => {
    try {
      const newBuilding = await addRepoToCity(repoName, buildings);
      setBuildings(prev => [...prev, newBuilding]);
      setNewBuildingIds(prev => new Set(prev).add(newBuilding.id));
    } catch (error) {
      console.error("Failed to add repository:", error);
      throw error;
    }
  };

  // 删除建筑
  const handleDeleteBuilding = (buildingId: string) => {
    setBuildings(prev => prev.filter(b => b.id !== buildingId));
    if (selectedBuildingId === buildingId) {
      setSelectedBuildingId(null);
    }
  };

  // 处理建筑点击
  const handleBuildingClick = (building: BuildingData) => {
    setSelectedBuildingId(building.id);
  };

  // 处理地面点击
  const handleGroundClick = () => {
    setSelectedBuildingId(null);
  };

  // 处理鼠标移动
  const handleMouseMove = (e: React.MouseEvent) => {
    setMousePosition({ x: e.clientX, y: e.clientY });
  };

  return (
    <div className={`relative w-full h-screen overflow-hidden transition-colors duration-300 ${
      theme === 'dark' 
        ? 'bg-gradient-to-b from-gray-900 to-black' 
        : 'bg-gradient-to-b from-gray-100 to-gray-200'
    }`} onMouseMove={handleMouseMove}>
      {/* 导航栏 */}
      <Navigation />
      
      {/* 主题切换按钮 */}
      <button
        onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        className={`fixed top-20 right-4 z-50 px-4 py-2 rounded-xl border transition-all duration-200 cursor-pointer ${
          theme === 'dark'
            ? 'bg-gray-900/95 border-gray-700/50 text-white hover:bg-gray-800/80'
            : 'bg-white/95 border-gray-300 text-gray-900 hover:bg-gray-50'
        }`}
      >
        {theme === 'dark' ? '🌙 深色' : '☀️ 浅色'}
      </button>
      
      {/* 3D 场景 */}
      <Suspense fallback={
        <div className="w-full h-full flex items-center justify-center">
          <div className={`text-xl ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
            加载 3D 城市场景中...
          </div>
        </div>
      }>
        {isLoading ? (
          <div className="w-full h-full flex items-center justify-center">
            <div className={`text-xl ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
              正在加载仓库数据...
            </div>
          </div>
        ) : (
          <CityScene
            buildings={filteredBuildings}
            newBuildingIds={newBuildingIds}
            onBuildingHover={setHoveredBuilding}
            onBuildingClick={handleBuildingClick}
            onGroundClick={handleGroundClick}
            selectedBuildingId={selectedBuildingId}
            onMouseMove={setMousePosition}
            theme={theme}
          />
        )}
      </Suspense>

      {/* UI 控件 */}
      <SearchBar onAddRepo={handleAddRepo} />
      <SortControl onSortChange={setSortBy} currentSort={sortBy} />
      <LanguageFilter
        buildings={buildings}
        selectedLanguage={filterLanguage}
        onLanguageChange={setFilterLanguage}
      />

      {/* 用户信息面板 */}
      {selectedBuildingId && (() => {
        const selectedBuilding = buildings.find(b => b.id === selectedBuildingId);
        return selectedBuilding ? (
          <UserProfile
            building={selectedBuilding}
            onDelete={handleDeleteBuilding}
            onClose={handleGroundClick}
          />
        ) : null;
      })()}

      {/* 悬浮提示 */}
      <BuildingTooltip
        building={hoveredBuilding}
        position={mousePosition}
      />
    </div>
  );
}
