"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { BuildingIcon, ChartIcon, StarIcon, ArrowRightIcon, CodeIcon, BoxIcon, UsersIcon, LoaderIcon, GitHubIcon } from "./Icons";
import Navigation from "./Navigation";

export default function WelcomePage() {
  const [isEntering, setIsEntering] = useState(false);
  const [mounted, setMounted] = useState(false);
  const router = useRouter();

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleEnterCity = () => {
    setIsEntering(true);
    setTimeout(() => {
      router.push("/city");
    }, 800);
  };

  return (
    <div className="min-h-screen bg-[#0a0a1a] overflow-hidden relative font-inter">
      {/* 导航栏 */}
      <Navigation />
      
      {/* 赛博朋克网格背景 */}
      <div 
        className="absolute inset-0 opacity-20"
        style={{
          backgroundImage: `
            linear-gradient(rgba(0, 255, 136, 0.1) 1px, transparent 1px),
            linear-gradient(90deg, rgba(0, 255, 136, 0.1) 1px, transparent 1px)
          `,
          backgroundSize: '50px 50px',
          animation: 'gridMove 20s linear infinite'
        }}
      />

      {/* 动态光效 */}
      <div className="absolute inset-0">
        <div 
          className="absolute top-0 left-1/4 w-96 h-96 bg-[#00ff88]/10 rounded-full blur-3xl"
          style={{ animation: 'pulse 4s ease-in-out infinite' }}
        />
        <div 
          className="absolute bottom-0 right-1/4 w-96 h-96 bg-[#3b82f6]/10 rounded-full blur-3xl"
          style={{ animation: 'pulse 4s ease-in-out infinite', animationDelay: '2s' }}
        />
        <div 
          className="absolute top-1/2 left-1/2 w-96 h-96 bg-[#ffdd44]/5 rounded-full blur-3xl"
          style={{ animation: 'pulse 4s ease-in-out infinite', animationDelay: '1s' }}
        />
      </div>

      {/* 主要内容 */}
      <div className="relative z-10 min-h-screen flex flex-col items-center justify-start px-4 pt-20 pb-24">
        {/* Hero 区域 */}
        <div className={`text-center mb-12 transition-all duration-1000 ${mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
          {/* Logo - 像素风格建筑群 */}
          <div className="mb-8 relative">
            <div className="w-40 h-40 mx-auto relative">
              {/* 主建筑 */}
              <div className="absolute inset-0 flex items-end justify-center gap-1">
                <div 
                  className="w-6 h-16 bg-gradient-to-t from-[#3b82f6] to-[#60a5fa] rounded-t-sm"
                  style={{ animation: 'buildUp 1.5s ease-out infinite', animationDelay: '0s' }}
                />
                <div 
                  className="w-10 h-24 bg-gradient-to-t from-[#00ff88] to-[#34d399] rounded-t-sm"
                  style={{ animation: 'buildUp 1.5s ease-out infinite', animationDelay: '0.2s' }}
                />
                <div 
                  className="w-8 h-20 bg-gradient-to-t from-[#ffdd44] to-[#fbbf24] rounded-t-sm"
                  style={{ animation: 'buildUp 1.5s ease-out infinite', animationDelay: '0.4s' }}
                />
                <div 
                  className="w-12 h-28 bg-gradient-to-t from-[#a855f7] to-[#c084fc] rounded-t-sm"
                  style={{ animation: 'buildUp 1.5s ease-out infinite', animationDelay: '0.6s' }}
                />
              </div>
              
              {/* 发光效果 */}
              <div 
                className="absolute inset-0 bg-[#00ff88]/20 rounded-full blur-2xl"
                style={{ animation: 'glow 2s ease-in-out infinite' }}
              />
            </div>
          </div>

          {/* 标题 */}
          <h1 className="text-7xl md:text-8xl font-bold mb-6 tracking-tight">
            <span className="bg-gradient-to-r from-[#00ff88] via-[#3b82f6] to-[#a855f7] bg-clip-text text-transparent">
              Git City
            </span>
          </h1>
          
          {/* 副标题 - 使用像素字体 */}
          <p className="text-xl md:text-2xl text-[#94a3b8] mb-8 font-light tracking-wide">
            将你的 GitHub 仓库构建成 3D 像素城市
          </p>
          
          {/* 描述 */}
          <p className="text-[#64748b] max-w-2xl mx-auto text-lg leading-relaxed font-mono mb-8">
            可视化你的代码世界，每一个仓库都是城市中的一座建筑
            <br />
            探索、分析、分享你的编程之旅
          </p>

          {/* CTA 按钮 - 移到标题下方 */}
          <div className={`transition-all duration-1000 delay-300 ${mounted ? 'opacity-100 scale-100' : 'opacity-0 scale-95'}`}>
            <button
              onClick={handleEnterCity}
              disabled={isEntering}
              className="group relative px-12 py-4 bg-gradient-to-r from-[#00ff88] to-[#3b82f6] hover:from-[#34d399] hover:to-[#60a5fa] text-gray-900 font-bold text-lg rounded-2xl transition-all duration-300 transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none cursor-pointer"
            >
              <span className="relative z-10 flex items-center gap-3">
                {isEntering ? (
                  <>
                    <LoaderIcon className="w-5 h-5" />
                    <span>正在进入城市...</span>
                  </>
                ) : (
                  <>
                    <span>进入 3D 城市场景</span>
                    <ArrowRightIcon className="w-5 h-5 transition-transform duration-300 group-hover:translate-x-1" />
                  </>
                )}
              </span>
            </button>
            
            {/* 额外提示 */}
            <p className="text-sm text-gray-500 mt-3">
              💡 也可以点击顶部导航栏的"城市场景"按钮
            </p>
          </div>
        </div>

        {/* 特性卡片 */}
        <div className={`grid grid-cols-1 md:grid-cols-3 gap-6 mb-16 max-w-5xl w-full transition-all duration-1000 delay-500 ${mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
          {/* 3D 可视化 */}
          <div className="group cursor-pointer">
            <div className="bg-gray-900/80 backdrop-blur-md border border-gray-700/50 rounded-2xl p-6 hover:border-[#00ff88]/50 transition-all duration-300 hover:shadow-lg hover:shadow-[#00ff88]/10">
              <div className="flex items-center gap-4 mb-4">
                <div className="w-12 h-12 bg-gradient-to-br from-[#00ff88]/20 to-[#3b82f6]/20 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                  <BuildingIcon className="w-6 h-6 text-[#00ff88]" />
                </div>
                <h3 className="text-white font-semibold text-lg">3D 可视化</h3>
              </div>
              <p className="text-[#94a3b8] text-sm leading-relaxed">
                立体的建筑展示你的代码仓库，高度代表贡献度，颜色代表编程语言
              </p>
            </div>
          </div>
          
          {/* 数据分析 */}
          <div className="group cursor-pointer">
            <div className="bg-gray-900/80 backdrop-blur-md border border-gray-700/50 rounded-2xl p-6 hover:border-[#3b82f6]/50 transition-all duration-300 hover:shadow-lg hover:shadow-[#3b82f6]/10">
              <div className="flex items-center gap-4 mb-4">
                <div className="w-12 h-12 bg-gradient-to-br from-[#3b82f6]/20 to-[#a855f7]/20 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                  <ChartIcon className="w-6 h-6 text-[#3b82f6]" />
                </div>
                <h3 className="text-white font-semibold text-lg">数据分析</h3>
              </div>
              <p className="text-[#94a3b8] text-sm leading-relaxed">
                深入分析你的编程语言分布、Stars 排名和项目统计
              </p>
            </div>
          </div>
          
          {/* 社交展示 */}
          <div className="group cursor-pointer">
            <div className="bg-gray-900/80 backdrop-blur-md border border-gray-700/50 rounded-2xl p-6 hover:border-[#ffdd44]/50 transition-all duration-300 hover:shadow-lg hover:shadow-[#ffdd44]/10">
              <div className="flex items-center gap-4 mb-4">
                <div className="w-12 h-12 bg-gradient-to-br from-[#ffdd44]/20 to-[#f97316]/20 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                  <StarIcon className="w-6 h-6 text-[#ffdd44]" />
                </div>
                <h3 className="text-white font-semibold text-lg">社交展示</h3>
              </div>
              <p className="text-[#94a3b8] text-sm leading-relaxed">
                分享你的代码城市给朋友和同事，展示你的编程成就
              </p>
            </div>
          </div>
        </div>

        {/* 底部信息 - 固定在底部 */}
        <div className={`absolute bottom-8 left-0 right-0 text-center transition-all duration-1000 delay-700 ${mounted ? 'opacity-100' : 'opacity-0'}`}>
          <div className="flex items-center justify-center gap-2 mb-3">
            <GitHubIcon className="w-5 h-5 text-[#94a3b8]" />
            <span className="text-[#64748b] text-sm">使用 GitHub API 构建</span>
          </div>
          <div className="flex items-center justify-center gap-6 text-xs text-[#475569]">
            <span className="flex items-center gap-1">
              <CodeIcon className="w-4 h-4" />
              React Three Fiber
            </span>
            <span className="flex items-center gap-1">
              <BoxIcon className="w-4 h-4" />
              Tailwind CSS
            </span>
            <span className="flex items-center gap-1">
              <UsersIcon className="w-4 h-4" />
              Next.js
            </span>
          </div>
        </div>
      </div>

      {/* 进入动画遮罩 */}
      {isEntering && (
        <div 
          className="fixed inset-0 z-50 bg-[#00ff88]"
          style={{ animation: 'fadeIn 0.8s ease-in-out' }}
        />
      )}

      {/* CSS 动画 */}
      <style jsx>{`
        @keyframes gridMove {
          0% { transform: translateY(0); }
          100% { transform: translateY(50px); }
        }
        
        @keyframes buildUp {
          0%, 100% { transform: scaleY(1); }
          50% { transform: scaleY(1.05); }
        }
        
        @keyframes glow {
          0%, 100% { opacity: 0.3; }
          50% { opacity: 0.6; }
        }
        
        @keyframes fadeIn {
          0% { opacity: 0; }
          100% { opacity: 1; }
        }
      `}</style>
    </div>
  );
}
