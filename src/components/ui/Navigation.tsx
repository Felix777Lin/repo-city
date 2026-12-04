"use client";

import { useRouter, usePathname } from "next/navigation";
import { BuildingIcon, ChartIcon } from "./Icons";

export default function Navigation() {
  const router = useRouter();
  const pathname = usePathname();

  const isHomePage = pathname === "/";
  const isCityPage = pathname === "/city";

  return (
    <div className="fixed top-4 left-1/2 transform -translate-x-1/2 z-50">
      <div className="bg-gray-900/95 backdrop-blur-md rounded-full border border-gray-700/50 shadow-2xl p-1 flex items-center gap-1">
        <button
          onClick={() => router.push("/")}
          className={`px-6 py-2 rounded-full text-sm font-medium transition-all duration-200 cursor-pointer flex items-center gap-2 whitespace-nowrap ${
            isHomePage
              ? "bg-gradient-to-r from-[#00ff88] to-[#3b82f6] text-gray-900"
              : "text-gray-400 hover:text-white hover:bg-gray-800/50"
          }`}
        >
          <BuildingIcon className="w-4 h-4" />
          <span>欢迎</span>
        </button>
        <button
          onClick={() => router.push("/city")}
          className={`px-6 py-2 rounded-full text-sm font-medium transition-all duration-200 cursor-pointer flex items-center gap-2 whitespace-nowrap ${
            isCityPage
              ? "bg-gradient-to-r from-[#00ff88] to-[#3b82f6] text-gray-900"
              : "text-gray-400 hover:text-white hover:bg-gray-800/50"
          }`}
        >
          <ChartIcon className="w-4 h-4" />
          <span>城市场景</span>
        </button>
      </div>
    </div>
  );
}
