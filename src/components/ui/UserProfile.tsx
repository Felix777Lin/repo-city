"use client";

import { useEffect, useRef, useState } from "react";
import { BuildingData, UserData } from "@/types";
import { GitHubRepo } from "@/types/github";
import { XIcon, StarIcon, UsersIcon, BoxIcon, CodeIcon, ArrowRightIcon, BuildingIcon } from "./Icons";
import { getLanguageColor } from "@/lib/languageColors";

function isLightColor(hex: string): boolean {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.5;
}

interface UserProfileProps {
  building: BuildingData | null;
  onDelete?: (buildingId: string) => void;
  onClose?: () => void;
}

export default function UserProfile({ building, onDelete, onClose }: UserProfileProps) {
  const [userData, setUserData] = useState<UserData | null>(null);
  const [repos, setRepos] = useState<GitHubRepo[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const cacheRef = useRef(new Map<string, { user: UserData; repos: GitHubRepo[] }>());
  const inFlightRef = useRef(new Map<string, Promise<{ user: UserData; repos: GitHubRepo[] }>>());
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const username = building?.username ?? null;

  useEffect(() => {
    let cancelled = false;

    async function run() {
      if (!username) {
        setUserData(null);
        setRepos([]);
        setIsLoading(false);
        return;
      }

      const cached = cacheRef.current.get(username);
      if (cached) {
        setUserData(cached.user);
        setRepos(cached.repos);
        setIsLoading(false);
        return;
      }

      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }

      setIsLoading(true);

      debounceTimerRef.current = setTimeout(async () => {
        try {
          let p = inFlightRef.current.get(username);
          if (!p) {
            p = (async () => {
              const [uRes, rRes] = await Promise.all([
                fetch(`/api/github/user/${username}`),
                fetch(`/api/github/repos/${username}`),
              ]);

              if (!uRes.ok) throw new Error("user fetch failed");
              const u = await uRes.json();
              const mapped: UserData = {
                id: u.id,
                login: u.login,
                avatar_url: u.avatar_url,
                name: u.name ?? undefined,
                bio: u.bio ?? undefined,
                public_repos: u.public_repos ?? 0,
                followers: u.followers ?? 0,
                following: u.following ?? 0,
                contributions: u.contributions ?? 0,
                stars: u.total_stars ?? 0,
              };

              let repoList: GitHubRepo[] = [];
              if (rRes.ok) {
                repoList = (await rRes.json()) as GitHubRepo[];
              }

              return { user: mapped, repos: repoList };
            })();
            inFlightRef.current.set(username, p);
          }

          const result = await p;
          cacheRef.current.set(username, result);
          inFlightRef.current.delete(username);

          if (!cancelled) {
            setUserData(result.user);
            setRepos(result.repos);
          }
        } catch {
          inFlightRef.current.delete(username);
          if (!cancelled) {
            setUserData(null);
            setRepos([]);
          }
        } finally {
          if (!cancelled) setIsLoading(false);
        }
      }, 150);
    }

    run();
    return () => {
      cancelled = true;
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
    };
  }, [username]);

  if (!building) {
    return (
      <div 
        className="fixed top-4 right-4 w-80 bg-gray-900/90 backdrop-blur rounded-xl border border-gray-700 shadow-xl z-50 pointer-events-auto"
      >
        <div className="p-4 text-center text-gray-400">
          <div className="text-4xl mb-2">🏙️</div>
          <div className="text-sm">悬停建筑查看用户资料</div>
        </div>
      </div>
    );
  }

  // 建筑存在但数据加载中时，显示加载状态而不是消失
  if (!userData) {
    return (
      <div 
        className="fixed top-4 right-4 w-80 bg-gray-900/90 backdrop-blur rounded-xl border border-gray-700 shadow-xl z-50 pointer-events-auto"
      >
        <div className="p-4 text-center text-gray-400">
          <div className="text-4xl mb-2 animate-pulse">🏗️</div>
          <div className="text-sm">加载中...</div>
        </div>
      </div>
    );
  }
  
  return (
    <div className="fixed right-4 top-24 z-40 w-80 bg-gray-900/95 backdrop-blur-md rounded-2xl border border-gray-700/50 shadow-2xl overflow-hidden">
      {/* 关闭按钮 */}
      {onClose && (
        <button
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center text-gray-400 hover:text-white hover:bg-gray-700/50 rounded-full transition-all duration-200 z-10 cursor-pointer"
        >
          <XIcon className="w-4 h-4" />
        </button>
      )}
      
      {/* 头部渐变背景 */}
      <div className="relative bg-gradient-to-br from-[#00ff88]/10 to-[#3b82f6]/10 border-b border-gray-700/50">
        <div className="absolute inset-0 bg-gradient-to-t from-gray-900/50 to-transparent" />
        <div className="relative p-6">
          <div className="flex items-start gap-4">
            {/* 头像 */}
            <div className="relative">
              <img 
                src={userData.avatar_url} 
                alt={userData.login}
                className="w-16 h-16 rounded-full border-2 border-gray-700 shadow-lg"
              />
              <div className="absolute -bottom-1 -right-1 w-6 h-6 bg-[#00ff88] rounded-full flex items-center justify-center">
                <BuildingIcon className="w-3 h-3 text-gray-900" />
              </div>
            </div>
            
            {/* 用户信息 */}
            <div className="flex-1 min-w-0">
              <h3 className="text-xl font-bold text-white truncate mb-1">
                {building?.repositoryName || userData.name || userData.login}
              </h3>
              <p className="text-sm text-gray-400 truncate mb-2">
                {building?.repositoryFullName || `@${userData.login}`}
              </p>
              
              {/* 语言标签 */}
              {building?.language && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gray-800/80 border border-gray-600/50">
                  <div 
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: getLanguageColor(building.language) }}
                  />
                  <span className="text-xs text-gray-300 font-medium">{building.language}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      
      {/* 内容 */}
      <div className="p-4 space-y-4">
        {/* 仓库描述 */}
        {building?.description && (
          <p className="text-gray-300 text-sm line-clamp-2">{building.description}</p>
        )}
        
        {/* 仓库统计 */}
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-gradient-to-br from-[#ffdd44]/10 to-[#f97316]/10 border border-[#ffdd44]/20 rounded-xl p-3 text-center">
            <div className="flex items-center justify-center mb-1">
              <StarIcon className="w-4 h-4 text-[#ffdd44]" />
            </div>
            <div className="text-lg font-bold text-white">{building?.stars || userData.stars}</div>
            <div className="text-xs text-gray-400">Stars</div>
          </div>
          <div className="bg-gradient-to-br from-[#3b82f6]/10 to-[#60a5fa]/10 border border-[#3b82f6]/20 rounded-xl p-3 text-center">
            <div className="flex items-center justify-center mb-1">
              <BoxIcon className="w-4 h-4 text-[#3b82f6]" />
            </div>
            <div className="text-lg font-bold text-white">{userData.public_repos}</div>
            <div className="text-xs text-gray-400">仓库</div>
          </div>
          <div className="bg-gradient-to-br from-[#a855f7]/10 to-[#c084fc]/10 border border-[#a855f7]/20 rounded-xl p-3 text-center">
            <div className="flex items-center justify-center mb-1">
              <UsersIcon className="w-4 h-4 text-[#a855f7]" />
            </div>
            <div className="text-lg font-bold text-white">{userData.followers}</div>
            <div className="text-xs text-gray-400">关注者</div>
          </div>
        </div>
        
        {/* 语言标签 */}
        {building?.language && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-400">语言:</span>
            <span 
              className="text-xs px-2 py-1 rounded-full"
              style={{ 
                backgroundColor: getLanguageColor(building.language),
                color: isLightColor(getLanguageColor(building.language)) ? '#000' : '#fff'
              }}
            >
              {building.language}
            </span>
          </div>
        )}
        
        {/* 建筑信息 */}
        <div className="bg-gray-800/50 border border-gray-700/50 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <BuildingIcon className="w-4 h-4 text-[#00ff88]" />
            <span className="text-sm font-semibold text-gray-300">建筑属性</span>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="flex justify-between items-center">
              <span className="text-gray-400">高度</span>
              <span className="text-white font-medium">{building.height} 层</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-400">宽度</span>
              <span className="text-white font-medium">{building.width} 单位</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-400">深度</span>
              <span className="text-white font-medium">{building.depth} 单位</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-400">窗户</span>
              <span className="text-[#ffdd44] font-medium">亮灯</span>
            </div>
          </div>
        </div>
        
        {/* GitHub 链接 */}
        <div className="flex gap-3">
          <a
            href={building?.repositoryFullName 
              ? `https://github.com/${building.repositoryFullName}`
              : `https://github.com/${userData.login}`
            }
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 bg-gradient-to-r from-[#00ff88] to-[#3b82f6] hover:from-[#34d399] hover:to-[#60a5fa] text-gray-900 text-center py-3 px-4 rounded-xl transition-all duration-200 text-sm font-bold flex items-center justify-center gap-2 transform hover:scale-105 active:scale-95 shadow-lg hover:shadow-[#00ff88]/25 cursor-pointer"
          >
            <ArrowRightIcon className="w-4 h-4" />
            <span>{building?.repositoryName ? '查看仓库' : 'GitHub 主页'}</span>
          </a>
          {onDelete && (
            <button
              onClick={() => onDelete(building.id)}
              className="bg-red-500/10 hover:bg-red-500/20 text-red-400 px-4 py-3 rounded-xl transition-all duration-200 text-sm border border-red-500/20 hover:border-red-500/40 flex items-center justify-center cursor-pointer"
              title="移除建筑"
            >
              <XIcon className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
