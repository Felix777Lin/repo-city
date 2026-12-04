"use client";

import { useState } from "react";

interface SearchBarProps {
  onSearchUser: (login: string) => void;
}

export default function SearchBar({ onSearchUser }: SearchBarProps) {
  const [login, setLogin] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const value = login.trim();
    if (!value) {
      setError("请输入 GitHub 用户名");
      return;
    }
    if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(value)) {
      setError("用户名格式不正确");
      return;
    }
    setError("");
    setLogin("");
    onSearchUser(value);
  };

  return (
    <div className="fixed top-20 left-4 z-50">
      <form
        onSubmit={handleSubmit}
        className="bg-gray-900/95 backdrop-blur-md rounded-xl border border-gray-700/50 shadow-2xl p-4 min-w-80"
      >
        <div className="flex items-center gap-3">
          <div className="relative flex-1">
            <input
              type="text"
              value={login}
              onChange={(event) => setLogin(event.target.value)}
              placeholder="搜索 GitHub 用户名…"
              className="w-full bg-gray-800/80 text-white px-4 py-2.5 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500/50 placeholder-gray-400 border border-gray-600/50 transition-all duration-200"
            />
            {login && (
              <button
                type="button"
                onClick={() => setLogin("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white transition-colors"
              >
                ✕
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={!login.trim()}
            className="bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 disabled:from-gray-600 disabled:to-gray-700 text-white px-4 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 transform hover:scale-105 active:scale-95 disabled:scale-100 disabled:cursor-not-allowed shadow-lg hover:shadow-cyan-500/25 cursor-pointer"
          >
            查看城市
          </button>
        </div>
        <div className="mt-2 text-xs text-gray-500">
          已预生成城市直接打开；其他用户需配置 token 实时生成。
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
