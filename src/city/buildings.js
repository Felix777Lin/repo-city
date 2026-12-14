/**
 * 楼房渲染：单个 InstancedMesh + 自定义 shader
 *
 * 浅色扁平风格：
 *   - 半球环境光 + 单方向漫反射，颜色接近哑光纸面
 *   - 窗户只做「楼层线」的明暗，不做霓虹发光
 *   - 活跃度通过两方面体现：颜色饱和度（旧仓库褪成灰）与窗户亮灯比例
 *
 * 为什么不用 MeshStandardMaterial：
 * 窗户需要「每个实例不同的亮灯比例」，标准材质的 emissive 是材质级 uniform，
 * 无法按实例变化；用 ShaderMaterial 可以在一次 draw call 里同时完成配色与窗户。
 */

import * as THREE from "three";
import { CONFIG } from "../config.js";

const VERTEX_SHADER = /* glsl */ `
  #include <fog_pars_vertex>

  attribute vec3 aDims;
  attribute float aLit;
  attribute float aSeed;

  varying vec3 vLocal;
  varying vec3 vNormalW;
  varying vec3 vColor;
  varying vec3 vDims;
  varying float vLit;
  varying float vSeed;

  void main() {
    vLocal = position;
    vDims = aDims;
    vLit = aLit;
    vSeed = aSeed;

    vec4 instanced = instanceMatrix * vec4(position, 1.0);
    vNormalW = normalize(mat3(instanceMatrix) * normal);

    #ifdef USE_INSTANCING_COLOR
      vColor = instanceColor;
    #else
      vColor = vec3(0.6);
    #endif

    vec4 mvPosition = modelViewMatrix * instanced;
    gl_Position = projectionMatrix * mvPosition;

    #include <fog_vertex>
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  #include <fog_pars_fragment>

  uniform vec3 uSkyColor;
  uniform vec3 uGroundColor;
  uniform vec3 uLightDir;
  uniform vec3 uWindowLit;
  uniform vec3 uWindowDim;
  uniform float uFadeAmount;
  uniform float uDesaturate;
  uniform float uLighten;

  varying vec3 vLocal;
  varying vec3 vNormalW;
  varying vec3 vColor;
  varying vec3 vDims;
  varying float vLit;
  varying float vSeed;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.31, 311.7));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  void main() {
    vec3 normalW = normalize(vNormalW);

    // 柔和的半球环境光 + 一点方向光，整体偏亮、对比低
    float hemi = normalW.y * 0.5 + 0.5;
    vec3 ambient = mix(uGroundColor, uSkyColor, hemi);
    float diffuse = max(dot(normalW, normalize(uLightDir)), 0.0);
    vec3 color = vColor * (ambient * 0.6 + diffuse * 0.45);

    // 降饱和 + 提亮：把语言色压成哑光纸面质感
    float luminance = dot(color, vec3(0.299, 0.587, 0.114));
    color = mix(color, vec3(luminance), uDesaturate);
    color = mix(color, vec3(1.0), uLighten);

    // 旧仓库褪色偏灰：pushedAt 越久越接近灰，直观表达活跃度
    color = mix(color, vec3(luminance) * 0.96 + 0.04, (1.0 - vLit) * uFadeAmount);

    // 侧面窗户：行列数按楼体尺寸推导，越大窗户越多
    float isSide = 1.0 - step(0.5, abs(normalW.y));
    vec2 uv = abs(normalW.x) > abs(normalW.z)
      ? vec2(vLocal.z + 0.5, vLocal.y + 0.5)
      : vec2(vLocal.x + 0.5, vLocal.y + 0.5);

    float cols = max(3.0, floor(vDims.x / 0.55));
    float rows = max(4.0, floor(vDims.y / 1.1));
    vec2 grid = uv * vec2(cols, rows);
    vec2 cell = floor(grid);
    vec2 frac = fract(grid);

    float win =
      step(0.16, frac.x) * step(frac.x, 0.84) *
      step(0.32, frac.y) * step(frac.y, 0.8);
    win *= isSide;

    // 暗窗：比楼体略深的凹槽，形成细密的楼层纹理
    vec3 recess = mix(color * 0.9, uWindowDim, 0.16);
    color = mix(color, recess, win * 0.5);

    // 亮窗：接近白色的暖光，活跃度越高越亮
    float rnd = hash21(cell + vec2(vSeed * 131.0, vSeed * 71.0));
    float lit = step(1.0 - vLit, rnd) * win;
    vec3 glow = mix(uWindowLit, vec3(1.0, 0.975, 0.93), 0.45);
    color = mix(color, glow, lit * (0.18 + 0.32 * vLit));

    // 屋顶略提亮，强调顶面朝向
    float isRoof = step(0.5, normalW.y);
    color = mix(color, color * 1.05 + vec3(0.02), isRoof);

    gl_FragColor = vec4(color, 1.0);

    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

const WHITE = new THREE.Color("#ffffff");

export class BuildingField {
  constructor(capacity = CONFIG.building.capacity) {
    this.capacity = capacity;
    this.buildings = [];
    this.hoveredId = null;
    this.baseColors = [];
    this.dummy = new THREE.Object3D();

    const geometry = new THREE.BoxGeometry(1, 1, 1);
    this.dims = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
    this.lit = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1);
    this.seed = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1);
    this.dims.setUsage(THREE.DynamicDrawUsage);
    this.lit.setUsage(THREE.DynamicDrawUsage);
    this.seed.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute("aDims", this.dims);
    geometry.setAttribute("aLit", this.lit);
    geometry.setAttribute("aSeed", this.seed);

    const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog]);
    uniforms.uSkyColor = { value: new THREE.Color(CONFIG.scene.skyColor) };
    uniforms.uGroundColor = { value: new THREE.Color(CONFIG.scene.groundColor) };
    uniforms.uLightDir = {
      value: new THREE.Vector3(...CONFIG.scene.lightDir).normalize(),
    };
    uniforms.uWindowLit = { value: new THREE.Color(CONFIG.colors.windowLit) };
    uniforms.uWindowDim = { value: new THREE.Color(CONFIG.colors.windowDim) };
    uniforms.uFadeAmount = { value: CONFIG.colors.fadeAmount };
    uniforms.uDesaturate = { value: CONFIG.colors.desaturate };
    uniforms.uLighten = { value: CONFIG.colors.lighten };

    this.material = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms,
      fog: true,
    });

    this.mesh = new THREE.InstancedMesh(geometry, this.material, capacity);
    this.mesh.name = "buildings";
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    // 由平行光把楼体投影到底座上（软阴影）
    this.mesh.castShadow = true;

    this.group = new THREE.Group();
    this.group.add(this.mesh);
  }

  /** 写入一批楼房（数量变化时整体重排） */
  update(buildings) {
    const count = Math.min(buildings.length, this.capacity);
    this.buildings = buildings.slice(0, count);
    this.baseColors = [];

    const footprint = CONFIG.building.footprint;
    const dimsArray = this.dims.array;
    const litArray = this.lit.array;
    const seedArray = this.seed.array;

    this.buildings.forEach((building, index) => {
      this.dummy.position.set(building.x, building.height / 2, building.z);
      this.dummy.scale.set(footprint, Math.max(0.001, building.height), footprint);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(index, this.dummy.matrix);

      const color = new THREE.Color(building.color);
      if (building.dataMissing) color.multiplyScalar(0.72);
      this.baseColors.push(color);

      dimsArray[index * 3] = footprint;
      dimsArray[index * 3 + 1] = building.height;
      dimsArray[index * 3 + 2] = footprint;
      litArray[index] = building.dataMissing ? 0 : building.lit;
      seedArray[index] = building.seed;
    });

    this.mesh.count = count;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.dims.needsUpdate = true;
    this.lit.needsUpdate = true;
    this.seed.needsUpdate = true;

    // InstancedMesh 的包围球不会随实例矩阵自动失效，拾取前必须重算，
    // 否则 raycaster 会拿旧包围球（甚至空球）直接跳过整批实例。
    this.mesh.computeBoundingSphere();
    this.mesh.computeBoundingBox();

    this.#applyColors();
  }

  setHover(id) {
    if (this.hoveredId === id) return;
    this.hoveredId = id;
    this.#applyColors();
  }

  getBuilding(instanceId) {
    if (instanceId == null) return null;
    return this.buildings[instanceId] ?? null;
  }

  #applyColors() {
    this.buildings.forEach((building, index) => {
      const color = this.baseColors[index].clone();
      if (building.id === this.hoveredId) color.lerp(WHITE, 0.5);
      this.mesh.setColorAt(index, color);
    });
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
