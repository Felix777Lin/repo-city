/**
 * 底板：城市下方那块圆角悬浮平台
 *
 * 由三部分组成：
 *   1. 圆角薄板（RoundedBox）—— 承接楼体投下的软阴影
 *   2. 顶面淡网格 —— 提供刻度感，边缘用圆角遮罩裁掉
 *   3. 板下的柔和投影 —— 让平台像悬在浅色背景上
 */

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { CONFIG } from "../config.js";
import { createRadialShadowTexture } from "./textures.js";

const GRID_VERTEX = /* glsl */ `
  varying vec3 vWorld;

  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const GRID_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform vec2 uHalf;
  uniform float uRadius;
  uniform float uCell;

  varying vec3 vWorld;

  float gridLine(vec2 p, float spacing) {
    vec2 cell = abs(fract(p / spacing + 0.5) - 0.5) * spacing;
    return 1.0 - smoothstep(0.0, 0.055, min(cell.x, cell.y));
  }

  float roundedMask(vec2 p) {
    vec2 d = abs(p) - uHalf + uRadius;
    float dist = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - uRadius;
    return 1.0 - smoothstep(-1.2, 0.0, dist);
  }

  void main() {
    float mask = roundedMask(vWorld.xz);
    float lines = gridLine(vWorld.xz, uCell);
    float alpha = lines * mask * uOpacity;
    if (alpha < 0.002) discard;
    gl_FragColor = vec4(uColor, alpha);
    #include <colorspace_fragment>
  }
`;

export function createGround() {
  const { platform, gridColor, gridOpacity, dropShadowOpacity } = CONFIG.scene;
  const group = new THREE.Group();
  group.name = "platform";

  const plateMaterial = new THREE.MeshStandardMaterial({
    color: platform.color,
    roughness: 0.95,
    metalness: 0,
  });
  const plate = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), plateMaterial);
  plate.name = "platform-plate";
  plate.receiveShadow = true;

  const gridUniforms = {
    uColor: { value: new THREE.Color(gridColor) },
    uOpacity: { value: gridOpacity },
    uHalf: { value: new THREE.Vector2(1, 1) },
    uRadius: { value: platform.radius },
    uCell: { value: 12 },
  };
  const gridGeometry = new THREE.PlaneGeometry(1, 1);
  gridGeometry.rotateX(-Math.PI / 2);
  const gridMaterial = new THREE.ShaderMaterial({
    vertexShader: GRID_VERTEX,
    fragmentShader: GRID_FRAGMENT,
    uniforms: gridUniforms,
    transparent: true,
    depthWrite: false,
  });
  const grid = new THREE.Mesh(gridGeometry, gridMaterial);
  grid.position.y = 0.05;
  grid.renderOrder = 1;

  const shadowTexture = createRadialShadowTexture(0.6);
  const shadowGeometry = new THREE.PlaneGeometry(1, 1);
  shadowGeometry.rotateX(-Math.PI / 2);
  const shadowMaterial = new THREE.MeshBasicMaterial({
    map: shadowTexture,
    color: 0x0f172a,
    transparent: true,
    opacity: dropShadowOpacity,
    depthWrite: false,
  });
  const dropShadow = new THREE.Mesh(shadowGeometry, shadowMaterial);
  dropShadow.renderOrder = 0;

  group.add(dropShadow, plate, grid);

  let currentSize = 0;

  function setSpan(span) {
    const size = Math.max(40, span * platform.margin);
    if (Math.abs(size - currentSize) < 0.01) return;

    currentSize = size;
    const thickness = platform.thickness;
    // 圆角不能超过厚度的一半，否则几何会自交
    const radius = Math.min(platform.radius, size * 0.08, thickness * 0.45);

    plate.geometry.dispose();
    plate.geometry = new RoundedBoxGeometry(size, thickness, size, 4, radius);
    plate.position.y = -thickness / 2;

    grid.scale.set(size, 1, size);
    gridUniforms.uHalf.value.set(size / 2 - 0.5, size / 2 - 0.5);
    gridUniforms.uRadius.value = Math.max(0.6, radius - 0.5);

    const shadowSize = size * 1.34;
    dropShadow.scale.set(shadowSize, 1, shadowSize);
    dropShadow.position.y = -thickness - 1.4;
  }

  /** 切换主题：只改颜色与投影浓度，几何不动 */
  function setTheme(theme) {
    plateMaterial.color.set(theme.platformColor);
    gridUniforms.uColor.value.set(theme.gridColor);
    shadowMaterial.opacity = theme.dropShadowOpacity ?? CONFIG.scene.dropShadowOpacity;
  }

  function dispose() {
    plate.geometry.dispose();
    plateMaterial.dispose();
    gridGeometry.dispose();
    gridMaterial.dispose();
    shadowGeometry.dispose();
    shadowMaterial.dispose();
    shadowTexture.dispose();
  }

  return { mesh: group, setSpan, setTheme, dispose };
}
