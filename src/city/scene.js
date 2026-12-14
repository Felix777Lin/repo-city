/**
 * 3D 场景装配：渲染器、相机、轨道控制、光照与阴影、拾取、渲染循环
 *
 * 浅色扁平风格：透明画布叠在 CSS 渐变背景上，平行光把楼体投到底板上，
 * 没有雾、没有发光，整体接近哑光纸面。
 *
 * 对外接口很小：
 *   new CityScene(container, { onHoverChange, onSelect })
 *   setCity({ buildings, side })
 *   dispose()
 */

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { CONFIG } from "../config.js";
import { BuildingField } from "./buildings.js";
import { CommunityPlots } from "./plots.js";
import { createGround } from "./ground.js";

export class CityScene {
  constructor(container, { onHoverChange, onSelect } = {}) {
    this.container = container;
    this.onHoverChange = onHoverChange;
    this.onSelect = onSelect;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.setClearColor(0xffffff, 0);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(
      CONFIG.camera.fov,
      container.clientWidth / Math.max(1, container.clientHeight),
      CONFIG.camera.near,
      CONFIG.camera.far
    );
    this.camera.position.set(120, 160, 120);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.screenSpacePanning = false;
    this.controls.maxPolarAngle = CONFIG.camera.maxPolarAngle;
    this.controls.minDistance = 20;
    this.controls.maxDistance = 1200;
    this.controls.target.set(0, 8, 0);
    this.controls.update();

    // 光照：环境光负责整体亮度，平行光负责投影方向
    this.ambient = new THREE.AmbientLight(
      CONFIG.scene.ambientColor,
      CONFIG.scene.ambientIntensity
    );
    this.sun = new THREE.DirectionalLight("#ffffff", CONFIG.scene.lightIntensity);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(CONFIG.scene.shadow.mapSize, CONFIG.scene.shadow.mapSize);
    this.sun.shadow.radius = CONFIG.scene.shadow.radius;
    this.sun.shadow.bias = CONFIG.scene.shadow.bias;
    this.sun.position.set(120, 200, 90);
    this.scene.add(this.ambient, this.sun, this.sun.target);

    this.field = new BuildingField();
    this.scene.add(this.field.group);

    this.plots = new CommunityPlots();
    this.scene.add(this.plots.mesh);

    this.ground = createGround();
    this.scene.add(this.ground.mesh);

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.hoveredId = null;
    this.pendingPick = false;
    this.pressInfo = null;
    this.framed = false;
    this.framedSide = 0;

    this.#bindEvents();
    this.#observeResize();
    this.renderer.setAnimationLoop(this.#render);
  }

  #bindEvents() {
    const element = this.renderer.domElement;

    this.handlePointerMove = (event) => {
      const rect = element.getBoundingClientRect();
      this.pointer.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1
      );
      this.pendingPick = true;
    };

    this.handlePointerDown = (event) => {
      this.pressInfo = { x: event.clientX, y: event.clientY, time: performance.now() };
    };

    this.handlePointerUp = (event) => {
      const press = this.pressInfo;
      this.pressInfo = null;
      if (!press) return;
      const moved = Math.hypot(event.clientX - press.x, event.clientY - press.y);
      const duration = performance.now() - press.time;
      // 拖动旋转视角时不触发「打开仓库」
      if (moved > 6 || duration > 700) return;

      const rect = element.getBoundingClientRect();
      this.pointer.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1
      );
      const building = this.#pickBuilding();
      this.onSelect?.(building);
    };

    this.handlePointerLeave = () => {
      this.pendingPick = false;
      if (this.hoveredId !== null) {
        this.hoveredId = null;
        this.field.setHover(null);
        this.onHoverChange?.(null);
      }
    };

    element.addEventListener("pointermove", this.handlePointerMove);
    element.addEventListener("pointerdown", this.handlePointerDown);
    element.addEventListener("pointerup", this.handlePointerUp);
    element.addEventListener("pointerleave", this.handlePointerLeave);
  }

  #observeResize() {
    this.resizeObserver = new ResizeObserver(() => {
      const width = this.container.clientWidth;
      const height = Math.max(1, this.container.clientHeight);
      this.renderer.setSize(width, height);
      this.camera.aspect = width / height;
      this.camera.updateProjectionMatrix();
    });
    this.resizeObserver.observe(this.container);
  }

  #pickBuilding() {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObject(this.field.mesh, false);
    const hit = hits.find((item) => item.instanceId != null);
    return hit ? this.field.getBuilding(hit.instanceId) : null;
  }

  #updateHover() {
    const building = this.#pickBuilding();
    const id = building?.id ?? null;
    if (id === this.hoveredId) return;

    this.hoveredId = id;
    this.field.setHover(id);
    this.renderer.domElement.style.cursor = id ? "pointer" : "grab";
    this.onHoverChange?.(building);
  }

  /** 根据城市规模调整底板、光照范围与楼体着色用的光方向 */
  #applySceneScale(side) {
    this.ground.setSpan(side);

    const extent = Math.max(40, side * 0.95);
    const shadowCamera = this.sun.shadow.camera;
    shadowCamera.left = -extent;
    shadowCamera.right = extent;
    shadowCamera.top = extent;
    shadowCamera.bottom = -extent;
    shadowCamera.near = 1;
    shadowCamera.far = side * 6 + 600;
    shadowCamera.updateProjectionMatrix();

    this.sun.position.set(side * 0.75 + 60, side * 1.8 + 120, side * 0.55 + 40);
    this.sun.target.position.set(0, 0, 0);
    this.sun.target.updateMatrixWorld();

    // 让楼体 shader 的漫反射方向与真实阴影方向一致
    const direction = new THREE.Vector3()
      .subVectors(this.sun.position, this.sun.target.position)
      .normalize();
    this.field.material.uniforms.uLightDir.value.copy(direction);
  }

  #frameCity(side, maxHeight) {
    // 取景同时考虑底板跨度与最高楼，机位抬高到接近俯视
    const spread = Math.max(side * CONFIG.scene.platform.margin, 60);
    const distance = Math.max(spread * 1.15, maxHeight * 2.2, 80);
    this.camera.position.set(
      distance * 0.58,
      distance * CONFIG.camera.elevation,
      distance * 0.58
    );
    this.controls.target.set(0, Math.max(4, maxHeight * 0.3), 0);
    this.controls.minDistance = Math.max(14, spread * CONFIG.camera.minDistanceFactor);
    this.controls.maxDistance = Math.max(400, spread * CONFIG.camera.maxDistanceFactor);
    this.controls.update();
  }

  /** 更新城市：社区地台、楼房、底板尺寸、阴影范围，首次有数据时自动取景 */
  setCity({ buildings, side, communities = [] }) {
    this.field.update(buildings);
    this.plots.update(communities);
    // 没有仓库时不显示空底板，避免画面里只剩一块漂浮的白色薄片
    this.ground.mesh.visible = buildings.length > 0;
    this.#applySceneScale(side);

    if (!this.framed && buildings.length > 0) {
      const maxHeight = buildings.reduce((max, building) => Math.max(max, building.height), 0);
      this.#frameCity(side, maxHeight);
      this.framed = true;
      this.framedSide = side;
    } else if (this.framed && side > this.framedSide * 1.7) {
      // 城市规模显著变大（例如从 1 个仓库加到几十个）时重新取景一次
      const maxHeight = buildings.reduce((max, building) => Math.max(max, building.height), 0);
      this.#frameCity(side, maxHeight);
      this.framedSide = side;
    } else {
      this.controls.maxDistance = Math.max(400, side * CONFIG.camera.maxDistanceFactor);
    }

    this.handlePointerLeave();
  }

  /** 切换白天 / 夜晚：只改颜色、光照与底板材质，不重建任何对象 */
  applyTheme(theme) {
    const uniforms = this.field.material.uniforms;
    uniforms.uSkyColor.value.set(theme.skyColor);
    uniforms.uGroundColor.value.set(theme.groundColor);
    uniforms.uWindowLit.value.set(theme.windowLit);
    uniforms.uWindowDim.value.set(theme.windowDim);
    uniforms.uFadeAmount.value = theme.fadeAmount;

    this.ambient.intensity = theme.ambientIntensity;
    this.sun.intensity = theme.lightIntensity;
    this.ground.setTheme(theme);
    this.plots.setColor(theme.communityColor);
  }

  #render = () => {
    this.controls.update();
    // 生长动画：每帧推进一次高度
    this.field.tick(performance.now());
    if (this.pendingPick) {
      this.pendingPick = false;
      this.#updateHover();
    }
    this.renderer.render(this.scene, this.camera);
  };

  dispose() {
    this.renderer.setAnimationLoop(null);
    this.resizeObserver.disconnect();
    const element = this.renderer.domElement;
    element.removeEventListener("pointermove", this.handlePointerMove);
    element.removeEventListener("pointerdown", this.handlePointerDown);
    element.removeEventListener("pointerup", this.handlePointerUp);
    element.removeEventListener("pointerleave", this.handlePointerLeave);
    this.controls.dispose();
    this.field.dispose();
    this.plots.dispose();
    this.ground.dispose();
    this.renderer.dispose();
    element.remove();
  }
}
