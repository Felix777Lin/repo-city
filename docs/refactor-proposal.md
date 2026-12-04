# repo-city 重构设计提案（决策稿）

> 版本：v0.1（2026-12-03）
> 范围：产品定位、数据契约、架构、渲染、路线选型、里程碑、决策清单、风险
> 依据：`D:\Proj\repo-city` 真实代码审计 + 同类开源项目源码/文档调研
> 声明：本文只做设计与决策，不改任何代码。标记为「未实测」的结论必须在有 `GITHUB_TOKEN` 的机器上验证后才能当基线。

---

## 0. 一页结论

| 项目 | 现状（审计结论） | 目标 |
|---|---|---|
| 核心语义 | 高度 = `stars/10`，**没有取 commit**；contributions 是 `public_repos*50 + followers*2` 假值 | 高度 = 默认分支 commit 总数（log 压缩） |
| 渲染 | 每栋楼 24–64 个 mesh，20 栋楼约 880–1,080 个 mesh | 1 个 `InstancedMesh`，draw call ≤ 8 |
| 每帧成本 | 每栋楼每帧 `setState`，约 1,200 次重渲染/秒、约 5.3 万次元素 diff/秒 | 空闲时 0 次 React 重渲染 |
| 数据请求 | 冷启动 3 个内部请求 → 5 个上游请求，仓库列表拉两次，token 校验三次 | 冷启动 ≤ 3 个上游请求，热启动 0 |
| 权限 | 三个路由都限制 token 本人，搜索任意用户必 403 | 单 BFF，可查任意公开用户 |
| 首屏体积 | `/city` 约 2.72 MB gzip（`CityScene` chunk 1.29 MB gzip） | ≤ 1.2 MB gzip，争取 ≤ 0.95 MB |
| 代码量 | 26 个 TS/TSX 文件，约 2,843 行 | ≤ 1,600 行（含新增） |
| 推荐路线 | — | **路线 A：保留 R3F + InstancedMesh + 单 BFF** |

三个必须先修正的认知：

1. **性能主因是「每帧 React setState」而不是 GPU**。`Building` 在 `useFrame` 里无条件 `setPulseTime(time)`（`src/components/city/Building.tsx:141-161`），20 栋楼就是 1,200 次组件渲染/秒；同时每帧遍历最多 800 个**根本没挂在 mesh 上**的窗户材质（`Building.tsx:117-129` 创建，JSX 实际用 `windowMaterial`，见 `:239`）。
2. **几何粒度是第二主因**。窗户是独立 mesh，单栋最多 64 个；语义上只有 20 栋楼，却产生约 900–1,100 个 draw call。
3. **数据层与产品目标冲突**。`/api/github/user|repos` 强制 `username === token 用户`（`src/app/api/github/repos/[username]/route.ts:51-57`、`user/[username]/route.ts:50-56`），README 里的 10 位初始开发者从未生效（`initialUsernames` 未被引用）。

---

## 1. 产品定位与核心体验

### 1.1 一句话定位

> 把一个 GitHub 用户/组织的仓库组合，变成一座**可一眼读懂、可漫游、可分享**的城市：楼越高代表这个仓库的历史越深，街区颜色代表技术栈。

这不是「GitHub 全站城市」，也不是「贡献日历 3D 版」，而是**个人/团队作品集的天际线**。

### 1.2 三层核心体验

| 层级 | 用户动作 | 城市给什么 | 成功标准 |
|---|---|---|---|
| 一眼看懂（3 秒） | 打开页面 | 天际线：最高的 3 栋楼就是历史最深的仓库；颜色区分语言；楼底面积区分仓库体量 | 3 秒内能说出「哪几个仓库最重要」 |
| 探索（10 秒） | 悬停、点击、聚焦 | 悬停出仓库名/commit 数/语言；点击飞近并展开详情；可旋转、缩放、平移 | 10 秒内完成一次「悬停 → 详情 → 聚焦」 |
| 分享（30 秒） | 复制固定视角链接/截图 | 同一 seed 下布局确定，链接可复现同一座城市 | 同一用户两次打开布局一致 |

### 1.3 明确不做（Scope Guard）

| 不做 | 原因 |
|---|---|
| GitHub 全站/多用户城市 | 数据量、限流、布局都无法收敛；产品焦点会散 |
| 社交、排行、点赞 | 与「看懂我的仓库」无关，增加状态与后端 |
| 实时推送/秒级更新 | commit 数天级变化，实时没有收益，只有成本 |
| 建筑自定义/装饰商店 | 与核心体验无关，直接放大渲染复杂度 |
| 首版移动端完整 3D | 性能与交互都未验证；先做只读降级 |

### 1.4 对照调研：抄什么、不抄什么、为什么

| 项目 | 抄 | 不抄 | 判断依据 |
|---|---|---|---|
| **GitHub Skyline / gh-skyline** | 日/仓库粒度数据模型；单次 GraphQL 查询；**先合并几何再输出**；CLI/Actions 预计算 | STL-only、不可交互；不做浏览器端实时生成 | 官方实现用 `contributionsCollection` 一次取整年，每天一个 cuboid，最后写单一 STL；证明「合并几何」是正确方向 |
| **Honzaap / GithubCity** | 数据层极小（约 1.1KB `api.js`，一次请求拿整年）；URL 即状态；STL 导出；街区/美术方向 | **每层楼一个 GLB、逐层异步加载**；上千个独立 Mesh；把性能寄托在「开硬件加速」 | 其 README 明确写 "Using hardware acceleration is highly recommended!"；scene.js 里 `loader.load` 在楼层循环内，属于典型的反面教材 |
| **isometric-contributions** | 零 API 的快照思路；371 个立方体即可表达一年；Canvas/2.5D 的可读性 | 直接抓 GitHub DOM；严重遮挡；无真 3D 相机 | 源码用 `parseCalendarGraph` 读取页面 `.js-calendar-graph-table`，GitHub 改版即碎；但「数据可离线快照」值得学 |
| **github-profile-3d-contrib** | **预计算成静态资产**；每天一次；单文件输出；主题化 | 纯 SVG 无法漫游（除非产品转分享卡片） | TypeScript Action + GraphQL + 静态 SVG，运行时零成本，是「分享」场景的最优解 |
| **Gource** | 可见实体上限（`--max-files`）；空闲回收（`--file-idle-time`）；事件流驱动 | 依赖本地 `git log`；原生 OpenGL/SDL 桌面实现 | 大仓库能跑，靠的是主动裁剪可见集合，而不是无限堆实体 |
| **CodeCharta** | 指标到视觉通道的解耦（面积/高度/颜色可切换）；语言/目录分区；筛选与对比 | Angular + NgRx + Electron 的重量级架构；一文件一楼的粒度（对仓库级过细） | package.json 实测 Angular 22 + three 0.182 + NgRx；适合企业级代码地图，不适合小产品 |
| **CodeCity / Software City（学术）** | 城市隐喻：建筑、街区、道路；指标映射 | 学术原型的交互与工程复杂度 | Wettel & Lanza 的经典映射，适合作为布局与视觉语言参考 |

---

## 2. 数据契约

### 2.1 建筑语义（唯一事实来源）

| 视觉通道 | 数据字段 | 变换 | 兜底/边界 |
|---|---|---|---|
| **高度** | `defaultBranch` 上可达 commit 总数 `C` | `h = hMin + (hMax - hMin) * log1p(C) / log1p(Cref)`；`hMin=2`、`hMax=60` 世界单位；`Cref` 取该用户仓库的 P95（下限 1,000） | `C=0` 不建楼；`C` 超上限时 `capped=true`，高度按上限画并加角标 |
| **底面** | `diskUsage`（KB） | `s = sMin + (sMax - sMin) * sqrt(sizeKb / sizeRef)`；`sMin=2`、`sMax=6` | `size=0` 用 `sMin` |
| **颜色** | `primaryLanguage.name/color` | 直接用 GitHub linguist 颜色；无语言时用 `hash(nameWithOwner)` 生成稳定色相 | 颜色必须确定，不能随机 |
| **窗户** | `stargazerCount` + `pushedAt` | 亮度/点亮比例 `lit = clamp(0.2 + log1p(stars)/log1p(5000), 0.2, 0.9)`；近期活跃决定闪烁频率 | 无 stars 时用固定 0.35；**窗户只是材质属性，不是 mesh** |
| **排序/分区** | `language` + `C` | 语言分区，区内按高度降序 | 见 4.7 |

硬性约束：

- 所有视觉参数必须**确定性**：禁止在渲染/映射阶段调用 `Math.random()`。现有 `generateWindowPattern` 使用随机（`src/lib/data.ts:92-110`），导致每次刷新城市都不同，必须移除。
- 高度必须做 log 压缩。Linux 内核级别仓库（百万级 commit）如果不压缩，其他楼会全部贴地。
- 高度、底面、颜色、窗户四个通道互不抢占：**不允许用 stars 决定高度**（现状 `data.ts:121`）。

### 2.2 口径（必须写进产品文案）

| 场景 | 口径 | 默认处理 |
|---|---|---|
| commit 计数 | 默认分支（`defaultBranchRef`）上可达的 commit 总数，包含 merge commit | 显示为「默认分支提交数」 |
| Fork 仓库 | 不计入城市 | 默认排除，可在请求参数 `includeForks=1` 打开 |
| Archived 仓库 | 保留但灰显/降低饱和度 | 默认保留，`archived` 字段透出 |
| 私有仓库 | 只有 token/OAuth 可见的数据 | 公开模式只返回 public；登录模式按 scope 返回 |
| 空仓库 | `C=0` | 不建楼，计入统计「空地 N」 |
| 超大仓库 | `C > 200,000` | 显示封顶 + `capped` 角标；避免单仓库拖垮请求 |
| 无法获取 | GraphQL 超时/权限不足 | 该楼按 `hMin` 画，标 `unknown`，不阻塞整城 |
| 多分支 | 只算默认分支 | 不做全分支聚合，避免成本失控 |
| 贡献日历 | 不用于高度 | 仅可作为「近期活跃」辅助窗户亮度（可选） |

### 2.3 GraphQL 批量取数

首选单查询 + 仓库分页（100/页），一次拿到元数据与 commit 总数：

```graphql
query City($login: String!, $after: String) {
  user(login: $login) {
    login
    avatarUrl
    repositories(
      first: 100
      after: $after
      ownerAffiliations: OWNER
      isFork: false
      orderBy: { field: PUSHED_AT, direction: DESC }
    ) {
      pageInfo { hasNextPage endCursor }
      nodes {
        nameWithOwner
        pushedAt
        stargazerCount
        diskUsage
        isArchived
        visibility
        primaryLanguage { name color }
        defaultBranchRef {
          name
          target {
            ... on Commit {
              history(first: 1) { totalCount }
            }
          }
        }
      }
    }
  }
}
```

规则：

- 常规用户 1 页（≤100 仓库）；超过 100 再翻页，页数计入请求预算。
- 增量刷新时用**别名批量**，只查 `pushedAt` 变化的仓库，单次 ≤ 50 个别名，避免一次性复杂度过高。
- GraphQL 有节点上限（500,000）与点数预算（认证 5,000 点/小时）；`history(first: 1)` 只为 `totalCount`，不拉 commit 明细。
- **未验证**：`history.totalCount` 在百万级历史仓库上的服务端耗时与点数成本。上线前必须用 `torvalds/linux`、`microsoft/vscode`、`facebook/react` 实测。

### 2.4 REST Link 兜底

当 GraphQL 不可用、单仓库超时、或 `totalCount` 成本超预算时：

```
GET /repos/{owner}/{repo}/commits?sha={branch}&per_page=1&page=1
```

- 从响应头 `Link: <...&page=N>; rel="last"` 取 `N` 作为 commit 总数。
- 无 `Link` 时：响应数组长度 0 → 0，1 → 1。
- 携带 `If-None-Match`（ETag）做条件请求；304 直接复用缓存。
- 单仓库超时 2s；失败标记 `unknown`，不重试超过 1 次。
- 兜底只在「缓存缺失/过期且 `pushedAt` 变化」时触发，且并发 ≤ 4。

### 2.5 缓存表结构

```sql
CREATE TABLE repo_metrics (
  owner_repo         TEXT PRIMARY KEY,   -- 'owner/name'（小写归一）
  default_branch     TEXT,
  commit_count       INTEGER,
  commit_count_capped INTEGER DEFAULT 0,
  stars              INTEGER,
  size_kb            INTEGER,
  language           TEXT,
  language_color     TEXT,
  pushed_at          TEXT,
  archived           INTEGER DEFAULT 0,
  is_fork            INTEGER DEFAULT 0,
  visibility         TEXT,               -- public / private / internal
  source             TEXT,               -- graphql / rest / capped / unknown
  etag               TEXT,
  fetched_at         INTEGER,
  expires_at         INTEGER
);

CREATE TABLE city_snapshots (
  login        TEXT,
  scope        TEXT,                     -- public / self
  payload_json TEXT,
  payload_hash TEXT,
  generated_at INTEGER,
  expires_at   INTEGER,
  PRIMARY KEY (login, scope)
);

CREATE TABLE http_budget (
  key         TEXT PRIMARY KEY,          -- 'rest' / 'graphql'
  limit       INTEGER,
  remaining   INTEGER,
  reset_at    INTEGER,
  updated_at  INTEGER
);
```

TTL 与失效：

| 数据 | TTL | 失效条件 |
|---|---|---|
| 用户 profile（头像/昵称） | 24h | 手动刷新 |
| 仓库元数据（stars/size/language/archived） | 6h | `pushedAt` 变化或手动刷新 |
| commit_count | 7d | `pushedAt` 变化；或 `expires_at` 到期 |
| 城市快照 `city_snapshots` | 10min（stale-while-revalidate） | 用户手动刷新；仓库集合变化 |
| 404 / 权限失败负缓存 | 1h | — |
| 限流状态 `http_budget` | 到 `reset_at` | — |

关键点：

- **缓存键必须带 scope**（`public` / `self`），否则私有仓库数据可能泄漏到公开响应。
- Serverless 环境不能用模块级 `Map` 当缓存（现有 `reposCache`、`userCache` 的问题）；必须落到 Redis/Postgres/SQLite 等共享存储。
- 同一 `owner_repo` 被多个用户引用时天然复用，缓存命中率随用户量上升。

### 2.6 限流与退避

| 机制 | 策略 |
|---|---|
| 并发 | 全局 ≤ 4（GitHub 允许 100 并发，但浏览器/函数实例不需要冒险） |
| 速率 | 单实例 ≤ 5 req/s；GraphQL 点数预算预留 20% 余量 |
| 预算读取 | 每次响应读 `x-ratelimit-remaining`、`x-ratelimit-reset`、`retry-after`，写入 `http_budget` |
| 429 / 403（限流） | 有 `retry-after` 按其等待；否则等到 `x-ratelimit-reset`；指数退避 1s/2s/4s + 抖动，最多 3 次 |
| 401 / 404 / 422 | 不重试；401 降级为公开模式，404 直接返回 |
| 熔断 | 连续 5 次限流/5xx 后熔断 60s，期间只服务缓存 |
| 二级限制 | 不超过 REST 900 点/min、GraphQL 2,000 点/min；批量别名查询串行化 |
| 客户端 | 禁止 hover/点击触发上游请求；所有数据随 `/api/city` 一次返回 |

### 2.7 请求预算

| 场景 | 上游请求数 | 说明 |
|---|---|---|
| **冷启动（≤100 仓库）** | 2 | 1 次用户+仓库页（GraphQL）+ 0–1 次兜底 |
| **冷启动（>100 仓库）** | 3 | 多一次分页 |
| **冷启动硬顶** | 8 | 超出则返回部分城市 + `partial=true` |
| **热启动（快照未过期）** | 0 | 直接读 `city_snapshots` |
| **悬停/点击建筑** | 0 | 数据已在 payload 中 |
| **手动刷新** | 1–2 | 只对 `pushedAt` 变化的仓库做别名批量 |
| **私有仓库合并** | +0 | 同一查询按 scope 取，不额外请求 |

> 现状对照：冷启动 5 个上游请求（`current-user` → `/user`；`user` → `/user` + `repos?per_page=100`；`repos` → `/user` + `repos?per_page=20`），同一份列表拉两次。

---

## 3. 架构设计

### 3.1 目标拓扑

```
Browser
  │  1 个请求
  ▼
Next Route Handler  /api/city/[username]        ← 唯一 BFF
  │
  ├─ CitySnapshotCache (10min, SWR)
  ├─ RepoMetricsCache (6h / 7d)
  ├─ BudgetGuard (并发 4 / 退避 / 熔断)
  │
  ├─ GitHub GraphQL  ── 成功 → 写 repo_metrics
  └─ REST Link 兜底  ── 仅缺失/过期仓库
```

原则：

1. **一个页面一个请求**：客户端不再直接拼 GitHub 数据。
2. **服务端持有 token**：token 永不下发；`GITHUB_TOKEN` 只出现在 Route Handler/Server 层。
3. **缓存优先、增量刷新**：只用 `pushedAt` 判断是否需要重算 commit 数。
4. **失败可解释**：每个仓库带 `source`（`graphql|rest|capped|unknown`）与 `stale` 标记，前端可解释「为什么这栋楼是矮的」。

### 3.2 响应契约

```json
{
  "login": "octocat",
  "generatedAt": "2026-12-03T10:00:00.000Z",
  "scope": "public",
  "stale": false,
  "partial": false,
  "stats": { "repos": 87, "commits": 123456, "capped": 2, "unknown": 1 },
  "repos": [
    {
      "nameWithOwner": "octocat/Hello-World",
      "branch": "main",
      "commits": 1234,
      "commitsCapped": false,
      "stars": 10,
      "sizeKb": 1234,
      "language": "TypeScript",
      "languageColor": "#3178c6",
      "pushedAt": "2026-11-30T12:00:00Z",
      "archived": false,
      "fork": false,
      "visibility": "public",
      "source": "graphql",
      "unknown": false
    }
  ]
}
```

- 用 `zod`（或等价方案）在 BFF 出口做一次校验，防止 GitHub 字段缺失导致前端崩溃。
- `stats` 用于 UI 的空地/封顶/失败提示；`partial` 用于「部分数据未加载」的降级提示。

### 3.3 模块划分（建议目录）

```
src/
  app/api/city/[username]/route.ts      # 唯一 BFF 入口（鉴权、参数、响应）
  server/github/graphql.ts              # GraphQL 客户端 + 查询构造
  server/github/rest.ts                 # Link/ETag 兜底
  server/github/limiter.ts              # 并发、令牌桶、退避、熔断
  server/cache/repo-metrics.ts          # 仓库指标缓存
  server/cache/city-snapshot.ts         # 城市快照缓存
  server/city/build-payload.ts          # 聚合、cap、排序、seed
  lib/contracts/city.ts                 # CityPayload / RepoMetric 类型 + zod schema
  features/city/useCity.ts              # SWR/React Query 取数（只打 1 个路由）
  features/city/layout.ts               # 语言分区 + treemap + 楼块位置
  features/city/metrics.ts              # commit→高度、size→底面、语言→颜色（纯函数）
  components/city/CityCanvas.tsx        # Canvas、灯光、雾、OrbitControls
  components/city/BuildingsInstanced.tsx# InstancedMesh + instanceColor + shader
  components/city/Ground.tsx            # 地面/道路/网格
  components/city/SelectionOutline.tsx  # 选中描边/光环
  components/ui/*                       # 搜索、详情、筛选（DOM）
```

### 3.4 需要删除/替换的模块

| 文件 | 处理 | 原因 |
|---|---|---|
| `src/lib/data.ts` | 删除，拆到 `server/*` 与 `features/city/metrics.ts` | 384 行混合了缓存、映射、API、死代码 |
| `src/app/api/github/current-user/route.ts` | 删除 | 并入 `/api/city` |
| `src/app/api/github/user/[username]/route.ts` | 删除 | 重复请求 + 仅限本人 |
| `src/app/api/github/repos/[username]/route.ts` | 删除 | 重复请求 + 仅限本人 |
| `src/components/city/Building.tsx` | 删除，被 InstancedMesh 取代 | 逐窗 mesh + 每帧 setState |
| `src/components/city/Buildings.tsx` | 删除 | 只是 `map` 包装 |
| `src/components/city/BuildingInstanced.tsx` | 删除后重写 | 当前版本未被引用且只用一个尺寸 |
| `src/components/city/DynamicBuildings.tsx` | 删除 | 引用不存在的 `getMockBuildings`/`addUserToCity` |
| `src/components/city/CameraController.tsx` | 删除 | 与 OrbitControls 抢相机 |
| `src/components/city/CameraFocusController.tsx` | 删除 | 从未被渲染 |
| `src/types/github.ts` | 合并进 `lib/contracts/city.ts` | 类型分散 |

### 3.5 错误与降级路径

| 情况 | 行为 | 用户可见 |
|---|---|---|
| 未配置 token | 公开模式，未认证 60 req/h；请求前先查缓存 | 顶部条「公开模式，数据可能不完整」 |
| 用户不存在 | 404 | 空状态页 + 搜索建议 |
| 401 token 失效 | 降级公开模式；不重试 | 「登录已失效，已切换公开数据」 |
| 403/429 | 返回 stale 快照（若有）；否则部分城市 | 「GitHub 限流，展示 X 分钟前数据」 |
| GraphQL 超时 | 触发 REST 兜底；仍失败则该仓库 `unknown` | 楼按最小高度，角标「数据缺失」 |
| 单仓库超时 | 跳过，`partial=true` | 统计条「N 个仓库未加载」 |
| 快照过期但上游失败 | 返回 stale + `stale=true` | 「数据可能过期，点击重试」 |
| 空仓库/全空 | 不建楼 | 空地动画 + 「还没有可展示的仓库」 |

---

## 4. 渲染设计

### 4.1 场景预算

| 对象 | 实现 | draw call | 备注 |
|---|---|---|---|
| 楼体 | 1 个 `InstancedMesh`（单位 Box） | 1 | 每仓库 1 个实例 |
| 屋顶/描边 | 并入楼体或 1 个 InstancedMesh | 0–1 | 可选 |
| 地面 + 道路 | 1 个合并 Plane（贴图/顶点色） | 1 | 道路画在贴图里，不建几何 |
| 网格线 | 1 个 `LineSegments` 或贴图 | 0–1 | 可关 |
| 星空 | 1 个 `Points` | 1 | 替换 drei `Stars` |
| 选中高亮 | 1 个 InstancedMesh 光环/描边 | 1 | 只渲染选中实例 |
| **合计** | — | **≤ 8（目标 ≤ 6）** | 现状约 900–1,100 |

三角形预算：楼体 `12 × N`（20 栋仅 240 个三角形），地面 2，星空点 2,000 个顶点。瓶颈从来不是三角形数量。

### 4.2 InstancedMesh 楼体

```ts
// 伪代码：一次布局，一次写入
const mesh = new THREE.InstancedMesh(unitBox, buildingMaterial, repos.length);
for (let i = 0; i < repos.length; i++) {
  dummy.position.set(x[i], h[i] / 2, z[i]);
  dummy.scale.set(w[i], h[i], d[i]);
  dummy.updateMatrix();
  mesh.setMatrixAt(i, dummy.matrix);
  mesh.setColorAt(i, color[i]);
}
mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
mesh.instanceMatrix.needsUpdate = true;
mesh.instanceColor.needsUpdate = true;
mesh.computeBoundingSphere(); // 保证 raycast/视锥剔除正确
```

要求：

- 只有在**布局变化**（首次加载、排序、筛选、增删仓库）时才重写矩阵；漫游/旋转不写。
- 禁止在 `useFrame` 里无条件 `needsUpdate = true`（现有 `BuildingInstanced.tsx:43-57` 的错误示范）。
- 颜色走 `instanceColor`，不要为每栋楼新建材质（现状每栋楼 `new MeshStandardMaterial`，见 `Building.tsx:200-206`）。
- 非均匀缩放对 Box 法线是安全的；若后续换成非 Box 几何，需要自定义法线矩阵。
- 实例数不多（通常 <200），`frustumCulled` 保留默认；`computeBoundingSphere()` 必须调用一次。

### 4.3 窗户：贴图 vs shader

| 方案 | 做法 | 成本 | 质量 | 结论 |
|---|---|---|---|---|
| A. 共享贴图 | 128×128 Canvas 窗户纹理，`repeat` 控制密度 | 0 额外 draw call；实现最简单 | 高楼窗户被纵向拉伸；所有楼密度一致 | **MVP 可用** |
| B. `onBeforeCompile` shader | 在 fragment 里按局部坐标画窗格；每实例传 `aDims`、`aLit` | 0 额外 draw call；一次 shader 编译 | 密度随楼高/宽度自适应，可做呼吸灯 | **推荐** |
| C. 第二套 InstancedMesh 窗片 | 每扇窗一个四边形实例 | 1 draw call，但实例数上万，overdraw 高 | 最精确，可单独点亮 | 不推荐（>5k 窗户时） |

推荐 B，落地方式：

```glsl
// 注入 fragment（示意）
varying vec3 vLocal;      // 单位 Box 局部坐标 [-0.5, 0.5]
uniform float uTime;
attribute vec3 aDims;     // 每实例 (w, h, d)
attribute float aLit;     // 0..1

float floors = max(1.0, floor(aDims.y * 1.6));   // 每 0.625 单位一层
float cols   = max(1.0, floor(aDims.x * 1.4));
vec2 cell = floor(vec2(vLocal.x * cols, vLocal.y * floors));
float hash = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
float lit = step(1.0 - aLit, hash);
float grid = step(0.72, fract(vLocal.x * cols)) * step(0.72, fract(vLocal.y * floors));
vec3 window = mix(vec3(0.08), vec3(1.0, 0.85, 0.35), lit * grid);
```

- 呼吸灯：共享 `uTime`，`sin(uTime + hash * 6.28)`，**不触碰 React**，不给每扇窗建材质。
- 只在前/后/左/右四个面画窗；顶面保持纯色。
- 若首版不想写 shader，用方案 A 上线，把 B 作为 P3 的可视化升级；接口不变。

### 4.4 LOD

| 楼量 | 策略 | 说明 |
|---|---|---|
| < 300 | 不做 LOD | 单 InstancedMesh 足够；20–200 栋是主场景 |
| 300–2,000 | 2 级：近处 shader 细节 / 远处纯色 + 雾 | 按相机距离切换两套 InstancedMesh，或用一个 `uDetail` 距离阈值 |
| > 2,000 | 聚合街区（按语言/目录合并为街区块） | 不做单仓库楼，改为「街区高度 = 区内 commit 总和」 |

结论：**首版不做 LOD**，只预留 `layout` 的聚合接口；把复杂度花在数据正确性上。

### 4.5 阴影与光照

| 项 | 决策 | 理由 |
|---|---|---|
| 阴影 | 默认关闭；可选开 1 个 directional shadow，1024² | 900 个物体时的阴影通道是纯浪费；实例化后阴影只多 1 次 draw，但仍建议默认关 |
| 平行光 | 1 个，固定方向，阴影像素范围紧贴城市包围盒 | 保证有明暗面即可 |
| 环境光 | `HemisphereLight` 或 `AmbientLight` 1 个 | 避免 Standard 材质全黑 |
| 点光源 | **全部删除** | 现状 3 个 pointLight 乘以 900 个物体，逐片元成本高且无必要 |
| 雾 | 线性/指数雾，颜色=背景 | 远处楼自然淡出，掩盖没有 LOD 的事实 |
| 接触阴影 | 地面贴图里的径向渐变/暗斑 | 零 draw call 的「落地感」 |

材质建议用 `MeshLambertMaterial` 或自定义 `ShaderMaterial`；不需要 PBR 的 metalness/roughness（现状 Standard 材质的 metalness 0.2/roughness 0.7 在这个场景里没有收益）。

### 4.6 交互拾取

| 交互 | 实现 | 注意 |
|---|---|---|
| 悬停 | `raycaster.intersectObject(instancedMesh)` → `instanceId` | R3F 事件对象直接有 `event.instanceId`；不要给每栋楼挂 `onPointerOver` |
| 节流 | 悬停检测最多 30fps（`rAF` 时间戳判断） | 避免 mousemove 触发整页 React 更新 |
| 点击 | 选中 `instanceId` → 打开详情侧栏 + 相机聚焦 | 详情数据来自已加载 payload，0 请求 |
| 高亮 | `instanceColor` 提亮，或 1 个光环 InstancedMesh 只画选中实例 | 不要为选中态重建材质 |
| 键盘/无障碍 | 侧栏提供仓库列表，Tab 可遍历，Enter 聚焦 | WebGL 画布对屏幕阅读器不可见，必须有 DOM 等价物 |
| tooltip 定位 | 用鼠标 client 坐标（DOM overlay） | 不要每帧 setState；用 ref + `transform` 直接改样式 |

### 4.7 布局算法

目标：**一眼看出语言构成，同时让高楼不被遮挡**。

推荐：语言分区 + 区内 treemap/网格。

```
1. 按 language 分组；组权重 W = Σ sqrt(commits)（用 sqrt 防止单仓库吞掉整城）
2. 用 squarified treemap 把城市矩形切成 N 个语言街区（N = 语言数）
3. 每个街区留 2 单位道路 + 1 单位边界；街区内部按高度降序做行优先网格
4. 最高的仓库放在城市中心广场（或所在街区中心），保证第一眼可见
5. 楼块位置 = 街区偏移 + 区内网格位置 + 确定性抖动 hash(nameWithOwner)（±0.15）
6. 同 seed 下布局完全确定；排序/筛选只改变「参与布局的集合」，然后整体重算 O(n)
```

| 备选 | 优点 | 缺点 | 建议 |
|---|---|---|---|
| 语言分区（推荐） | 颜色成片，可读性最好；天然形成「街区」 | 语言多时碎片化 | 语言数 > 8 时合并为「其他」 |
| 活跃度街区 | 能看出「最近在做什么」 | 需要额外数据（近 90 天 commit）；语义不稳定 | 作为可选视图，不做默认 |
| 单一螺旋（现状） | 实现简单 | 颜色随机散落，无法扫读 | 废弃 |

实现要点：

- 布局是**纯函数**：`layout(repos, { sort, filter }) → { x, z, w, d }[]`，可单测。
- 排序/过滤必须重算布局（现状只改数组顺序，位置不动，过滤后留空洞）。
- 语言颜色来自 `primaryLanguage.color`；没有语言时用稳定 hash 色，不用随机。

### 4.8 相机与漫游

| 项 | 决策 |
|---|---|
| 主相机 | `OrbitControls`：`enableDamping`、`minDistance/maxDistance`、`maxPolarAngle ≈ 85°` |
| 飞行 | **删除** `CameraController` 的 WASD/速度积分；它每帧改相机，与 OrbitControls 冲突（`CameraController.tsx:99-132` + `CityScene.tsx:93-101`） |
| 聚焦 | 单一 `focusTarget`：点击实例后，在**一个** `useFrame` 里对 `camera.position` 与 `controls.target` 做 easeOutCubic 插值，结束后交还控制权 |
| 复位 | 一个「回到全景」按钮，重置 target 与距离 |
| 限制 | 相机高度 ≥ 2，避免穿地；`far` 与雾距离匹配 |
| 移动端 | 触控交给 OrbitControls；单指旋转、双指缩放；不做 WASD |

### 4.9 动效

| 动效 | 实现 | 约束 |
|---|---|---|
| 建造动画 | 每个实例的 `h` 从 0 插值到目标；只写正在动画的矩阵 | 动画在 1 个 `useFrame` 内完成；**禁止 setState**；结束后 `needsUpdate=false` |
| 交错 | 按 `instanceId` 或距离加 20–60ms stagger | 只用时间偏移，不建定时器 |
| 呼吸灯 | shader `uTime` + 每实例 hash 相位 | 0 材质、0 React 更新；`document.hidden` 时暂停 |
| 悬停反馈 | `instanceColor` 提亮 + tooltip | 不重建材质、不触发布局 |
| 选中 | 光环 InstancedMesh 缩放/透明度动画 | 只更新选中实例的矩阵 |
| 删除/新增 | 单实例高度/缩放到 0 或目标值 | 不重新创建整个 InstancedMesh |

---

## 5. 三套路线对比

| 维度 | **A. R3F + InstancedMesh（推荐）** | B. 纯 three.js + Instancing | C. 静态等距 SVG |
|---|---|---|---|
| 技术选型 | Next 14 + React 18 + R3F 8，去掉 drei、去掉自定义相机 | 去掉 R3F，手写 renderer/loop/事件 | 服务端或 Actions 生成 SVG/Canvas 快照 |
| 楼体渲染 | 1 个 `InstancedMesh` | 1 个 `InstancedMesh` 或合并 BufferGeometry | 每仓库一个等距柱体（多边形） |
| 窗户 | shader / 共享贴图 | 同 A | 2D 立面纹理/渐变 |
| draw call | ≤ 8 | ≤ 8 | 0（SVG/DOM） |
| 首屏 gzip（估算） | 1.0–1.2 MB | 0.7–0.9 MB | < 0.15 MB |
| 新增/保留代码量 | 新增约 900–1,200 行，删除约 1,200 行，净约 1,400–1,600 行 | 约 1,000–1,400 行，几乎重写 | 约 400–600 行 |
| 交互能力 | 完整：悬停、点击、聚焦、旋转、缩放 | 完整，但全部手写 | 仅 hover/点击，无漫游 |
| 开发风险 | 中：shader 与布局是新增点 | 中高：渲染循环、事件、生命周期都要自己维护 | 低 |
| 适用场景 | 当前产品目标：可探索的个人/团队城市 | 对 bundle 有硬指标、团队熟 three | 分享卡片、README 静态图、低端设备 |
| 结论 | **推荐** | 备选 | 仅在产品转向「分享图」时选 |

推荐 A 的理由：

1. 现有性能问题**不是 R3F 造成的**，而是「每帧 setState + 逐窗 mesh」；换 B 并不能自动解决，反而要重写交互与生命周期。
2. R3F 的声明式对后续加详情面板、筛选、主题切换更友好；单实例化之后 React 只在数据变化时工作。
3. 去掉 drei 后 bundle 可下降约 0.3–0.4 MB gzip（估算），已能满足 1.2 MB 目标。
4. 风险可控：数据层与渲染层可以分阶段替换，不需要一次性重写。

切换条件：

- 若验收要求「首屏 < 0.9 MB 且团队愿意维护手写循环」→ 选 B。
- 若产品决定不做漫游、只做可分享城市图 → 选 C，并可复用同一套 BFF 数据。

---

## 6. 分阶段里程碑 P0–P4

| 阶段 | 目标 | 改动范围 | 可量化验收 |
|---|---|---|---|
| **P0 语义与契约** | 把「高度=commit」写死，消灭假数据 | 只加类型/文档/纯函数；不动 UI | ① 代码中不存在 `stars/10` 作为高度；② 只有一个 `CityPayload`/`RepoMetric` 类型；③ 决策清单 D1–D13 已拍板 |
| **P1 数据层** | 单 BFF + 缓存 + 限流 + 兜底 | 新增 `server/*`、`/api/city`；删除 3 个旧路由与 `lib/data.ts` | ① 冷启动上游 ≤ 3（100 仓库）；② 热启动 0；③ 任意公开用户可返回 200；④ 限流时返回 stale 且带标记；⑤ 100 仓库 payload p95 < 2s（需实测） |
| **P2 渲染核心** | InstancedMesh 跑通，去掉逐帧 React | 新增 `CityCanvas`/`BuildingsInstanced`；删除 `Building.tsx`/`Buildings`/`CameraController`/drei | ① `renderer.info.render.calls ≤ 8`；② 空闲 10 秒 React 渲染 0 次；③ 200 栋楼可交互，目标 60fps（需实测）；④ 悬停能拿到正确 `instanceId` |
| **P3 视觉与交互** | 窗户、分区、聚焦、动效 | 新增 shader/贴图、`layout.ts`、聚焦与选中、建造动画 | ① 窗户密度随楼高变化；② 语言分区可见；③ 排序/过滤后布局重算且无空洞；④ 同 seed 两次布局一致；⑤ 动画期间无 setState |
| **P4 加固与验收** | 降级、无障碍、体积与代码量收口 | 错误态、空态、键盘导航、bundle analyzer、基线记录 | ① `/city` gzip ≤ 1.2 MB（目标 0.95 MB）；② 代码量 ≤ 1,600 行；③ 冷启动/热启动/限流三条路径有自动化/手动用例；④ 记录 Chrome Performance 基线 |

建议顺序与依赖：

```
P0 ──▶ P1 ──▶ P2 ──▶ P3 ──▶ P4
        │        │
        └────────┴── 可并行：P1 的缓存表可先用假数据喂 P2 的渲染
```

每个阶段的「完成」以验收指标为准，不以「代码写完」为准。

---

## 7. 决策清单（需要拍板）

> 拍板顺序建议：先 D12（路线），再 D1–D4（数据语义），最后 D5–D11、D14（体验细节）。每题的「推荐」都是基于当前代码与调研的默认值，不是唯一正确答案。

| # | 问题 | 选项 | 影响 | 推荐 |
|---|---|---|---|---|
| **D1** | 建筑高度用什么？ | A. 默认分支 commit 总数（log 压缩）<br>B. 近 12 个月 commit 数<br>C. 贡献日历总贡献数 | A 最符合「历史深度」，但大仓库需要 cap；B 更能反映「最近在做什么」，需要按时间过滤 commit；C 取数最便宜（1 次 GraphQL），但会把 issue/PR/review 混进来，语义不再是「仓库」 | **A**，同时保留 B 作为未来「活跃度视图」 |
| **D2** | 能查谁？ | A. 任意公开用户<br>B. 仅 token 本人<br>C. 仅 OAuth 登录用户 | A 是产品可传播的前提，但未认证只有 60 req/h，必须靠缓存；B 与 README/搜索框现状一致但产品价值低；C 需要新增 OAuth 流程 | **A**（公开数据 + 服务端缓存）；私有数据另走 C |
| **D3** | 私有仓库怎么处理？ | A. 公开版完全不含<br>B. 登录后包含<br>C. 只显示聚合数字，不显示仓库名/楼 | A 最简单、无泄漏风险；B 需要 OAuth + scope 隔离缓存；C 实现复杂且体验割裂 | **A** 作为首版；B 作为登录功能二期 |
| **D4** | Fork / Archived 仓库？ | A. 排除 fork，保留 archived 但灰显<br>B. 都排除<br>C. 都保留 | Fork 会把别人的历史算进你的城市，语义错误；Archived 是真实作品，不应消失 | **A** |
| **D5** | 窗户怎么实现？ | A. shader（`onBeforeCompile`）<br>B. 共享贴图 MVP<br>C. 第二套 InstancedMesh 窗片 | A 质量最好、0 额外 draw call，但需要写 GLSL 与每实例属性；B 一天可上线但高楼窗户会拉伸；C 实现直观但实例数上万、overdraw 高 | **A**；若 P2 想先出效果，用 B 过渡，P3 换 A |
| **D6** | 城市怎么分区？ | A. 按主语言分区<br>B. 按近期活跃度分区<br>C. 不分区，单广场 | A 颜色成片、可扫读，直接强化「技术栈」认知；B 需要额外时间窗口数据；C 最省事但回到现状的「随机散落」 | **A**；语言 >8 种时合并「其他」 |
| **D7** | 楼块布局算法？ | A. squarified treemap 语言街区<br>B. 单一螺旋<br>C. 规则网格 | A 最像城市且能表达权重；B 是现状，颜色散、过滤留洞；C 整齐但无街区感 | **A** |
| **D8** | 相机与漫游？ | A. OrbitControls + 点击聚焦<br>B. 保留 WASD 飞行<br>C. 两种模式可切换 | A 稳定、移动端可用、无控制器冲突；B 有「飞进城市」的爽感，但与 OrbitControls 抢相机，需要重写为单一控制器；C 增加状态与测试面 | **A** 首版；若坚持飞行感，做「A + 一键切换 B」并只保留一个控制器 |
| **D9** | 移动端？ | A. 只读列表 + 分享截图<br>B. 简化 3D（低像素比、无阴影）<br>C. 完整 3D | A 成本最低且可用；B 需要额外的响应式与性能预算；C 在低端机上风险高 | **A** 首版；B 作为 P4 可选 |
| **D10** | 超大仓库（如 Linux）？ | A. 20 万 commit 封顶 + 角标<br>B. 显示真实值<br>C. 直接排除 | 不封顶会毁掉比例尺；真实值对超大仓库查询成本不可控；排除会让城市缺一角 | **A**（cap 200,000，`capped=true`） |
| **D11** | 排序/过滤的行为？ | A. 重新布局（楼房重排）<br>B. 只高亮，不移动<br>C. 首版关闭排序/过滤 | A 语义正确，但会有布局跳动；B 保留空间记忆但过滤后留空洞（现状）；C 减少首版范围 | **A**；用 300ms 过渡动画缓解跳动 |
| **D12** | 技术路线？ | A. R3F + InstancedMesh<br>B. 纯 three.js<br>C. 静态等距 SVG | A 改动可控、交互完整；B 体积更小但重写量大；C 体积最小但放弃漫游 | **A** |
| **D13** | 数据新鲜度？ | A. 元数据 6h / commit 7d<br>B. 1h / 1d<br>C. 只在手动刷新时更新 | A 在「够新」与「省配额」之间平衡；B 对热门用户会打爆配额；C 体验最差 | **A**；提供手动刷新按钮绕过 TTL |
| **D14** | 城市规模上限？ | A. 默认 200 栋<br>B. 100 栋<br>C. 500 栋 | 200 在单 InstancedMesh 下没有压力，也能覆盖大多数用户；100 会截断活跃用户；500 需要开始考虑布局与拾取体验 | **A**；超出按 commit 排序截断，并提示「已显示前 200」 |

---

## 8. 风险与不确定项

| # | 结论/风险 | 证据等级 | 影响 | 验证条件 |
|---|---|---|---|---|
| R1 | `/city` 首屏约 2.72 MB gzip，`CityScene` chunk 1.29 MB gzip | **实测**（Node `zlib` 对 `.next` 产物） | 基线明确，可直接对比 | 已具备 |
| R2 | 冷启动 5 个上游请求、仓库列表拉两次、token 校验三次 | **代码推导**（三个路由逐行可核对） | 重构后必须降到 ≤3 | 用带 token 的环境打日志验证 |
| R3 | 20 栋楼约 880–1,080 个 mesh / draw call | **代码推导**（窗户数量公式 + 上限 20 仓库） | 与 FPS 强相关 | `renderer.info.render.calls` 实测 |
| R4 | 每帧约 1,200 次组件渲染、约 5.3 万次元素 diff、800 次无效材质写入 | **代码推导**（`useFrame` + `setState` + 材质数组） | 主要 CPU 瓶颈 | React Profiler / Chrome Performance 实测 |
| R5 | 当前场景 FPS 未实测 | **未验证** | 无法给出「改造前 30fps → 改造后 60fps」的承诺 | 配置 `GITHUB_TOKEN`，在目标机器上录 Performance |
| R6 | `history.totalCount` 在百万级 commit 仓库上的耗时/点数成本 | **未验证** | 可能导致单仓库超时或触发二级限流 | 用 `torvalds/linux`、`microsoft/vscode`、`facebook/react` 实测 |
| R7 | 二级限流的真实触发阈值与恢复时间 | **文档核实，未实测** | 批量别名查询可能被限 | 压测 900/2,000 点每分钟后观察 403/`retry-after` |
| R8 | Serverless 下模块级 `Map` 缓存不可靠 | **已知事实**（现有实现） | 冷启动重复打 GitHub | 部署到目标平台后观察缓存命中率 |
| R9 | InstancedMesh + shader 在低端集显/移动端的表现 | **未验证** | 可能达不到 60fps | 低端 Windows 笔记本 + Android 中端机实测 |
| R10 | 私有仓库/私有贡献的可见性口径 | **未验证**（依赖 token scope 与 GitHub 设置） | 可能少算或多算 commit | 用私有仓库 + 不同 token scope 验证 |
| R11 | 开发环境 `reactStrictMode: true` 会导致 effect 双跑 | **配置核实**（`next.config.js`） | 开发态请求数翻倍，容易误判 | 用 production build 统计 |
| R12 | commit 总数的口径（含 merge、只算默认分支）可能与用户预期不一致 | **产品语义风险** | 用户可能问「为什么和 GitHub 页面数字不同」 | UI 明确文案 + tooltip 解释口径 |
| R13 | 布局重排会导致空间记忆丢失（D11 选 A 的代价） | **设计取舍** | 用户可能觉得「楼乱跳」 | 用过渡动画 + 保持选中项可见来缓解 |

验证清单（按优先级）：

1. 配 `GITHUB_TOKEN`，启动 production build，记录冷/热启动请求数与 `renderer.info`。
2. 用 20 / 100 / 200 / 500 个仓库的种子数据跑布局与拾取，记录帧时间。
3. 用超大仓库测 `history.totalCount` 与 REST Link 兜底的成功率/耗时。
4. 在低端设备上验证 60fps 目标，再决定阴影与 shader 的默认档位。
5. 用两次打开同一用户，验证布局/窗户图案完全一致（确定性）。

---

## 附录 A：现状基线（实测/推导）

| 指标 | 数值 | 来源 |
|---|---|---|
| TS/TSX 文件数 | 26 | `src` 全量统计 |
| 代码行数 | 约 2,843 行 | `Get-Content` 逐文件统计 |
| `/city` 首屏 JS | 约 12.5 MB raw / 2.72 MB gzip | `.next` 产物 + Node `zlib` |
| `CityScene` chunk | 6,084.5 KB raw / 1,290.8 KB gzip | 同上 |
| `main-app.js` | 5,892.6 KB raw / 1,306.4 KB gzip | 同上 |
| `/city` 页面 chunk | 433.1 KB raw / 106.3 KB gzip | 同上 |
| 冷启动上游请求 | 5 | 三个路由代码推导 |
| 单栋楼 mesh | 24 / 44 / 64 / 44（width 1/2/3/4） | 窗户公式 + `Building.tsx` |
| 20 栋楼 mesh | 880–1,080 | 同上 |
| 待机组件渲染 | 约 1,200 次/秒 | `useFrame` + `setPulseTime` |

## 附录 B：关键代码证据

| 问题 | 位置 |
|---|---|
| 高度用 stars，不是 commit | `src/lib/data.ts:121` |
| contributions 是假公式 | `src/app/api/github/user/[username]/route.ts:85` |
| 窗户随机生成 | `src/lib/data.ts:92-110`、`:186` |
| 每帧 `setPulseTime` | `src/components/city/Building.tsx:141-161` |
| 呼吸灯材质未挂到 mesh | `src/components/city/Building.tsx:117-129` vs `:239` |
| 逐窗 mesh | `src/components/city/Building.tsx:225-245` |
| 只渲染前 10 层窗户 | `src/components/city/Building.tsx:225` |
| 未使用的实例化实现 | `src/components/city/BuildingInstanced.tsx:12-66` |
| 引用不存在函数的死代码 | `src/components/city/DynamicBuildings.tsx:6` |
| 双相机控制器 | `src/components/city/CityScene.tsx:92-101`、`CameraController.tsx:99-132` |
| 仅允许 token 本人 | `src/app/api/github/repos/[username]/route.ts:51-57`、`user/[username]/route.ts:50-56` |
| 仓库列表重复拉取 | `repos/route.ts:68`（per_page=20）、`user/route.ts:66-68`（per_page=100） |
| 位置一次算死、排序不重排 | `src/lib/data.ts:125-170`、`src/app/city/page.tsx:47-70` |
| 死代码/未引用 | `initialUsernames`、`BuildingInstanced`、`CameraFocusController`、`focusTarget` |

## 附录 C：调研来源

- [How we built the GitHub Skyline CLI extension（GitHub Blog）](https://github.blog/developer-skills/application-development/how-we-built-the-github-skyline-cli-extension-using-github/)
- [github/gh-skyline](https://github.com/github/gh-skyline)
- [gh-skyline GraphQL client](https://raw.githubusercontent.com/github/gh-skyline/main/internal/github/client.go)
- [gh-skyline STL generator](https://raw.githubusercontent.com/github/gh-skyline/main/internal/stl/generator.go)
- [Honzaap/GithubCity](https://github.com/Honzaap/GithubCity)
- [GithubCity api.js](https://raw.githubusercontent.com/Honzaap/GithubCity/main/api.js)
- [GithubCity scene.js](https://raw.githubusercontent.com/Honzaap/GithubCity/main/scene.js)
- [GithubCity 在线演示](https://honzaap.github.io/GithubCity/)
- [jasonlong/isometric-contributions](https://github.com/jasonlong/isometric-contributions)
- [isometric-contributions src/iso.js](https://raw.githubusercontent.com/jasonlong/isometric-contributions/main/src/iso.js)
- [yoshi389111/github-profile-3d-contrib](https://github.com/yoshi389111/github-profile-3d-contrib)
- [github-profile-3d-contrib 架构概览（DeepWiki）](https://deepwiki.com/yoshi389111/github-profile-3d-contrib)
- [Gource](https://gource.io/)
- [acaudwell/Gource](https://github.com/acaudwell/Gource)
- [CodeCharta](https://codecharta.com/)
- [MaibornWolff/CodeCharta](https://github.com/maibornwolff/codecharta)
- [CodeCharta visualization/package.json](https://raw.githubusercontent.com/maibornwolff/codecharta/main/visualization/package.json)
- [Software City / CodeCity 背景（BabiaXR 论文）](https://dlumbrer.github.io/presentations/articles/NEW_babiaxr%20(1).pdf)
- [GitHub REST API rate limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api)
- [GitHub GraphQL rate limits](https://docs.github.com/en/graphql/overview/rate-limits-and-query-limits-for-the-graphql-api)
- [commitscape（数据工程参考）](https://github.com/pixelactstudio/commitscape)

---

## 附录 D：一页拍板摘要

如果只开一次会，按这个顺序过：

1. **路线**：A（R3F + Instancing）→ 是否同意？
2. **高度**：默认分支 commit 总数，log 压缩，20 万封顶 → 是否同意？
3. **范围**：任意公开用户可查；首版不含私有仓库 → 是否同意？
4. **视觉**：语言分区 + treemap 街区 + shader 窗户 → 是否同意？
5. **相机**：Orbit + 点击聚焦，删除 WASD 飞行 → 是否同意？
6. **节奏**：P1 数据层先落地，P2 渲染替换，P3 视觉补齐 → 是否同意？

以上任何一项不同意，只需改对应的决策项，不影响其余设计。
