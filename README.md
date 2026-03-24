<h1 align="center">🏙️ Repo City</h1>

<p align="center">
  <strong>将 GitHub 开发者渲染成 3D 像素城市</strong>
</p>

<p align="center">
  <img src="public/og-image.png" alt="Repo City" width="800" />
</p>

---

## 项目简介

Repo City 将 GitHub 用户资料转换为独特的 3D 像素建筑。贡献越多，建筑越高。在交互式 3D 城市中飞行探索，发现世界各地的开发者。

## 功能特性

- **3D 像素建筑** — 每个用户成为一座建筑，高度基于贡献，宽度基于仓库，窗户亮度基于 stars
- **飞行控制** — WASD 移动 + 鼠标旋转，自由探索城市
- **真实数据** — 从 GitHub API 获取真实用户数据（头像、简介、仓库等）
- **动态添加** — 搜索任意 GitHub 用户，建筑从地面升起
- **悬停交互** — 悬停建筑查看用户资料和仓库列表
- **删除功能** — 可移除不需要的建筑

## 建筑映射规则

| 指标 | 影响 | 示例 |
|------|------|------|
| Contributions | 建筑高度 | 1000 贡献 → 更高的建筑 |
| Public repos | 建筑宽度 | 更多仓库 → 更宽的底座 |
| Stars | 窗户亮度 | 更多 stars → 更多亮灯窗户 |

## 技术栈

- **框架:** Next.js 14 (App Router)
- **3D 引擎:** Three.js + @react-three/fiber + drei
- **样式:** Tailwind CSS
- **API:** GitHub REST API (通过 Next.js Route Handler 代理)

## 快速开始

```bash
# 克隆项目
git clone https://github.com/your-repo/repo-city.git
cd repo-city

# 安装依赖
pnpm install

# 配置环境变量 (可选，避免 GitHub API 限流)
# 创建 .env.local 文件，添加：
# GITHUB_TOKEN=your_github_token

# 启动开发服务器
pnpm dev
```

打开 [http://localhost:3000](http://localhost:3000) 查看城市。

## 环境变量

创建 `.env.local` 文件（可选）：

```env
GITHUB_TOKEN=your_github_personal_access_token
```

GitHub Token 可以在 `Settings -> Developer settings -> Personal access tokens` 创建。不配置也能运行，但可能遇到 API 限流。

## 项目结构

```
repo-city/
├── src/
│   ├── app/
│   │   ├── page.tsx           # 主页面
│   │   ├── layout.tsx         # 根布局
│   │   └── api/github/        # GitHub API 代理路由
│   ├── components/
│   │   ├── city/              # 3D 城市组件
│   │   │   ├── Building.tsx   # 建筑组件
│   │   │   ├── Buildings.tsx  # 建筑集合
│   │   │   ├── CityScene.tsx  # 城市场景
│   │   │   ├── Ground.tsx     # 地面
│   │   │   └── CameraController.tsx # 相机控制
│   │   └── ui/                # UI 组件
│   │       ├── SearchBar.tsx  # 搜索栏
│   │       ├── UserProfile.tsx # 用户资料侧边栏
│   │       ├── InfoPanel.tsx  # 信息面板
│   │       └── StatsBar.tsx   # 统计栏
│   ├── lib/
│   │   └── data.ts            # 数据获取和映射逻辑
│   └── types/
│       ├── index.ts           # 类型定义
│       └── github.ts          # GitHub API 类型
└── public/                    # 静态资源
```

## 控制说明

| 操作 | 按键 |
|------|------|
| 移动 | W A S D |
| 上升 | Space |
| 下降 | Shift |
| 旋转视角 | 鼠标拖拽 |
| 缩放 | 滚轮 |

## 初始用户

城市启动时加载 10 位知名开发者：
- `torvalds` (Linux 创始人)
- `gaearon` (React 核心开发者)
- `sindresorhus` (开源大神)
- `tj` (Express 作者)
- `defunkt`, `mojombo`, `pjhyett` (GitHub 联合创始人)
- `wycats`, `dhh` (Rails)
- `ry` (Node.js 创始人)

## License

MIT
