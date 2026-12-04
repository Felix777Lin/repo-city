"use client";

import { useMemo, useRef } from "react";
import { BuildingData } from "@/types";
import { DistrictRect } from "@/features/city/layout";
import { getLanguageColor } from "@/lib/languageColors";

interface CityFallbackProps {
  buildings: BuildingData[];
  districts?: DistrictRect[];
  side: number;
  login?: string | null;
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("zh-CN").format(value);
}

/** 窄屏 / 无 WebGL 时的只读降级：静态城市画面 + commit 排序列表 */
export default function CityFallback({
  buildings,
  districts = [],
  side,
  login,
}: CityFallbackProps) {
  const svgRef = useRef<SVGSVGElement>(null);

  const sorted = useMemo(
    () =>
      [...buildings].sort(
        (a, b) => (b.commits ?? 0) - (a.commits ?? 0) || a.id.localeCompare(b.id)
      ),
    [buildings]
  );

  const handleDownload = () => {
    const svg = svgRef.current;
    if (!svg) return;
    const source = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([source], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${login ?? "city"}-city.svg`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="absolute inset-0 z-10 overflow-y-auto pt-56 md:pt-48 pb-24 px-4">
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="bg-gray-900/90 backdrop-blur-md rounded-2xl border border-gray-700/50 p-4">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div>
              <div className="text-sm font-semibold text-white">静态城市画面</div>
              <div className="text-xs text-gray-400">
                当前设备为窄屏或 WebGL 不可用，已降级为只读列表。
              </div>
            </div>
            <button
              onClick={handleDownload}
              className="px-3 py-2 rounded-lg border border-gray-600/60 text-xs text-gray-200 hover:bg-gray-800/80 transition-colors cursor-pointer flex-shrink-0"
            >
              保存静态图
            </button>
          </div>

          <svg
            ref={svgRef}
            xmlns="http://www.w3.org/2000/svg"
            viewBox={`0 0 ${side} ${side}`}
            className="w-full h-auto rounded-xl border border-gray-700/50 bg-[#0b0b1c]"
          >
            <rect x={0} y={0} width={side} height={side} fill="#0b0b1c" />
            {districts.map((district) => (
              <g key={district.key}>
                <rect
                  x={district.x - district.width / 2 + side / 2}
                  y={district.z - district.depth / 2 + side / 2}
                  width={district.width}
                  height={district.depth}
                  fill={district.color}
                  fillOpacity={0.18}
                  stroke={district.color}
                  strokeOpacity={0.75}
                  strokeWidth={0.8}
                  rx={1.5}
                />
                <text
                  x={district.x + side / 2}
                  y={district.z - district.depth / 2 + side / 2 + side * 0.032}
                  textAnchor="middle"
                  fill={district.color}
                  fontSize={side * 0.026}
                  fontWeight={600}
                >
                  {district.label}
                </text>
              </g>
            ))}
            {buildings.map((building) => {
              const baseWidth = Math.max(1, building.width * 2);
              const cellW = building.position.cellW ?? Number.POSITIVE_INFINITY;
              const cellD = building.position.cellD ?? Number.POSITIVE_INFINITY;
              const width = Math.max(1, Math.min(baseWidth, cellW * 0.72, cellD * 0.72));
              const color = building.languageColor || getLanguageColor(building.language);
              return (
                <rect
                  key={building.id}
                  x={building.position.x - width / 2 + side / 2}
                  y={building.position.z - width / 2 + side / 2}
                  width={width}
                  height={width}
                  fill={color}
                  stroke="#05050f"
                  strokeWidth={0.25}
                  rx={0.4}
                />
              );
            })}
          </svg>

          {districts.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
              {districts.map((district) => (
                <span key={district.key} className="flex items-center gap-1.5 text-[11px] text-gray-400">
                  <span
                    className="inline-block w-2 h-2 rounded-sm"
                    style={{ backgroundColor: district.color }}
                  />
                  {district.label}
                  <span className="text-gray-600">
                    {district.repos} 仓库 · {formatNumber(district.commits)}
                  </span>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="bg-gray-900/90 backdrop-blur-md rounded-2xl border border-gray-700/50 overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-700/40 flex items-center justify-between">
            <span className="text-sm font-semibold text-white">仓库 · 按 commits</span>
            <span className="text-xs text-gray-400">{sorted.length}</span>
          </div>
          <div className="divide-y divide-gray-800/60">
            {sorted.map((building, index) => {
              const color = building.languageColor || getLanguageColor(building.language);
              return (
                <div key={building.id} className="px-4 py-2.5 flex items-center gap-3">
                  <span className="w-5 text-[11px] text-gray-600 font-mono">{index + 1}</span>
                  <span
                    className="w-1.5 h-6 rounded-full flex-shrink-0"
                    style={{ backgroundColor: color }}
                  />
                  <span className="flex-1 min-w-0">
                    <span className="block text-xs text-white truncate">
                      {building.repositoryName || building.id}
                    </span>
                    <span className="block text-[10px] text-gray-500">
                      {building.language || "未标注"}
                      {building.archived ? " · archived" : ""}
                      {building.commitsCapped ? " · capped" : ""}
                      {building.unknown ? " · 数据缺失" : ""}
                    </span>
                  </span>
                  <span className="text-[11px] font-mono text-[#00ff88]">
                    {building.unknown ? "—" : formatNumber(building.commits ?? 0)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
