"use client";

import { useState } from "react";

interface SearchBarProps {
  onAddRepo: (repoName: string) => Promise<void>;
}

export default function SearchBar({ onAddRepo }: SearchBarProps) {
  const [repoName, setRepoName] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!repoName.trim()) {
      setError("请输入仓库名称");
      return;
    }
    
    setIsLoading(true);
    setError("");
    
    try {
      await onAddRepo(repoName.trim());
      setRepoName("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "添加仓库失败");
    } finally {
      setIsLoading(false);
    }
  };
  
  return (
    <div className="fixed top-20 left-4 z-50">
      <form onSubmit={handleSubmit} className="bg-gray-900/95 backdrop-blur-md rounded-xl border border-gray-700/50 shadow-2xl p-4 min-w-80">
        <div className="flex items-center gap-3">
          <div className="relative flex-1">
            <input
              type="text"
              value={repoName}
              onChange={(e) => setRepoName(e.target.value)}
              placeholder="搜索仓库名称..."
              className="w-full bg-gray-800/80 text-white px-4 py-2.5 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500/50 placeholder-gray-400 border border-gray-600/50 transition-all duration-200"
              disabled={isLoading}
            />
            {repoName && (
              <button
                type="button"
                onClick={() => setRepoName("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white transition-colors"
              >
                ✕
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={isLoading || !repoName.trim()}
            className="bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 disabled:from-gray-600 disabled:to-gray-700 text-white px-4 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 transform hover:scale-105 active:scale-95 disabled:scale-100 disabled:cursor-not-allowed shadow-lg hover:shadow-cyan-500/25"
          >
            {isLoading ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                添加
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <span>+</span>
                添加
              </span>
            )}
          </button>
        </div>
        {error && (
          <div className="mt-3 text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
            {error}
          </div>
        )}
      </form>
    </div>
  );
}
