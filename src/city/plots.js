/**
 * 社区地台
 *
 * 每个仓库脚下一块浅色圆角薄板，把「一个仓库 = 一个社区」这件事画出来；
 * 楼体投下的阴影落在自己社区的地台上，社区之间由底板网格留出街道。
 */

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { CONFIG } from "../config.js";

export class CommunityPlots {
  constructor(capacity = CONFIG.building.capacity) {
    this.capacity = capacity;
    this.dummy = new THREE.Object3D();

    const geometry = new RoundedBoxGeometry(1, 1, 1, 2, 0.06);
    this.material = new THREE.MeshStandardMaterial({
      color: CONFIG.themes.day.scene.communityColor,
      roughness: 0.96,
      metalness: 0,
    });

    this.mesh = new THREE.InstancedMesh(geometry, this.material, capacity);
    this.mesh.name = "communities";
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
  }

  update(communities) {
    const count = Math.min(communities.length, this.capacity);
    const thickness = CONFIG.community.plateThickness;

    for (let index = 0; index < count; index += 1) {
      const community = communities[index];
      this.dummy.position.set(community.x, thickness / 2, community.z);
      this.dummy.scale.set(community.side, thickness, community.side);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(index, this.dummy.matrix);
    }

    this.mesh.count = count;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.visible = count > 0;
  }

  setColor(color) {
    if (color) this.material.color.set(color);
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
