"use client";

import { useState, useMemo, useCallback } from "react";
import Building from "./Building";
import { BuildingData } from "@/types";
import { getMockBuildings, addUserToCity } from "@/lib/data";

interface DynamicBuildingsProps {
  onBuildingHover?: (building: BuildingData | null) => void;
}

export default function DynamicBuildings({ onBuildingHover }: DynamicBuildingsProps) {
  const [buildings, setBuildings] = useState<BuildingData[]>(() => getMockBuildings());
  const [isAdding, setIsAdding] = useState(false);
  
  // 添加新用户
  const handleAddUser = useCallback(async (username: string) => {
    if (isAdding) return;
    
    setIsAdding(true);
    
    try {
      const newBuilding = await addUserToCity(username);
      setBuildings(prev => [...prev, newBuilding]);
    } catch (error) {
      console.error("Failed to add user:", error);
      throw error;
    } finally {
      setIsAdding(false);
    }
  }, [isAdding]);
  
  // 使用 useMemo 优化渲染
  const buildingElements = useMemo(() => (
    buildings.map((building) => (
      <Building 
        key={building.id} 
        data={building} 
        onHover={onBuildingHover}
      />
    ))
  ), [buildings, onBuildingHover]);
  
  return (
    <>
      <group>
        {buildingElements}
      </group>
      
      {/* 添加用户组件 */}
      <SearchBar onAddUser={handleAddUser} isAdding={isAdding} />
    </>
  );
}

// 简化的搜索栏组件
function SearchBar({ onAddUser, isAdding }: { 
  onAddUser: (username: string) => Promise<void>;
  isAdding: boolean;
}) {
  const [username, setUsername] = useState("");
  const [error, setError] = useState("");
  const [showInput, setShowInput] = useState(false);
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!username.trim()) {
      setError("请输入用户名");
      return;
    }
    
    try {
      await onAddUser(username.trim());
      setUsername("");
      setError("");
      setShowInput(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "添加用户失败");
    }
  };
  
  if (!showInput) {
    return (
      <div className="fixed top-20 left-4 z-50">
        <button
          onClick={() => setShowInput(true)}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg shadow-xl transition-colors"
        >
          🔍 添加用户
        </button>
      </div>
    );
  }
  
  return (
    <div className="fixed top-20 left-4 z-50">
      <form onSubmit={handleSubmit} className="bg-gray-900/90 backdrop-blur rounded-lg border border-gray-700 shadow-xl p-3">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="输入 GitHub 用户名..."
            className="bg-gray-800 text-white px-3 py-2 rounded text-sm w-48 focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder-gray-400"
            disabled={isAdding}
            autoFocus
          />
          <button
            type="submit"
            disabled={isAdding || !username.trim()}
            className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white px-3 py-2 rounded text-sm transition-colors"
          >
            {isAdding ? "..." : "添加"}
          </button>
          <button
            type="button"
            onClick={() => {
              setShowInput(false);
              setError("");
              setUsername("");
            }}
            className="text-gray-400 hover:text-white px-2 py-1"
          >
            ✕
          </button>
        </div>
        
        {error && (
          <div className="text-red-400 text-xs mt-2">{error}</div>
        )}
      </form>
    </div>
  );
}
