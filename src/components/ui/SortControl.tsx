"use client";

import { useState } from "react";
import { ChartIcon, CodeIcon, BoxIcon } from "./Icons";

interface SortControlProps {
  onSortChange: (sortBy: 'stars' | 'name' | 'language') => void;
  currentSort: 'stars' | 'name' | 'language';
}

export default function SortControl({ onSortChange, currentSort }: SortControlProps) {
  const [isOpen, setIsOpen] = useState(false);
  
  const sortOptions = [
    { value: 'stars', label: 'Stars 数量', description: '按 Stars 从高到低排序', icon: <ChartIcon className="w-4 h-4" /> },
    { value: 'name', label: '仓库名称', description: '按名称字母顺序排序', icon: <BoxIcon className="w-4 h-4" /> },
    { value: 'language', label: '编程语言', description: '按语言分类排序', icon: <CodeIcon className="w-4 h-4" /> },
  ] as const;
  
  const currentOption = sortOptions.find(opt => opt.value === currentSort);
  
  return (
    <div className="fixed top-20 right-4 z-50">
      <div className="relative">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="bg-gray-900/95 backdrop-blur-md text-white px-4 py-2.5 rounded-xl border border-gray-700/50 text-sm flex items-center gap-3 hover:bg-gray-800/80 hover:border-gray-600/50 transition-all duration-200 cursor-pointer shadow-lg hover:shadow-[#00ff88]/10"
        >
          <ChartIcon className="w-4 h-4 text-[#00ff88]" />
          <span className="font-medium">排序</span>
          <span className="text-[#00ff88]">{currentOption?.label}</span>
          <span className={`text-gray-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}>▼</span>
        </button>
        
        {isOpen && (
          <div className="absolute top-full right-0 mt-2 bg-gray-900/95 backdrop-blur-md rounded-xl border border-gray-700/50 shadow-2xl overflow-hidden min-w-56">
            {sortOptions.map((option) => (
              <button
                key={option.value}
                onClick={() => {
                  onSortChange(option.value);
                  setIsOpen(false);
                }}
                className={`w-full px-4 py-3 text-left hover:bg-gray-800/60 transition-all duration-200 border-b border-gray-700/30 last:border-b-0 cursor-pointer ${
                  currentSort === option.value ? 'bg-[#00ff88]/10 border-l-2 border-l-[#00ff88]' : ''
                }`}
              >
                <div className="flex items-start gap-3">
                  <span className={`mt-0.5 ${currentSort === option.value ? 'text-[#00ff88]' : 'text-gray-400'}`}>
                    {option.icon}
                  </span>
                  <div className="flex-1">
                    <div className="text-sm text-white font-medium">{option.label}</div>
                    <div className="text-xs text-gray-400 mt-0.5">{option.description}</div>
                  </div>
                  {currentSort === option.value && (
                    <div className="w-2 h-2 bg-[#00ff88] rounded-full mt-2" />
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
