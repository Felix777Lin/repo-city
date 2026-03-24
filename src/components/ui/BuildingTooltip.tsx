"use client";

import { BuildingData } from "@/types";
import { BuildingIcon, StarIcon, CodeIcon } from "./Icons";
import { getLanguageColor } from "@/lib/languageColors";

interface BuildingTooltipProps {
  building: BuildingData | null;
  position: { x: number; y: number } | null;
}

export default function BuildingTooltip({ building, position }: BuildingTooltipProps) {
  if (!building || !position) return null;
  
  const languageColor = getLanguageColor(building.language);
  
  return (
    <div
      className="fixed z-[100] pointer-events-none"
      style={{
        left: position.x + 15,
        top: position.y + 15,
        transform: position.x > window.innerWidth - 280 ? 'translateX(-290px)' : 'none',
      }}
    >
      <div className="bg-gray-900/95 backdrop-blur-md rounded-xl border border-gray-700/50 shadow-2xl p-4 min-w-64 max-w-72">
        {/* 头部 - 仓库名称 */}
        <div className="flex items-start gap-3 mb-3">
          <div className="w-8 h-8 bg-gradient-to-br from-[#00ff88] to-[#3b82f6] rounded-lg flex items-center justify-center flex-shrink-0">
            <BuildingIcon className="w-4 h-4 text-gray-900" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-bold text-white text-sm mb-1 truncate">
              {building.repositoryName || building.username}
            </div>
            {building.repositoryFullName && (
              <div className="text-xs text-gray-400 truncate">
                {building.repositoryFullName}
              </div>
            )}
          </div>
        </div>
        
        {/* Stars 统计 */}
        <div className="flex items-center gap-3 mb-3 p-2 bg-[#ffdd44]/10 border border-[#ffdd44]/20 rounded-lg">
          <StarIcon className="w-4 h-4 text-[#ffdd44]" />
          <span className="text-white font-semibold">{building.stars || 0}</span>
          <span className="text-gray-400 text-xs">Stars</span>
        </div>
        
        {/* 语言标签 */}
        {building.language && (
          <div className="flex items-center gap-3 p-2 bg-gray-800/50 border border-gray-700/50 rounded-lg">
            <div className="flex items-center gap-2">
              <div 
                className="w-3 h-3 rounded-full border border-gray-600"
                style={{ backgroundColor: languageColor }}
              />
              <CodeIcon className="w-3 h-3 text-gray-400" />
            </div>
            <span className="text-xs text-gray-300 font-medium">{building.language}</span>
          </div>
        )}
        
        {/* 建筑属性 */}
        <div className="mt-3 pt-3 border-t border-gray-700/50">
          <div className="text-xs text-gray-400 space-y-1">
            <div className="flex justify-between">
              <span>高度</span>
              <span className="text-white font-medium">{building.height} 层</span>
            </div>
            <div className="flex justify-between">
              <span>尺寸</span>
              <span className="text-white font-medium">{building.width}×{building.depth}</span>
            </div>
          </div>
        </div>
        
        {/* 装饰性箭头 */}
        <div 
          className="absolute -left-2 top-4 w-4 h-4 bg-gray-900/95 border-l border-t border-gray-700/50 transform rotate-45"
          style={{
            left: position.x > window.innerWidth - 280 ? 'auto' : '-8px',
            right: position.x > window.innerWidth - 280 ? '-8px' : 'auto',
            transform: position.x > window.innerWidth - 280 ? 'rotate-45deg)' : 'rotate(-45deg)',
          }}
        />
      </div>
    </div>
  );
}
