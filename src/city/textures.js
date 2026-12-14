/**
 * 通用贴图工具
 *
 * 场景里只需要一张「径向渐变的柔和投影」，楼房与底板共用，避免各写一份。
 */

import * as THREE from "three";

/**
 * 生成径向渐变贴图（中心深、边缘透明）
 * @param {number} opacity 中心浓度 0..1
 */
export function createRadialShadowTexture(opacity = 0.5) {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;

  const context = canvas.getContext("2d");
  const gradient = context.createRadialGradient(
    size / 2,
    size / 2,
    0,
    size / 2,
    size / 2,
    size / 2
  );
  gradient.addColorStop(0, `rgba(15, 23, 42, ${opacity})`);
  gradient.addColorStop(0.5, `rgba(15, 23, 42, ${opacity * 0.55})`);
  gradient.addColorStop(1, "rgba(15, 23, 42, 0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
