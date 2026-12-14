/**
 * GitRepoCity 全局配置
 *
 * 指标映射、配色、网格排布、场景氛围都在这个文件里调整，改完刷新页面即可生效。
 * 当前视觉风格：浅色扁平（近白渐变背景、圆角悬浮底板、哑光楼体、柔和投影）。
 */

export const CONFIG = {
  /** GitHub 数据请求 */
  github: {
    endpoint: "https://api.github.com/graphql",
    /** 单次 GraphQL 请求里放的仓库别名数量，过大容易触发复杂度限制 */
    batchSize: 40,
    /** 缓存有效期：超过这个时间的仓库在「刷新全部」时才重新拉取（手动刷新不受限） */
    cacheTtlMs: 6 * 60 * 60 * 1000,
    requestTimeoutMs: 20000,
  },

  /** 楼房本体：高度由 commit 数决定，底面固定 */
  building: {
    /** 实例化渲染的容量上限，超过后多余仓库不建楼 */
    capacity: 1024,
    /** 底面边长（世界单位，正方形），需求要求固定大小 */
    footprint: 4.6,
    /** 楼高范围（世界单位） */
    heightMin: 3,
    heightMax: 58,
    /** commit 数封顶，避免超大仓库把比例尺拉爆 */
    commitCap: 200000,
    /** 高度归一化的参考下限：commit 数小于它时仍按它计算，避免小仓库之间差异过大 */
    referenceMin: 1000,
    /**
     * 高度曲线指数：先做 log1p 压缩，再取幂放大差距。
     * 1.0 = 纯对数（差距最平缓），1.7 左右天际线层次更明显。
     */
    curveExponent: 1.7,
    /** 生长动画时长（毫秒）：0 表示关闭动画 */
    growMs: 760,
    /** 相邻楼房的起建间隔（毫秒），形成错落生长的观感 */
    staggerMs: 18,
    /** 错落延迟的上限（毫秒），仓库很多时避免最后一栋等太久 */
    staggerMaxMs: 480,
  },

  /** 活跃度：由 pushedAt 距今时间决定，指数衰减 */
  glow: {
    /** 半衰期（天）：距今多久亮度衰减一半 */
    halfLifeDays: 90,
    /** 最暗 / 最亮比例，避免全部熄灭或全部点亮 */
    min: 0.08,
    max: 0.95,
  },

  /** 棋盘网格：楼房按行优先顺延排列 */
  grid: {
    /** 相邻楼体之间的间隙（世界单位），越大城市越松散 */
    gap: 8,
  },

  /** 配色：主语言颜色优先用 GitHub linguist 返回值，这里只做兜底 */
  colors: {
    /** 无语言时的兜底色板（浅色风格用低饱和色），按仓库 id 哈希稳定取色 */
    fallback: [
      "#8fbcd4",
      "#a3c9a8",
      "#e0b4a4",
      "#c9b6d8",
      "#e6c98f",
      "#9fb8d8",
      "#b8d0c0",
      "#d8b8b8",
      "#aec6d6",
      "#c8c8a8",
    ],
    /** 亮灯窗户颜色（浅色场景里表现为偏白的暖光） */
    windowLit: "#ffffff",
    /** 暗窗颜色，用来做楼层线的凹陷感 */
    windowDim: "#9aa6b8",
    /** 活跃度越高颜色越接近原色，旧仓库褪成灰 */
    fadeAmount: 0.6,
    /** 楼体降饱和比例，让语言色更接近参考图的哑光质感 */
    desaturate: 0.24,
    /** 楼体提亮比例 */
    lighten: 0.1,
  },

  /** 场景氛围：环境光、平行光与悬浮底板 */
  scene: {
    /** 半球环境光的天空色 / 地面反射色 */
    skyColor: "#ffffff",
    groundColor: "#cdd6e2",
    /** 平行光方向（会被归一化） */
    lightDir: [0.55, 1.0, 0.42],
    ambientColor: "#ffffff",
    ambientIntensity: 1.7,
    lightIntensity: 2.4,
    /** 软阴影 */
    shadow: {
      mapSize: 2048,
      radius: 3,
      bias: -0.0006,
    },
    /** 城市下方的圆角悬浮底板 */
    platform: {
      /** 底板边长 = 城市边长 × 该系数（越大留白越多，接近参考图的比例） */
      margin: 1.85,
      thickness: 3.2,
      /** 圆角半径（世界单位） */
      radius: 8,
      color: "#fbfcfe",
    },
    /** 底板顶面那层淡淡的网格 */
    gridColor: "#c3cede",
    gridOpacity: 0.6,
    /** 底板投影浓度 */
    dropShadowOpacity: 0.22,
  },

  /** 相机与轨道控制 */
  camera: {
    fov: 46,
    near: 0.5,
    far: 8000,
    /** 初始视角距离 = 城市边长 × 该系数 */
    distanceFactor: 1.45,
    minDistanceFactor: 0.12,
    maxDistanceFactor: 4,
    /** 机位高度系数：越大越接近俯视 */
    elevation: 1.08,
    /** 限制俯仰角，避免钻到底板以下 */
    maxPolarAngle: Math.PI * 0.47,
  },

  /**
   * 白天 / 夜晚主题
   *
   * 只改三处：界面 CSS 变量（见 style.css 的 :root[data-theme]）、场景光照、
   * 楼体 shader 的窗光颜色。切换不重建场景，也不加载任何额外资源。
   */
  themes: {
    day: {
      key: "day",
      label: "白天",
      scene: {
        skyColor: "#ffffff",
        groundColor: "#cdd6e2",
        ambientIntensity: 1.7,
        lightIntensity: 2.4,
        platformColor: "#fbfcfe",
        gridColor: "#c3cede",
        dropShadowOpacity: 0.22,
        windowLit: "#ffffff",
        windowDim: "#9aa6b8",
        fadeAmount: 0.6,
      },
    },
    night: {
      key: "night",
      label: "夜晚",
      scene: {
        skyColor: "#55658a",
        groundColor: "#141c2c",
        ambientIntensity: 0.95,
        lightIntensity: 0.85,
        platformColor: "#232e46",
        gridColor: "#3d4c6b",
        dropShadowOpacity: 0.4,
        windowLit: "#ffe7b3",
        windowDim: "#151d2c",
        fadeAmount: 0.45,
      },
    },
  },
};
