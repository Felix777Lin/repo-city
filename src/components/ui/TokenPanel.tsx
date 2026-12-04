"use client";

import { useEffect, useState } from "react";
import { clearToken, getToken, setToken } from "@/features/city/token-store";

interface TokenPanelProps {
  onTokenChange?: () => void;
}

/**
 * 可选：填写自己的 GitHub token，仅保存在本机 localStorage，
 * 用于实时刷新公开/私有仓库数据。
 */
export default function TokenPanel({ onTokenChange }: TokenPanelProps) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setSaved(getToken() !== null);
  }, []);

  const handleSave = () => {
    if (!value.trim()) return;
    setToken(value);
    setValue("");
    setSaved(true);
    onTokenChange?.();
  };

  const handleClear = () => {
    clearToken();
    setSaved(false);
    setValue("");
    onTokenChange?.();
  };

  return (
    <div className="fixed bottom-4 left-4 z-50">
      {!open ? (
        <button
          onClick={() => setOpen(true)}
          className={`px-4 py-2 rounded-xl border text-sm backdrop-blur transition-colors cursor-pointer ${
            saved
              ? "bg-[#00ff88]/15 border-[#00ff88]/40 text-[#00ff88] hover:bg-[#00ff88]/25"
              : "bg-gray-900/90 border-gray-700/60 text-gray-300 hover:bg-gray-800/90"
          }`}
        >
          {saved ? "🔑 Token 已配置" : "🔑 配置 GitHub Token"}
        </button>
      ) : (
        <div className="w-80 bg-gray-900/95 backdrop-blur-md rounded-xl border border-gray-700/60 shadow-2xl p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-white">GitHub Token（可选）</span>
            <button
              onClick={() => setOpen(false)}
              className="text-gray-400 hover:text-white text-xs cursor-pointer"
            >
              收起
            </button>
          </div>
          <p className="text-xs text-gray-400 mb-3 leading-relaxed">
            仅保存在本机浏览器，只发往 api.github.com。含私有仓库实时刷新需要 <code>repo</code> 权限，仅公开数据用 <code>public_repo</code> 即可。
          </p>
          <input
            type="password"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={saved ? "已保存，输入新 token 可替换" : "ghp_... / github_pat_..."}
            className="w-full bg-gray-800/80 text-white px-3 py-2 rounded-lg text-sm border border-gray-600/50 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
          />
          <div className="flex gap-2 mt-3">
            <button
              onClick={handleSave}
              disabled={!value.trim()}
              className="flex-1 bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 disabled:from-gray-600 disabled:to-gray-700 text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              保存并使用
            </button>
            {saved && (
              <button
                onClick={handleClear}
                className="px-3 py-2 rounded-lg text-sm border border-red-500/30 text-red-400 hover:bg-red-500/10 cursor-pointer"
              >
                清除
              </button>
            )}
          </div>
          <a
            href="https://github.com/settings/tokens"
            target="_blank"
            rel="noopener noreferrer"
            className="block mt-3 text-xs text-cyan-400 hover:text-cyan-300 text-center"
          >
            去 GitHub 创建 token →
          </a>
        </div>
      )}
    </div>
  );
}
