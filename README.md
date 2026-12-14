# GitRepoCity

把一组 GitHub 仓库渲染成一座可交互的 3D 城市：**一个仓库 = 一座小社区**，社区用地大小代表仓库体量，社区里的每栋楼对应仓库的一级文件夹（根目录散落文件合并为「根目录」一栋），楼高代表该文件夹里的文件数。颜色代表主语言，窗户亮度代表最近的活跃度。

纯前端静态项目，没有后端、没有定时任务、没有服务端 Token。运行时只做三件事：读 IndexedDB 缓存、按需请求 GitHub GraphQL（指标）、按需请求 GitHub REST（目录结构）。

在线地址：https://felix777lin.github.io/repo-city/

## 功能

- **批量录入**：支持 `owner/repo`、`https://github.com/owner/repo`、`owner/repo.git`，每行一个或用空格/逗号分隔
- **GitHub GraphQL 批量拉取**：一次请求用别名查多个仓库（默认 40 个/次），减少请求数
- **指标映射**：社区用地 = 仓库文件总量；楼数 = 一级文件夹数；楼高 = 文件夹内文件数；颜色 = 主语言；窗户亮度 = `pushedAt` 距今时间
- **目录结构**：每个仓库追加一次 REST `git/trees?recursive=1` 请求，一次拿到全部路径并按一级目录汇总，不需要逐层遍历
- **实例化渲染**：整个城市只用 1 个 `InstancedMesh` 承载楼体、1 个承载社区地台，几百个文件夹仍然只有个位数 draw call
- **视觉风格**：浅色扁平 —— 近白渐变背景、圆角悬浮底板、哑光楼体、柔和投影、细密楼层纹理
- **昼夜主题**：顶栏一键切换白天 / 夜晚，只改界面配色、光照与窗光，不重建场景、不加载额外资源，选择记在 `localStorage`
- **活跃度筛选**：按 `pushedAt` 只显示最近 30 / 90 / 365 天推送过的楼，隐藏数量显示在列表上方（筛选只影响 3D 城市，侧栏仍保留全部仓库便于恢复）
- **生长动画**：新增或变高的楼从当前高度长到目标高度，按加入顺序错落起步
- **交互**：轨道控制器（旋转/缩放/平移）、悬浮提示（文件夹名、文件数、仓库 commit）、点击楼房打开 GitHub 上对应的仓库或目录
- **URL 分享**：链接形如 `?repos=owner/repo,owner2/repo2`，打开即还原整座城市；列表变化会自动同步回地址栏
- **持久化**：Token 存 `localStorage`，仓库列表与指标存 `IndexedDB`（Dexie），刷新页面不丢
- **管理**：新增、删除单个仓库，刷新单个 / 全部仓库

## 本地运行

要求 Node.js 18 以上（推荐 20/22）。

```bash
npm install
npm run dev
```

打开终端里提示的地址（默认 http://localhost:5173）。

首次使用：

1. 在 [GitHub Settings → Tokens](https://github.com/settings/tokens) 创建一个 Token，只读公开仓库勾选 `public_repo` 即可
2. 把 Token 粘贴到左侧面板点「保存」；保存方式可选「仅本次会话」（默认，关掉标签页即失效）或「长期保存（localStorage）」
3. 在「添加仓库」里粘贴 `owner/repo`，点「添加并拉取」

> GitHub GraphQL 接口必须鉴权，没有 Token 时无法拉取数据，页面会给出提示。

## 构建与预览

```bash
npm run build     # 产物在 dist/
npm run preview   # 本地预览构建结果
```

`dist/` 是纯静态文件，没有任何服务端依赖。

## 部署

### GitHub Pages（自带工作流）

仓库已包含 `.github/workflows/deploy-pages.yml`：

1. 推送到 `master`（或 `main`）分支
2. 仓库 Settings → Pages → Source 选择 **GitHub Actions**
3. 等待 Actions 完成，访问 https://felix777lin.github.io/repo-city/

`vite.config.js` 里 `base: "./"` 使用相对路径，所以部署在任意子路径下都能正常加载资源。

### Vercel

- Framework Preset：`Vite`
- Build Command：`npm run build`
- Output Directory：`dist`

### Cloudflare Pages

- Build Command：`npm run build`
- Build Output Directory：`dist`
- 其余保持默认

## 配置位置

所有可调参数集中在 [`src/config.js`](src/config.js)，改完刷新页面即生效：

| 分组 | 作用 | 关键项 |
|---|---|---|
| `github` | 接口地址、批量大小、缓存有效期 | `endpoint`、`batchSize`、`cacheTtlMs` |
| `building` | 楼高与兜底底面 | `footprint`（取不到目录时的底面）、`heightMin/heightMax`、`fileCap`（文件数封顶）、`curveExponent`（高度曲线，越大层次越明显）、生长动画参数 |
| `glow` | 窗户亮度 | `halfLifeDays`（半衰期天数）、`min/max`（最暗/最亮比例） |
| `community` | 社区用地 | `gap`（社区之间的街道）、`sidePerFile`（用地边长 = sqrt(文件数) × 系数）、`minSide/maxSide`、`padding`、`minTower`、`maxTowerRatio`、`plateThickness` |
| `colors` | 配色 | `fallback`（无语言时的兜底调色板）、`windowLit`、`windowDim`、`desaturate`（降饱和）、`lighten`（提亮）、`fadeAmount`（旧仓库褪灰强度） |
| `scene` | 光照与底板 | `skyColor`、`groundColor`、`lightDir`、`ambientIntensity`、`lightIntensity`、`shadow`（软阴影）、`platform`（圆角底板尺寸/厚度/圆角/颜色）、`gridColor`、`gridOpacity` |
| `camera` | 相机与轨道控制 | `fov`、`elevation`（机位高度，越大越俯视）、`min/maxDistanceFactor`、`maxPolarAngle` |
| `themes` | 白天 / 夜晚两套场景配色 | `day`、`night` 各自的 `skyColor`、`groundColor`、`ambientIntensity`、`lightIntensity`、`platformColor`、`communityColor`、`gridColor`、`windowLit`、`windowDim`、`fadeAmount` |

主语言颜色直接使用 GitHub linguist 返回值（`primaryLanguage.color`），只有拿不到语言时才用 `colors.fallback` 按仓库 id 哈希取色。

## 数据与缓存

| 内容 | 位置 | 说明 |
|---|---|---|
| Token | `sessionStorage` 或 `localStorage`，键 `gitrepocity:token` | 由用户选择保存方式，只发给 `api.github.com` |
| 界面偏好 | `localStorage`，键 `gitrepocity:theme`、`gitrepocity:activity-filter` | 记录昼夜主题与活跃度筛选，只存偏好，不含仓库数据 |
| 仓库列表 + 指标 + 目录 | IndexedDB `gitrepocity` / 表 `repos` | 主键 `owner/repo`（小写），字段含 `commits`、`pushedAt`、`language`、`folders`（一级文件夹及文件数）、`rootFiles`、`fetchedAt`、`treeFetchedAt` |
| 缓存有效期 | `config.github.cacheTtlMs` | 默认 6 小时；启动时自动补拉过期数据，「刷新全部」始终强制拉取 |

想清空本地数据：点侧栏「清空本机数据」按钮（同时清 Token 与缓存），或在浏览器控制台执行 `indexedDB.deleteDatabase("gitrepocity")`。

## 隐私与安全

**已经做了的**

| 项 | 做法 |
|---|---|
| Token 只存本机 | 默认写入 `sessionStorage`（关标签页失效），可选 `localStorage`；切换/清除时同时清理两处 |
| Token 只发往 GitHub | 请求地址来自 `config.github.endpoint` 常量，`credentials: "omit"`（不带 Cookie）、`referrerPolicy: "no-referrer"`（不泄露页面地址） |
| 零第三方依赖请求 | 不引 CDN 字体、不引统计脚本、不引图标库，运行时只连 `api.github.com` |
| CSP | 构建产物注入 `Content-Security-Policy`：`script-src 'self'`、`connect-src 'self' https://api.github.com`、`object-src 'none'`、`base-uri 'none'` |
| XSS 面 | 所有动态内容（仓库名、语言、错误文案）一律用 `textContent` 写入，不用 `innerHTML`；语言颜色只接受 `#rrggbb`/`#rgb` |
| GraphQL 注入 | `owner` / `name` 先过白名单正则再拼进查询，且只允许 GitHub 合法字符 |
| 外部跳转 | 一律 `target="_blank"` + `rel="noopener noreferrer"`（点击楼房用 `window.open` 并带 `noopener`） |
| Referrer | 页面级 `<meta name="referrer" content="no-referrer">` |
| 数据可清除 | 「清空本机数据」一键删除 Token 与 IndexedDB 缓存 |

**边界与限制（静态站点无法解决的）**

- 纯前端网页无法防御浏览器扩展、被篡改的本地环境或物理访问者读取 `localStorage`；共享电脑上建议选「仅本次会话」并在用完点「清空本机数据」
- CSP 通过 `<meta>` 下发，无法设置 `frame-ancestors` / `X-Frame-Options`；如需防点击劫持，请在托管平台配置响应头
- 只读公开仓库时 Token 勾 `public_repo` 即可；不要用带 `repo`、`admin:org`、`delete_repo` 的高权限 Token 测试
- Token 一旦泄露请立刻在 GitHub 上撤销，页面不做二次加密存储

## 目录结构

```
.
├── index.html                 # 页面骨架（侧栏、提示框、画布容器）
├── vite.config.js             # base: "./"，产物 dist/
├── public/favicon.svg
└── src/
    ├── main.js                # 入口：装配 store / 场景 / 主题 / 筛选 / 侧栏
    ├── config.js              # 指标映射、配色、网格、场景参数、昼夜主题
    ├── theme.js               # 白天 / 夜晚主题的读取、切换与应用
    ├── style.css
    ├── data/
    │   ├── db.js              # Dexie 表定义与读写
    │   ├── github.js          # GraphQL 批量查询、错误分类
    │   ├── repos.js           # 输入解析 + 仓库列表状态机（事件驱动）
    │   ├── share.js           # 分享链接的解析与写回
    │   └── token.js           # localStorage Token
    ├── city/
    │   ├── metrics.js         # 文件数→楼高、pushedAt→亮度、语言→颜色
    │   ├── layout.js          # 社区用地排布 + 社区内部方阵
    │   ├── model.js           # 仓库记录 → 社区与楼栋模型
    │   ├── buildings.js       # InstancedMesh + 窗户 shader + 接触阴影
    │   ├── plots.js           # 社区地台
    │   ├── ground.js          # 地面 shader
    │   └── scene.js           # 渲染器、相机、控制器、拾取、渲染循环
    └── ui/
        ├── sidebar.js         # 侧栏（Token、录入、列表操作）
        ├── tooltip.js         # 悬浮提示
        └── format.js          # 数字 / 相对时间格式化
```

## 指标口径

| 视觉通道 | 数据来源 | 规则 |
|---|---|---|
| 社区用地 | `git/trees?recursive=1` 汇总的文件总数 | 边长 = `sqrt(文件数) × community.sidePerFile`，限制在 `minSide..maxSide`；用地之间留 `community.gap` 宽的街道 |
| 楼数 | 一级文件夹 + 根目录（有散落文件时） | 目录按文件数从多到少排列，在用地内按方阵摆放 |
| 楼高 | 文件夹内 blob 数 | 先 `log1p` 压缩、按全城最大文件夹归一化，再取 `curveExponent` 次幂；底面窄的楼会按比例压低，避免针状天际线 |
| 底面 | 文件夹占本仓库文件量的比例 | 开方缩放后限制在格子大小与 `minTower` 之间 |
| 颜色 | `primaryLanguage.color` | 缺失时用 `colors.fallback` 按 id 哈希取色；同一仓库内按楼序做轻微明度变化 |
| 墙面质感 | — | 侧面按楼体尺寸生成细密窗格，暗窗形成楼层纹理 |
| 活跃度 | `pushedAt` | 指数衰减：越新窗户亮灯比例越高、颜色越饱和；越旧越褪成灰（`glow.halfLifeDays`、`colors.fadeAmount`） |
| 悬停高亮 | — | 鼠标悬浮的楼体颜色向白色插值 |

## 限制与后续可选项

- 只面向桌面浏览器（建议窗口宽度 1024px 以上），不做移动端适配
- 需要 Token 才能拉数据（GitHub GraphQL 与 REST 都要求鉴权）
- 每个仓库多一次 REST 目录请求：仓库很多时会占用 REST 配额（认证后 5000 次/小时）；超大仓库的文件树可能被 GitHub 截断，此时楼栋只统计到截断前的文件
- 私有仓库依赖 Token 自身权限，不做额外处理
- 未实现（可按需追加）：按语言 / 星标筛选、点击楼房聚焦下钻、城市截图导出
- 只在浏览器端使用 `fetch` 请求 GitHub；如果将来遇到 CORS 或配额问题，再考虑用轻量 Worker 做代理

## 说明

视觉风格参考 CodeCity 的氛围（窗户纹理、雾效、环境光、悬浮提示），但**没有引入其源码、CLI 或扫描器**，数据口径也不同：这里的数据来自 GitHub API，而不是本地 Git 扫描。
