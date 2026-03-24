"use client";

import { useState, useMemo } from "react";
import { BuildingData } from "@/types";
import { getLanguageColor } from "@/lib/languageColors";

interface LanguageFilterProps {
  buildings: BuildingData[];
  selectedLanguage: string | null;
  onLanguageChange: (language: string | null) => void;
}

export default function LanguageFilter({ buildings, selectedLanguage, onLanguageChange }: LanguageFilterProps) {
  const [isOpen, setIsOpen] = useState(false);
  
  // 统计各语言的建筑数量
  const languageStats = useMemo(() => {
    const stats: Record<string, number> = {};
    buildings.forEach(b => {
      if (b.language) {
        stats[b.language] = (stats[b.language] || 0) + 1;
      }
    });
    return Object.entries(stats).sort((a, b) => b[1] - a[1]);
  }, [buildings]);
  
  const totalBuildings = buildings.length;
  
  return (
    <div className="fixed top-32 right-4 z-50">
      <div className="relative">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="bg-gray-900/90 backdrop-blur text-white px-3 py-2 rounded-lg border border-gray-700 text-sm flex items-center gap-2 hover:bg-gray-800 transition-colors"
        >
          <span>🏷️ 语言:</span>
          <span className={selectedLanguage ? "text-blue-400" : "text-gray-400"}>
            {selectedLanguage || "全部"}
          </span>
          <span className="text-gray-400">{isOpen ? '▲' : '▼'}</span>
        </button>
        
        {isOpen && (
          <div className="absolute top-full right-0 mt-2 bg-gray-900/95 backdrop-blur rounded-lg border border-gray-700 shadow-xl overflow-hidden min-w-56 max-h-80 overflow-y-auto">
            {/* 全部选项 */}
            <button
              onClick={() => {
                onLanguageChange(null);
                setIsOpen(false);
              }}
              className={`w-full px-4 py-3 text-left hover:bg-gray-800 transition-colors ${
                selectedLanguage === null ? 'bg-gray-800/50' : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-gray-500" />
                  <span className="text-sm text-white">全部语言</span>
                </div>
                <span className="text-xs text-gray-400">{totalBuildings}</span>
              </div>
              {selectedLanguage === null && (
                <div className="text-xs text-blue-400 mt-1">✓ 当前选择</div>
              )}
            </button>
            
            {/* 分隔线 */}
            <div className="border-t border-gray-700 my-1" />
            
            {/* 各语言选项 */}
            {languageStats.map(([language, count]) => {
              const color = getLanguageColor(language);
              return (
                <button
                  key={language}
                  onClick={() => {
                    onLanguageChange(language);
                    setIsOpen(false);
                  }}
                  className={`w-full px-4 py-3 text-left hover:bg-gray-800 transition-colors ${
                    selectedLanguage === language ? 'bg-gray-800/50' : ''
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div 
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: color }}
                      />
                      <span className="text-sm text-white">{language}</span>
                    </div>
                    <span className="text-xs text-gray-400">{count}</span>
                  </div>
                  {selectedLanguage === language && (
                    <div className="text-xs text-blue-400 mt-1">✓ 当前选择</div>
                  )}
                </button>
              );
            })}
            
            {languageStats.length === 0 && (
              <div className="px-4 py-3 text-sm text-gray-400">
                暂无语言数据
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
