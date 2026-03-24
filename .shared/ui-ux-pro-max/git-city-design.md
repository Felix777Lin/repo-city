# Git City - UI/UX Design System

## 项目概述
3D 像素艺术风格 GitHub 数据可视化城市

## 设计风格

### 视觉风格
- **风格**: 科技未来感 + 像素艺术
- **主题**: 深色模式为主，支持浅色切换
- **氛围**: 赛博朋克夜景城市

### 核心色彩
```css
/* 主色调 */
--bg-dark: #0a0a1a;        /* 夜空背景 */
--bg-light: #f5f5f5;       /* 浅色背景 */
--accent-blue: #3b82f6;    /* 交互高亮 */
--accent-green: #00ff88;   /* 选中状态 */
--accent-gold: #ffdd44;    /* Stars/重要 */
--text-primary: #ffffff;   /* 主文字 */
--text-secondary: #94a3b8; /* 次要文字 */

/* 语言颜色 (建筑用) */
--lang-js: #f7df1e;
--lang-ts: #3178c6;
--lang-python: #3776ab;
--lang-java: #b07219;
--lang-go: #00add8;
--lang-rust: #dea584;
```

### 字体
- **主字体**: Inter, system-ui
- **代码/数据**: JetBrains Mono, monospace
- **像素风格**: Press Start 2P (装饰性)

## 组件规范

### 悬浮提示 (BuildingTooltip)
- 背景: `bg-gray-900/95 backdrop-blur`
- 边框: `border border-gray-700`
- 圆角: `rounded-lg`
- 阴影: `shadow-xl`
- 内边距: `p-3`
- 最大宽度: `max-w-64`

### 信息面板 (UserProfile)
- 位置: 右侧固定
- 宽度: `w-80`
- 背景: `bg-gray-800`
- 头部: 渐变边框底部
- 统计: 3 列网格布局

### 控制按钮
- 尺寸: `px-3 py-2`
- 圆角: `rounded-lg`
- 背景: `bg-gray-900/90 backdrop-blur`
- 边框: `border border-gray-700`
- 悬停: `hover:bg-gray-800`
- 过渡: `transition-colors duration-200`

## 动画效果

### 建筑动画
- **建造动画**: 从地下升起，duration 1.5s, ease-out
- **呼吸灯**: 窗户亮度周期性变化, 2s 周期
- **选中脉冲**: 绿色光环扩散, 3s 周期

### 交互动画
- **悬停**: 建筑轻微发光 + 颜色变化, 200ms
- **点击**: 快速缩放反馈, 100ms
- **过渡**: 所有状态变化使用 `transition-all duration-200`

## 布局原则

### 3D 场景
- 相机初始位置: `[50, 40, 50]`
- FOV: 60
- 控制: OrbitControls + 自定义聚焦

### UI 层级
```
Z-Index 层级:
- 基础场景: 0
- 地面: 10
- 建筑: 20
- 悬浮提示: 100
- 控制面板: 50
- 模态框: 200
```

### 响应式断点
- 默认: 桌面优先
- 面板自适应: 小屏幕时折叠或隐藏

## 图标规范
- **来源**: Lucide React
- **尺寸**: `w-5 h-5` (标准), `w-4 h-4` (小)
- **颜色**: 继承父元素或 `currentColor`

## 无障碍
- 所有交互元素有 `cursor-pointer`
- 选中状态有视觉 + 色彩指示
- 键盘导航支持

## 技术栈
- Next.js 16 + App Router
- React Three Fiber (3D)
- Tailwind CSS v4
- Lucide Icons
