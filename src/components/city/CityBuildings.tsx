"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { ThreeEvent, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { BuildingData } from "@/types";
import { clamp, hash32, hslToHex, litRatioFromStars } from "@/features/city/metrics";
import { getLanguageColor } from "@/lib/languageColors";

interface CityBuildingsProps {
  buildings: BuildingData[];
  selectedBuildingId?: string | null;
  onHover?: (building: BuildingData | null) => void;
  onClick?: (building: BuildingData) => void;
}

interface BuildingTarget {
  x: number;
  z: number;
  width: number;
  height: number;
  depth: number;
  lit: number;
  color: THREE.Color;
}

/** 可复用的实例槽位：布局变化时从 from 插值到 to，而不是重新挂载 */
interface Slot {
  id: string | null;
  assigned: boolean;
  removing: boolean;
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  fx: number;
  fz: number;
  fw: number;
  fh: number;
  fd: number;
  tx: number;
  tz: number;
  tw: number;
  th: number;
  td: number;
  lit: number;
  targetLit: number;
  color: THREE.Color;
}

const CAPACITY = 512;
const TRANSITION_DURATION = 0.3;
const WHITE = new THREE.Color("#ffffff");

const VERTEX_SHADER = `
  attribute vec3 aDims;
  attribute float aLit;

  varying vec3 vLocal;
  varying vec3 vNormalW;
  varying vec3 vColor;
  varying vec3 vDims;
  varying float vLit;

  void main() {
    vLocal = position;
    vDims = aDims;
    vLit = aLit;

    vec4 local = vec4(position, 1.0);
    mat3 normalMatrix3 = mat3(1.0);

    #ifdef USE_INSTANCING
      local = instanceMatrix * local;
      normalMatrix3 = mat3(instanceMatrix);
    #endif

    #ifdef USE_INSTANCING_COLOR
      vColor = instanceColor;
    #else
      vColor = vec3(0.6);
    #endif

    vNormalW = normalize(normalMatrix3 * normal);
    gl_Position = projectionMatrix * modelViewMatrix * local;
  }
`;

const FRAGMENT_SHADER = `
  uniform float uTime;
  uniform vec3 uLightDir;
  uniform vec3 uAmbient;
  uniform vec3 uWindowColor;

  varying vec3 vLocal;
  varying vec3 vNormalW;
  varying vec3 vColor;
  varying vec3 vDims;
  varying float vLit;

  float hash21(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  void main() {
    vec3 normalW = normalize(vNormalW);
    float diffuse = max(dot(normalW, normalize(uLightDir)), 0.0);
    // 夜景：主体偏暗，窗户发光更突出
    vec3 color = vColor * (uAmbient + diffuse * 0.55) * 1.25;

    if (abs(normalW.y) < 0.5) {
      vec2 uv = abs(normalW.x) > abs(normalW.z)
        ? vec2(vLocal.z + 0.5, vLocal.y + 0.5)
        : vec2(vLocal.x + 0.5, vLocal.y + 0.5);

      float cols = max(2.0, floor(vDims.x * 1.2));
      float rows = max(1.0, floor(vDims.y * 0.8));
      vec2 gridUv = uv * vec2(cols, rows);
      vec2 cell = floor(gridUv);
      vec2 cellUv = fract(gridUv);

      float windowMask =
        step(0.18, cellUv.x) * step(cellUv.x, 0.82) *
        step(0.22, cellUv.y) * step(cellUv.y, 0.78);

      float rnd = hash21(cell + vec2(vDims.x, vDims.z));
      float lit = step(1.0 - vLit, rnd);
      float breathe = 0.8 + 0.2 * sin(uTime * 1.6 + rnd * 6.2831);
      color = mix(color, uWindowColor * breathe, windowMask * lit);
    }

    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

function emptySlot(): Slot {
  return {
    id: null,
    assigned: false,
    removing: false,
    x: 0,
    z: 0,
    w: 0,
    h: 0,
    d: 0,
    fx: 0,
    fz: 0,
    fw: 0,
    fh: 0,
    fd: 0,
    tx: 0,
    tz: 0,
    tw: 0,
    th: 0,
    td: 0,
    lit: 0,
    targetLit: 0,
    color: new THREE.Color("#ffffff"),
  };
}

function resolveColor(building: BuildingData): THREE.Color {
  let base: THREE.Color;
  if (building.languageColor) {
    base = new THREE.Color(building.languageColor);
  } else if (building.language) {
    base = new THREE.Color(getLanguageColor(building.language));
  } else {
    const hue = hash32(building.id) % 360;
    base = new THREE.Color(hslToHex(hue, 55, 45));
  }

  const color = base.clone();
  if (building.archived) color.lerp(new THREE.Color("#6b7280"), 0.7);
  if (building.unknown) color.multiplyScalar(0.6);
  return color;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export default function CityBuildings({
  buildings,
  selectedBuildingId,
  onHover,
  onClick,
}: CityBuildingsProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const materialRef = useRef<THREE.ShaderMaterial | null>(null);
  const hoveredId = useRef<string | null>(null);
  const transitioning = useRef(false);
  const transitionStart = useRef(0);
  const debugRef = useRef<boolean | null>(null);
  const slotsRef = useRef<Slot[] | null>(null);
  if (slotsRef.current === null) {
    slotsRef.current = Array.from({ length: CAPACITY }, emptySlot);
  }
  const slots = slotsRef.current;
  const slotById = useRef(new Map<string, number>());
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const buildingById = useMemo(() => {
    const map = new Map<string, BuildingData>();
    buildings.forEach((building) => map.set(building.id, building));
    return map;
  }, [buildings]);

  const geometry = useMemo(() => {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    geo.setAttribute("aDims", new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY * 3), 3));
    geo.setAttribute("aLit", new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY), 1));
    geo.computeBoundingSphere();
    return geo;
  }, []);

  const material = useMemo(() => {
    const shader = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uLightDir: { value: new THREE.Vector3(0.6, 0.85, 0.4).normalize() },
        uAmbient: { value: new THREE.Color("#6f7a99") },
        uWindowColor: { value: new THREE.Color("#ffe39a") },
      },
    });
    materialRef.current = shader;
    return shader;
  }, []);

  const targets = useMemo<BuildingTarget[]>(() => {
    return buildings.map((building) => {
      const baseWidth = Math.max(1, building.width * 2);
      const cellW = building.position.cellW ?? Number.POSITIVE_INFINITY;
      const cellD = building.position.cellD ?? Number.POSITIVE_INFINITY;
      const width = Math.max(1, Math.min(baseWidth, cellW * 0.72, cellD * 0.72));
      return {
        x: building.position.x,
        z: building.position.z,
        width,
        height: Math.max(0.8, building.height * 3),
        depth: width,
        lit: litRatioFromStars(building.stars ?? 0),
        color: resolveColor(building),
      };
    });
  }, [buildings]);

  const dimsAttr = geometry.getAttribute("aDims") as THREE.InstancedBufferAttribute;
  const litAttr = geometry.getAttribute("aLit") as THREE.InstancedBufferAttribute;

  const writeSlot = (slot: Slot, index: number) => {
    dummy.position.set(slot.x, Math.max(0.001, slot.h) / 2, slot.z);
    dummy.scale.set(slot.w, Math.max(0.001, slot.h), slot.d);
    dummy.updateMatrix();
    meshRef.current?.setMatrixAt(index, dummy.matrix);
    dimsAttr.array[index * 3] = slot.w;
    dimsAttr.array[index * 3 + 1] = Math.max(0.001, slot.h);
    dimsAttr.array[index * 3 + 2] = slot.d;
    litAttr.array[index] = slot.lit;
  };

  const applyColors = () => {
    const mesh = meshRef.current;
    if (!mesh) return;
    slots.forEach((slot, index) => {
      if (!slot.assigned) return;
      const color = slot.color.clone();
      if (selectedBuildingId && slot.id === selectedBuildingId) color.lerp(WHITE, 0.55);
      else if (hoveredId.current && slot.id === hoveredId.current) color.lerp(WHITE, 0.32);
      mesh.setColorAt(index, color);
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };

  useLayoutEffect(() => {
    if (!meshRef.current) return;
    const now = performance.now() / 1000;
    const seen = new Set<string>();

    buildings.forEach((building, targetIndex) => {
      const target = targets[targetIndex];
      seen.add(building.id);
      let slotIndex = slotById.current.get(building.id);
      let slot = slotIndex !== undefined ? slots[slotIndex] : undefined;

      if (!slot || !slot.assigned) {
        const freeIndex = slots.findIndex((candidate) => !candidate.assigned);
        if (freeIndex < 0) return;
        slotIndex = freeIndex;
        slot = slots[freeIndex];
        slotById.current.set(building.id, freeIndex);
        slot.id = building.id;
        slot.assigned = true;
        slot.removing = false;
        slot.lit = target.lit;
        // 新楼从地面长出来
        slot.x = target.x;
        slot.z = target.z;
        slot.w = target.width;
        slot.h = 0.001;
        slot.d = target.depth;
      } else {
        slot.removing = false;
      }

      slot.fx = slot.x;
      slot.fz = slot.z;
      slot.fw = slot.w;
      slot.fh = slot.h;
      slot.fd = slot.d;
      slot.tx = target.x;
      slot.tz = target.z;
      slot.tw = target.width;
      slot.th = target.height;
      slot.td = target.depth;
      slot.targetLit = target.lit;
      slot.color.copy(target.color);
    });

    // 被过滤掉的实例：缩到地面后释放槽位
    slots.forEach((slot) => {
      if (!slot.assigned || slot.removing || !slot.id || seen.has(slot.id)) return;
      slot.fx = slot.x;
      slot.fz = slot.z;
      slot.fw = slot.w;
      slot.fh = slot.h;
      slot.fd = slot.d;
      slot.tx = slot.x;
      slot.tz = slot.z;
      slot.tw = slot.w;
      slot.th = 0.001;
      slot.td = slot.d;
      slot.removing = true;
    });

    transitionStart.current = now;
    transitioning.current = true;

    const mesh = meshRef.current;
    let count = 0;
    slots.forEach((slot, index) => {
      if (!slot.assigned) return;
      writeSlot(slot, index);
      count = index + 1;
    });
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
    dimsAttr.needsUpdate = true;
    litAttr.needsUpdate = true;

    applyColors();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buildings, targets]);

  useLayoutEffect(() => {
    applyColors();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedBuildingId, targets]);

  useFrame((state) => {
    const mesh = meshRef.current;
    const shader = materialRef.current;
    if (!mesh) return;
    if (shader) shader.uniforms.uTime.value = state.clock.elapsedTime;
    if (!transitioning.current) return;

    const elapsed = performance.now() / 1000 - transitionStart.current;
    const t = clamp(elapsed / TRANSITION_DURATION, 0, 1);
    const eased = t * t * (3 - 2 * t);

    slots.forEach((slot, index) => {
      if (!slot.assigned) return;

      slot.x = lerp(slot.fx, slot.tx, eased);
      slot.z = lerp(slot.fz, slot.tz, eased);
      slot.w = lerp(slot.fw, slot.tw, eased);
      slot.h = Math.max(0.001, lerp(slot.fh, slot.th, eased));
      slot.d = lerp(slot.fd, slot.td, eased);
      slot.lit = slot.targetLit;
      writeSlot(slot, index);

      if (t >= 1 && slot.removing) {
        slot.assigned = false;
        slot.removing = false;
        slot.id = null;
        if (slotById.current.size > 0) {
          let removedId: string | null = null;
          slotById.current.forEach((slotIndex, id) => {
            if (slotIndex === index) removedId = id;
          });
          if (removedId) slotById.current.delete(removedId);
        }
      }
    });

    let finalCount = 0;
    slots.forEach((slot, index) => {
      if (slot.assigned) finalCount = index + 1;
    });
    mesh.count = finalCount;
    mesh.instanceMatrix.needsUpdate = true;
    dimsAttr.needsUpdate = true;
    litAttr.needsUpdate = true;

    if (debugRef.current === null) {
      debugRef.current =
        typeof window !== "undefined" &&
        new URLSearchParams(window.location.search).has("debug");
    }
    if (debugRef.current && typeof window !== "undefined") {
      (
        window as unknown as {
          __repoCityTransition?: {
            t: number;
            slots: { id: string | null; x: number; z: number; h: number }[];
          };
        }
      ).__repoCityTransition = {
        t,
        slots: slots
          .filter((slot) => slot.assigned)
          .slice(0, 16)
          .map((slot) => ({ id: slot.id, x: slot.x, z: slot.z, h: slot.h })),
      };
    }

    if (t >= 1) transitioning.current = false;
  });

  const handlePointerMove = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    const index = event.instanceId;
    const slot = index != null ? slots[index] : undefined;
    const id = slot?.assigned ? slot.id : null;
    if (id === hoveredId.current) return;
    hoveredId.current = id;
    applyColors();
    onHover?.(id ? buildingById.get(id) ?? null : null);
  };

  const handlePointerOut = () => {
    if (hoveredId.current === null) return;
    hoveredId.current = null;
    applyColors();
    onHover?.(null);
  };

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    const index = event.instanceId;
    const slot = index != null ? slots[index] : undefined;
    const building = slot?.id ? buildingById.get(slot.id) : null;
    if (building) onClick?.(building);
  };

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, CAPACITY]}
      onPointerMove={handlePointerMove}
      onPointerOut={handlePointerOut}
      onClick={handleClick}
      frustumCulled={false}
    />
  );
}
