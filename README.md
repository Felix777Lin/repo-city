<h1 align="center">🏙️ Repo City</h1>

<p align="center">
  <strong>把一个 GitHub 用户/组织的仓库组合，渲染成一座 3D 城市</strong>
</p>

---

## 数据口径

| 视觉通道 | 数据来源 | 规则 |
|---|---|---|
| 建筑高度 | 默认分支可达 commit 总数 | `log1p` 压缩，20 万 commit 封顶并标记 `capped` |
| 建筑底面积 | 仓库大小 `diskUsage`（KB） | 按用户仓库 P95 归一化 |
| 建筑颜色 | 主语言（GitHub linguist 颜色） | 无语言时用仓库名哈希生成稳定色相 |
| 窗户亮度 | stars + 活跃度 | 只影响窗户，不影响高度 |

- Fork 仓库不计入城市；Archived 仓库保留但灰显；空仓库（0 commit）不建楼。
- 所有视觉参数由 `CityPayload` 确定性推导，没有 `Math.random()`。
- 静态快照只包含公开仓库；私有仓库需用自己的 token 实时刷新（同一套渲染）。

## 架构（纯前端优先）

```
浏览器
 ├─ 默认：GET /cities/<login>.json（同源静态快照，0 次 GitHub 请求）
 └─ 可选：localStorage 中的 token → 直连 api.github.com/graphql 实时刷新
```

- 没有 BFF、没有服务端缓存、没有服务端 token。
- 快照由 GitHub Actions 或本地脚本预生成并提交到 `public/cities/`。
- token 只保存在浏览器 localStorage，只发送到 `api.github.com`。

## 快速开始

```bash
npm install
npm run dev
```

打开 [http://localhost:3000](http://localhost:3000)，进入城市场景后选择已预生成的城市。

## 生成城市快照

```bash
# 有 token：全量生成 scripts/cities.json 里的所有用户
CITY_GITHUB_TOKEN=ghp_xxx npm run generate:cities

# 无 token：匿名 REST（60 次/小时），默认每城最多 10 个仓库
npm run generate:cities

# 只生成一个用户
npm run generate:city -- --login octocat --max-repos 10
```

- 名单：`scripts/cities.json`
- 产物：`public/cities/index.json` + `public/cities/<login>.json`（需提交进仓库）
- CI：`.github/workflows/generate-cities.yml` 每天定时刷新；优先读取仓库 Secret `CITY_GITHUB_TOKEN`，没有则回退 `GITHUB_TOKEN`
- 配置 `CITY_GITHUB_TOKEN` 时，同一用户两次生成之间会按 `pushedAt` 复用未变化的 commit 值（7 天），减少配额消耗。

## 可选：用自己的 token 实时刷新

1. 在 [GitHub Settings → Tokens](https://github.com/settings/tokens) 创建 token：仅公开数据用 `public_repo`，含私有仓库用 `repo`。
2. 在城市页左下角填入 token。
3. 搜索任意 GitHub 用户名，或点击“刷新数据”。

100 个仓库以内只发 1 次 GraphQL 请求；token 不会写入 Cookie，也不会发送到 GitHub 之外的地址。

## 限制

- 没有 token 时，只能查看 `public/cities/index.json` 名单内已预生成的城市。
- 匿名预生成受 GitHub 60 次/小时限制，适合小批量；全量名单请配置 token。
- 静态快照的新鲜度取决于 Actions 的定时任务或本地重新生成。

## 目录结构

```
repo-city/
├── .github/workflows/generate-cities.yml  # 定时生成快照
├── public/cities/                        # 预生成 JSON（index + 每城一份）
├── scripts/
│   ├── cities.json                       # 预生成名单
│   └── generate-city.ts                  # 生成脚本（GraphQL / REST 兜底）
├── src/
│   ├── app/city/page.tsx                 # 城市页（静态快照 + 可选实时刷新）
│   ├── components/city/                  # 3D 场景（单个 InstancedMesh，4 draw calls）
│   ├── components/ui/                    # 搜索、详情、TokenPanel 等
│   ├── features/city/
│   │   ├── metrics.ts                    # commit→高度、size→底面、语言→颜色
│   │   ├── layout.ts                     # 确定性布局
│   │   ├── view-model.ts                 # CityPayload → BuildingData
│   │   ├── static-source.ts              # 读 public/cities/*.json
│   │   ├── live-source.ts                # 浏览器直连 GraphQL
│   │   ├── token-store.ts                # localStorage token
│   │   └── useCity.ts                    # 页面唯一数据 hook
│   ├── lib/
│   │   ├── contracts/city.ts             # CityPayload / RepoMetric / CityIndex
│   │   ├── city/build-payload.ts         # 聚合、cap、排序、seed
│   │   ├── github/city-query.ts          # GraphQL 查询与映射
│   │   ├── github/rest.ts                # REST Link 兜底
│   │   ├── github/limiter.ts             # 并发 / 退避 / 熔断
│   │   └── languageColors.ts
│   └── types/index.ts                    # BuildingData 视图模型
└── public/
```

## License

MIT
