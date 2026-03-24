# Git City 开发文档

## 一、项目概述

### 1.1 项目目标
将 GitHub 仓库/用户资料渲染成 3D 像素艺术城市，用户可在城市中自由飞行探索。

### 1.2 核心功能
| 功能模块 | 描述 | 优先级 |
|----------|------|--------|
| 3D 城市渲染 | 将 GitHub 数据映射为 3D 建筑 | P0 |
| 飞行控制 | 相机自由飞行、缩放、旋转 | P0 |
| GitHub 数据获取 | 通过 API 获取用户/仓库数据 | P0 |
| 用户资料页 | 展示用户统计信息 | P1 |
| 建筑自定义 | 装饰、颜色、特效 | P2 (可选) |

---

## 二、技术架构

### 2.1 技术栈选型
```
前端框架:    Next.js 16 (App Router)
3D 引擎:     Three.js + @react-three/fiber + drei
样式方案:    Tailwind CSS v4
状态管理:    React Context / Zustand (待定)
数据存储:    Supabase (PostgreSQL)
认证系统:    Supabase Auth (GitHub OAuth)
部署平台:    Vercel
```

### 2.2 目录结构设计
```
repo-city/
├── app/                    # Next.js App Router
│   ├── layout.tsx          # 根布局
│   ├── page.tsx            # 首页 (城市视图)
│   ├── profile/[username]/ # 用户资料页
│   └── api/                # API 路由
├── components/
│   ├── city/               # 3D 城市组件
│   │   ├── City.tsx        # 城市主场景
│   │   ├── Building.tsx    # 建筑组件
│   │   ├── Ground.tsx      # 地面
│   │   └── Camera.tsx      # 相机控制
│   ├── ui/                 # UI 组件
│   └── shared/             # 公共组件
├── lib/
│   ├── github.ts           # GitHub API 封装
│   ├── supabase.ts         # Supabase 客户端
│   └── utils.ts            # 工具函数
├── hooks/                  # 自定义 Hooks
├── types/                  # TypeScript 类型定义
├── public/                 # 静态资源
└── styles/                 # 全局样式
```

---

## 三、数据模型设计

### 3.1 建筑映射规则
```typescript
interface BuildingData {
  username: string;
  height: number;      // contributions / 100 (楼层高度)
  width: number;       // repos 数量决定底座大小
  windows: boolean[];  // stars 决定亮灯数量
  glowPattern: string; // 活跃度决定发光模式
}
```

### 3.2 数据库表设计 (Supabase)
```sql
-- 用户表
CREATE TABLE users (
  id UUID PRIMARY KEY,
  github_id INT UNIQUE,
  username TEXT UNIQUE,
  avatar_url TEXT,
  contributions INT DEFAULT 0,
  public_repos INT DEFAULT 0,
  stars INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW()
);

-- 建筑自定义表
CREATE TABLE building_customizations (
  user_id UUID REFERENCES users(id),
  color TEXT DEFAULT '#4a90d9',
  roof_type TEXT DEFAULT 'flat',
  decorations JSONB DEFAULT '[]'
);
```

---

## 四、核心模块开发计划

### Phase 1: 基础框架 (Week 1-2)
- [x] 初始化 Next.js 项目
- [x] 配置 Tailwind CSS + 像素字体
- [x] 搭建 Supabase 项目 + 数据库表 (暂不需要，改用 GitHub API)
- [x] 实现 GitHub OAuth 登录 (暂不需要，使用公开 API)

### Phase 2: 3D 城市核心 (Week 3-4)
- [x] 搭建 Three.js 场景 (Canvas, Camera, Lights)
- [x] 实现地面 + 天空盒
- [x] 开发 Building 组件 (实例化渲染)
- [x] 实现飞行相机控制
- [x] LOD 系统优化 (通过减少窗户数量实现)

### Phase 3: 数据集成 (Week 5-6)
- [x] GitHub API 集成 (用户数据获取)
- [x] 数据映射逻辑 (贡献 → 建筑属性)
- [x] 缓存策略 (避免 API 限流)
- [x] 错误处理 + 加载状态

### Phase 4: UI 完善 (Week 7-8)
- [x] 用户资料页 (侧边栏展示)
- [x] 侧边栏信息面板
- [x] 搜索功能
- [ ] 移动端适配 (暂不需要)

### Phase 5: 优化完善
- [x] 性能优化 (并行请求、渲染优化)
- [x] 建筑自定义 (可选) - 已实现建造动画和删除功能

---

## 五、API 设计

### 5.1 GitHub 数据获取
```typescript
// lib/github.ts
export async function fetchGitHubUser(username: string) {
  const res = await fetch(`https://api.github.com/users/${username}`, {
    headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` }
  });
  return res.json();
}

export async function fetchUserRepos(username: string) {
  const res = await fetch(`https://api.github.com/users/${username}/repos`);
  return res.json();
}
```

### 5.2 内部 API 路由
```
GET  /api/user/[username]     - 获取用户建筑数据
POST /api/building/customize  - 保存建筑自定义
GET  /api/city/users          - 获取城市中所有用户列表
```

---

## 六、性能优化策略

1. **实例化渲染**: 使用 `InstancedMesh` 渲染大量建筑
2. **LOD 系统**: 远处建筑使用简化几何体
3. **视锥剔除**: 只渲染可见区域
4. **数据缓存**: Supabase 缓存 GitHub 数据，减少 API 调用
5. **按需加载**: 动态加载 3D 组件

---

## 七、待确认事项

> 请确认以下问题后开始开发：

### 必填项
1. **项目名称**: repo-city ✅
2. **数据来源**: 先用模拟数据，后续接入真实 GitHub API (预留接口) ✅
3. **认证需求**: 暂不需要用户登录 ✅

### 已确认
- ✅ 无需成就系统
- ✅ 无需部署
- ✅ 仅支持 PC 端
- ✅ 无需建筑自定义

### 开发优先级
1. 3D 城市渲染 (核心)
2. 飞行控制
3. 数据接口预留
4. UI 完善

---

## 八、下一步

确认以上事项后，我将：
1. 初始化项目脚手架
2. 配置开发环境
3. 开始 Phase 1 开发
