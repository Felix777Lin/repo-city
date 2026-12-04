"use client";

import { useMemo } from "react";
import { BuildingData } from "@/types";
import { DistrictRect } from "@/features/city/layout";
import { getLanguageColor } from "@/lib/languageColors";

interface RepoListProps {
  buildings: BuildingData[];
  districts?: DistrictRect[];
  selectedId?: string | null;
  onSelect?: (building: BuildingData) => void;
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("zh-CN").format(value);
}

/** 侧栏仓库列表：始终按 commit 数降序（与场景排序控件解耦） */
export default function RepoList({
  buildings,
  districts = [],
  selectedId,
  onSelect,
}: RepoListProps) {
  const sorted = useMemo(
    () =>
      [...buildings].sort(
        (a, b) => (b.commits ?? 0) - (a.commits ?? 0) || a.id.localeCompare(b.id)
      ),
    [buildings]
  );

  if (sorted.length === 0) return null;

  return (
    <div className="hidden md:flex fixed top-56 left-4 z-40 w-72 max-h-[52vh] flex-col bg-gray-900/90 backdrop-blur-md rounded-2xl border border-gray-700/50 shadow-2xl overflow-hidden">
      <div className="px-4 pt-3 pb-2 border-b border-gray-700/40">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-white">仓库 · 按 commits</span>
          <span className="text-xs text-gray-400">{sorted.length}</span>
        </div>
        {districts.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
            {districts.map((district) => (
              <span key={district.key} className="flex items-center gap-1.5 text-[11px] text-gray-400">
                <span
                  className="inline-block w-2 h-2 rounded-sm"
                  style={{ backgroundColor: district.color }}
                />
                <span className="max-w-20 truncate">{district.label}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="overflow-y-auto py-1">
        {sorted.map((building) => {
          const color = building.languageColor || getLanguageColor(building.language);
          const selected = selectedId === building.id;
          return (
            <button
              key={building.id}
              onClick={() => onSelect?.(building)}
              className={`w-full text-left px-4 py-2 flex items-center gap-2.5 transition-colors cursor-pointer ${
                selected ? "bg-[#00ff88]/10" : "hover:bg-gray-800/60"
              }`}
            >
              <span
                className="w-1.5 h-6 rounded-full flex-shrink-0"
                style={{ backgroundColor: color }}
              />
              <span className="flex-1 min-w-0">
                <span className="block text-xs text-white truncate">
                  {building.repositoryName || building.id}
                </span>
                <span className="block text-[10px] text-gray-500 truncate">
                  {building.language || "未标注"}
                  {building.archived ? " · archived" : ""}
                  {building.commitsCapped ? " · capped" : ""}
                  {building.unknown ? " · 数据缺失" : ""}
                </span>
              </span>
              <span className="text-[11px] font-mono text-[#00ff88] flex-shrink-0">
                {building.unknown ? "—" : formatNumber(building.commits ?? 0)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
