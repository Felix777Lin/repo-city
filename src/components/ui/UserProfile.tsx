"use client";

import { BuildingData } from "@/types";
import { CityProfile } from "@/lib/contracts/city";
import { XIcon, StarIcon, UsersIcon, BoxIcon, CodeIcon, ArrowRightIcon, BuildingIcon } from "./Icons";
import { getLanguageColor } from "@/lib/languageColors";

interface UserProfileProps {
  building: BuildingData;
  profile: CityProfile | null;
  onClose?: () => void;
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("zh-CN").format(value);
}

export default function UserProfile({ building, profile, onClose }: UserProfileProps) {
  const languageColor = building.languageColor || getLanguageColor(building.language);

  return (
    <div className="fixed right-4 top-24 z-40 w-80 bg-gray-900/95 backdrop-blur-md rounded-2xl border border-gray-700/50 shadow-2xl overflow-hidden">
      {onClose && (
        <button
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center text-gray-400 hover:text-white hover:bg-gray-700/50 rounded-full transition-all duration-200 z-10 cursor-pointer"
        >
          <XIcon className="w-4 h-4" />
        </button>
      )}

      <div className="relative bg-gradient-to-br from-[#00ff88]/10 to-[#3b82f6]/10 border-b border-gray-700/50">
        <div className="absolute inset-0 bg-gradient-to-t from-gray-900/50 to-transparent" />
        <div className="relative p-6">
          <div className="flex items-start gap-4">
            <div className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={profile?.avatarUrl ?? building.avatarUrl ?? ""}
                alt={profile?.login ?? building.username}
                className="w-16 h-16 rounded-full border-2 border-gray-700 shadow-lg bg-gray-800"
              />
              <div className="absolute -bottom-1 -right-1 w-6 h-6 bg-[#00ff88] rounded-full flex items-center justify-center">
                <BuildingIcon className="w-3 h-3 text-gray-900" />
              </div>
            </div>

            <div className="flex-1 min-w-0 pr-6">
              <h3 className="text-lg font-bold text-white truncate mb-1">
                {building.repositoryName || profile?.name || building.username}
              </h3>
              <p className="text-sm text-gray-400 truncate mb-2">{building.repositoryFullName}</p>

              {building.language && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gray-800/80 border border-gray-600/50">
                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: languageColor }} />
                  <span className="text-xs text-gray-300 font-medium">{building.language}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="p-4 space-y-4">
        <div className="flex flex-wrap gap-2">
          {building.archived && (
            <span className="text-xs px-2 py-1 rounded-full bg-gray-700/50 text-gray-300 border border-gray-600/50">
              archived · 已归档
            </span>
          )}
          {building.commitsCapped && (
            <span className="text-xs px-2 py-1 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/30">
              commit 已封顶 20 万
            </span>
          )}
          {building.unknown && (
            <span className="text-xs px-2 py-1 rounded-full bg-red-500/10 text-red-400 border border-red-500/30">
              数据缺失
            </span>
          )}
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="bg-gradient-to-br from-[#00ff88]/10 to-[#34d399]/10 border border-[#00ff88]/20 rounded-xl p-3 text-center">
            <div className="flex items-center justify-center mb-1">
              <BuildingIcon className="w-4 h-4 text-[#00ff88]" />
            </div>
            <div className="text-lg font-bold text-white">
              {building.unknown ? "—" : formatNumber(building.commits ?? 0)}
            </div>
            <div className="text-xs text-gray-400">Commits</div>
          </div>
          <div className="bg-gradient-to-br from-[#ffdd44]/10 to-[#f97316]/10 border border-[#ffdd44]/20 rounded-xl p-3 text-center">
            <div className="flex items-center justify-center mb-1">
              <StarIcon className="w-4 h-4 text-[#ffdd44]" />
            </div>
            <div className="text-lg font-bold text-white">{formatNumber(building.stars ?? 0)}</div>
            <div className="text-xs text-gray-400">Stars</div>
          </div>
          <div className="bg-gradient-to-br from-[#3b82f6]/10 to-[#60a5fa]/10 border border-[#3b82f6]/20 rounded-xl p-3 text-center">
            <div className="flex items-center justify-center mb-1">
              <BoxIcon className="w-4 h-4 text-[#3b82f6]" />
            </div>
            <div className="text-lg font-bold text-white">{profile?.publicRepos ?? 0}</div>
            <div className="text-xs text-gray-400">公开仓库</div>
          </div>
        </div>

        <div className="bg-gray-800/50 border border-gray-700/50 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <CodeIcon className="w-4 h-4 text-[#00ff88]" />
            <span className="text-sm font-semibold text-gray-300">建筑属性</span>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="flex justify-between items-center">
              <span className="text-gray-400">高度</span>
              <span className="text-white font-medium">{building.height} 层</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-400">底座</span>
              <span className="text-white font-medium">
                {building.width}×{building.depth}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-400">默认分支</span>
              <span className="text-white font-medium truncate">
                {building.unknown ? "未知" : "已统计"}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-400">窗户亮度</span>
              <span className="text-[#ffdd44] font-medium">stars 驱动</span>
            </div>
          </div>
        </div>

        {profile && (
          <div className="flex items-center justify-between text-xs text-gray-400 px-1">
            <span className="flex items-center gap-1">
              <UsersIcon className="w-3 h-3" /> {formatNumber(profile.followers)} 关注者
            </span>
            <span>{profile.bio ? profile.bio.slice(0, 40) : `@${profile.login}`}</span>
          </div>
        )}

        <div className="flex gap-3">
          <a
            href={`https://github.com/${building.repositoryFullName ?? building.username}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 bg-gradient-to-r from-[#00ff88] to-[#3b82f6] hover:from-[#34d399] hover:to-[#60a5fa] text-gray-900 text-center py-3 px-4 rounded-xl transition-all duration-200 text-sm font-bold flex items-center justify-center gap-2 transform hover:scale-105 active:scale-95 shadow-lg hover:shadow-[#00ff88]/25 cursor-pointer"
          >
            <ArrowRightIcon className="w-4 h-4" />
            <span>查看仓库</span>
          </a>
        </div>
      </div>
    </div>
  );
}
