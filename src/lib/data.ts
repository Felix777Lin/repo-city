import { BuildingData, UserData, CityConfig } from "@/types";

// 简单内存缓存
const cache = new Map<string, { data: any; timestamp: number }>();
const CACHE_DURATION = 5 * 60 * 1000; // 5分钟缓存

// 缓存辅助函数
function getCachedData<T>(key: string): T | null {
  const cached = cache.get(key);
  if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
    return cached.data as T;
  }
  return null;
}

function setCachedData<T>(key: string, data: T): void {
  cache.set(key, { data, timestamp: Date.now() });
}

// 城市配置
export const cityConfig: CityConfig = {
  gridSize: 20,        // 20x20 网格
  blockSize: 4,        // 每个建筑占 4 单位
  streetWidth: 2,      // 街道宽度 2 单位
  maxBuildings: 100,   // 最大 100 个建筑
};

// 真实 GitHub 用户名列表（初始建筑）
export const initialUsernames = [
  "torvalds",      // Linux 创始人
  "gaearon",       // React 核心开发者
  "sindresorhus",  // 开源大神
  "tj",            // Express 作者
  "defunkt",       // GitHub 联合创始人
  "mojombo",       // GitHub 联合创始人
  "pjhyett",       // GitHub 联合创始人
  "wycats",        // Rails 核心成员
  "dhh",           // Rails 创始人
  "ry",            // Node.js 创始人
];

// 编程语言颜色映射
const languageColors: Record<string, string> = {
  JavaScript: "#f7df1e",
  TypeScript: "#3178c6",
  Python: "#3776ab",
  Java: "#b07219",
  "C++": "#f34b7d",
  C: "#555555",
  "C#": "#239120",
  Go: "#00add8",
  Rust: "#dea584",
  Ruby: "#cc342d",
  PHP: "#4f5d95",
  Swift: "#fa7343",
  Kotlin: "#a97bff",
  Dart: "#00b4ab",
  Scala: "#c22d40",
  HTML: "#e34c26",
  CSS: "#563d7c",
  Vue: "#42b883",
  React: "#61dafb",
  Shell: "#89e051",
  default: "#4a90d9", // 默认颜色
};

// 获取语言对应的颜色
function getLanguageColor(language: string | null | undefined): string {
  if (!language) return languageColors.default;
  return languageColors[language] || languageColors.default;
}

// 窗户颜色映射
const windowColors: Record<string, string> = {
  JavaScript: "#ffdd44",
  TypeScript: "#60a5fa",
  Python: "#34d399",
  Java: "#f87171",
  "C++": "#f472b6",
  Go: "#22d3ee",
  Rust: "#fb923c",
  Ruby: "#f43f5e",
  default: "#ffdd44",
};

function getWindowColor(language: string | null | undefined): string {
  if (!language) return windowColors.default;
  return windowColors[language] || windowColors.default;
}

// 生成窗户亮灯模式
function generateWindowPattern(
  height: number,
  width: number,
  stars: number
): boolean[][] {
  const pattern: boolean[][] = [];
  const litProbability = Math.min(0.8, stars / 1000 + 0.3);
  
  for (let floor = 0; floor < height; floor++) {
    const row: boolean[] = [];
    for (let w = 0; w < width * 2; w++) {
      // 随机亮灯，但底层更亮
      const baseProbability = floor < 3 ? litProbability + 0.2 : litProbability;
      row.push(Math.random() < baseProbability);
    }
    pattern.push(row);
  }
  return pattern;
}

// 将仓库数据映射为建筑数据
export function mapRepoToBuilding(
  user: UserData,
  repo: any,
  index: number,
  config: CityConfig,
  sortedIndex: number = 0  // 按Stars排序后的索引
): BuildingData {
  // 计算建筑属性
  const height = Math.max(3, Math.floor((repo.stargazers_count || 0) / 10) + 3); // 基于 stars
  const width = Math.max(1, Math.min(4, Math.floor((repo.size || 0) / 1000) + 1)); // 基于仓库大小
  const depth = width;
  
  // 计算位置 - Stars越多越靠近中心
  // 使用螺旋布局，从中心向外扩散，考虑建筑尺寸和间距
  const baseSpacing = config.blockSize + config.streetWidth * 2; // 基础间距
  const buildingSize = Math.max(width, depth) * 2 + 2; // 考虑建筑实际尺寸 + 额外间距
  const totalSpacing = Math.max(baseSpacing, buildingSize);
  
  // 计算螺旋位置
  // sortedIndex 0 = 中心，然后向外螺旋
  let x: number, z: number;
  if (sortedIndex === 0) {
    // 中心位置
    x = 0;
    z = 0;
  } else {
    // 螺旋向外，每圈的间距递增
    const ring = Math.ceil((Math.sqrt(sortedIndex) - 0.5) / 2); // 第几圈
    const ringStart = (2 * ring - 1) * (2 * ring - 1); // 这圈开始的位置
    const ringSize = ring * 8; // 这圈的总位置数
    const posInRing = sortedIndex - ringStart;
    const side = Math.floor(posInRing / (ring * 2));
    const step = posInRing % (ring * 2);
    
    const distance = ring * totalSpacing; // 这圈的半径距离
    
    switch (side) {
      case 0: // 右边
        x = distance;
        z = (step - ring) * totalSpacing;
        break;
      case 1: // 上边
        x = (ring - step) * totalSpacing;
        z = distance;
        break;
      case 2: // 左边
        x = -distance;
        z = (ring - step) * totalSpacing;
        break;
      case 3: // 下边
        x = (step - ring) * totalSpacing;
        z = -distance;
        break;
      default:
        x = 0;
        z = 0;
    }
  }
  
  const language = repo.language;
  
  return {
    id: `${repo.id}`,
    username: user.login,
    avatarUrl: user.avatar_url,
    repositoryName: repo.name,
    repositoryFullName: repo.full_name,
    language,
    stars: repo.stargazers_count || 0,
    description: repo.description,
    height,
    width,
    depth,
    windowPattern: generateWindowPattern(height, width, repo.stargazers_count || 0),
    windowColor: getWindowColor(language),
    position: {
      x: x,
      z: z,
    },
  };
}

// 将用户数据映射为建筑数据（用户主建筑）
export function mapUserToBuilding(
  user: UserData,
  index: number,
  config: CityConfig
): BuildingData {
  // 计算建筑属性
  const height = Math.max(3, Math.floor(user.contributions / 100)); // 最少 3 层
  const width = Math.max(1, Math.min(4, Math.floor(user.public_repos / 10) + 1)); // 1-4 宽度
  const depth = width;
  
  // 计算位置 (网格布局)
  const gridX = index % config.gridSize;
  const gridZ = Math.floor(index / config.gridSize);
  const totalBlockSize = config.blockSize + config.streetWidth;
  
  return {
    id: `${user.login}-${user.id}`, // 使用 username + GitHub ID 确保唯一
    username: user.login,
    avatarUrl: user.avatar_url,
    repositoryName: "用户主页",
    repositoryFullName: `${user.login}/profile`,
    height,
    width,
    depth,
    windowPattern: generateWindowPattern(height, width, user.stars),
    windowColor: "#ffdd44",
    position: {
      x: gridX * totalBlockSize - (config.gridSize * totalBlockSize) / 2,
      z: gridZ * totalBlockSize - (config.gridSize * totalBlockSize) / 2,
    },
  };
}

// 获取当前用户名
export async function getCurrentUsername(): Promise<string | null> {
  try {
    const res = await fetch('/api/github/current-user');
    if (!res.ok) return null;
    const data = await res.json();
    return data.login;
  } catch {
    return null;
  }
}

// 获取初始建筑数据（加载用户的仓库）
export async function getInitialBuildings(): Promise<BuildingData[]> {
  try {
    // 获取当前用户名
    const username = await getCurrentUsername();
    if (!username) {
      console.error('无法获取当前用户名');
      return [];
    }
    
    // 获取当前用户数据
    const userData = await fetchGitHubUser(username);
    
    // 获取用户仓库列表
    const reposRes = await fetch(`/api/github/repos/${username}`);
    if (!reposRes.ok) {
      throw new Error('Failed to fetch repos');
    }
    const repos = await reposRes.json();
    
    // 按 Stars 排序（从高到低）
    const sortedRepos = [...repos].sort((a: any, b: any) => 
      (b.stargazers_count || 0) - (a.stargazers_count || 0)
    );
    
    const buildings: BuildingData[] = [];
    
    // 添加仓库建筑（最多显示前20个），按Stars排序分配位置
    sortedRepos.slice(0, 20).forEach((repo: any, index: number) => {
      const building = mapRepoToBuilding(userData, repo, index, cityConfig, index);
      buildings.push(building);
    });
    
    return buildings;
  } catch (error) {
    console.error("Failed to load initial buildings:", error);
    return [];
  }
}

// ============================================
// GitHub API 接口
// ============================================

const GITHUB_API_BASE = "https://api.github.com";

// 获取 GitHub 用户数据（带缓存）
export async function fetchGitHubUser(username: string): Promise<UserData> {
  // 检查缓存
  const cacheKey = `user:${username}`;
  const cached = getCachedData<UserData>(cacheKey);
  if (cached) {
    console.log(`使用缓存数据: ${username}`);
    return cached;
  }

  try {
    console.log(`请求 GitHub API: ${username}`);
    const res = await fetch(`/api/github/user/${username}`);
    if (!res.ok) {
      if (res.status === 403) {
        throw new Error('GitHub API 限流，请稍后再试或配置 GITHUB_TOKEN');
      }
      if (res.status === 404) {
        throw new Error(`用户 ${username} 不存在`);
      }
      throw new Error(`GitHub API 错误: ${res.status}`);
    }
    const data = await res.json();

    const mapped: UserData = {
      id: data.id,
      login: data.login,
      avatar_url: data.avatar_url,
      name: data.name ?? undefined,
      bio: data.bio ?? undefined,
      public_repos: data.public_repos ?? 0,
      followers: data.followers ?? 0,
      following: data.following ?? 0,
      contributions: data.contributions ?? 0,
      stars: data.total_stars ?? 0,
    };

    // 缓存结果
    setCachedData(cacheKey, mapped);
    return mapped;
  } catch (error) {
    // 直接抛出错误，不使用模拟数据
    throw error;
  }
}

// 动态添加仓库到城市
export async function addRepoToCity(
  repoName: string,
  existingBuildings: BuildingData[] = []
): Promise<BuildingData> {
  // 获取当前用户名
  const username = await getCurrentUsername();
  if (!username) {
    throw new Error('无法获取当前用户名');
  }
  
  // 获取用户数据
  const userData = await fetchGitHubUser(username);
  
  // 获取指定仓库信息
  const repoRes = await fetch(`/api/github/repos/${username}`);
  if (!repoRes.ok) {
    throw new Error('Failed to fetch repos');
  }
  const repos = await repoRes.json();
  
  // 查找指定仓库
  const repo = repos.find((r: any) => r.name === repoName || r.full_name === repoName);
  if (!repo) {
    throw new Error(`仓库 ${repoName} 不存在`);
  }
  
  // 计算新建筑的位置索引（放在最后）
  const sortedIndex = existingBuildings.length;
  
  return mapRepoToBuilding(userData, repo, existingBuildings.length, cityConfig, sortedIndex);
}

// 获取 GitHub 用户信息 (预留接口)
export async function fetchGitHubUserOriginal(username: string): Promise<UserData | null> {
  try {
    const response = await fetch(`${GITHUB_API_BASE}/users/${username}`, {
      headers: {
        Accept: "application/vnd.github.v3+json",
        // 后续添加: Authorization: `Bearer ${token}`
      },
    });
    
    if (!response.ok) return null;
    
    const data = await response.json();
    
    // TODO: 获取贡献数和 stars (需要额外 API 调用)
    return {
      ...data,
      contributions: data.public_repos * 50, // 临时估算
      stars: data.followers * 2, // 临时估算
    };
  } catch (error) {
    console.error("Failed to fetch GitHub user:", error);
    return null;
  }
}

// 获取用户仓库列表 (预留接口)
export async function fetchUserRepos(username: string) {
  try {
    const response = await fetch(`${GITHUB_API_BASE}/users/${username}/repos`, {
      headers: {
        Accept: "application/vnd.github.v3+json",
      },
    });
    
    if (!response.ok) return [];
    return response.json();
  } catch (error) {
    console.error("Failed to fetch user repos:", error);
    return [];
  }
}
