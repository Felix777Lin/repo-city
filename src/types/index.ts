// 建筑数据类型
export interface BuildingData {
  id: string;
  username: string;
  avatarUrl?: string;
  repositoryName?: string;  // 仓库名称
  repositoryFullName?: string;  // 完整仓库名称 (user/repo)
  language?: string;  // 编程语言
  stars?: number;  // stars 数量
  description?: string;  // 仓库描述
  
  // 建筑属性
  height: number;        // 楼层数 (基于 contributions)
  width: number;         // 底座宽度 (基于 repos)
  depth: number;          // 底座深度
  
  // 窗户配置
  windowPattern: boolean[][];  // 亮灯模式
  windowColor: string;         // 窗户颜色
  
  // 位置
  position: {
    x: number;
    z: number;
  };
}

// 用户数据类型 (GitHub API 映射)
export interface UserData {
  id: number;
  login: string;
  avatar_url: string;
  name?: string;
  bio?: string;
  public_repos: number;
  followers: number;
  following: number;
  
  // 自定义字段
  contributions: number;  // 总贡献数
  stars: number;          // 总 stars
}

// 城市配置
export interface CityConfig {
  gridSize: number;       // 城市网格大小
  blockSize: number;      // 每个建筑块大小
  streetWidth: number;    // 街道宽度
  maxBuildings: number;   // 最大建筑数
}

// 相机控制配置
export interface CameraConfig {
  initialPosition: [number, number, number];
  minDistance: number;
  maxDistance: number;
  maxPolarAngle: number;
  moveSpeed: number;
}
