// 建筑视图模型：由 CityPayload 确定性推导，供现有渲染层消费。
// P2 换成 InstancedMesh 后，这个文件只保留数据到视觉参数的映射。

export interface BuildingData {
  id: string;
  username: string;
  avatarUrl?: string;
  repositoryName?: string;
  repositoryFullName?: string;
  language?: string;
  languageColor?: string;
  stars?: number;
  description?: string;

  /** 默认分支 commit 总数（0 表示空仓库/未知） */
  commits?: number;
  commitsCapped?: boolean;
  archived?: boolean;
  unknown?: boolean;

  // 建筑属性
  height: number; // 楼层数（commit 对数压缩）
  width: number; // 底座宽度
  depth: number; // 底座深度

  // 窗户配置（确定性）
  windowPattern: boolean[][];
  windowColor: string;

  // 位置（cell 为所在街区格点尺寸，渲染层用于避免楼体溢出）
  position: {
    x: number;
    z: number;
    cellW?: number;
    cellD?: number;
  };
}
