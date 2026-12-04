"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { DistrictRect } from "@/features/city/layout";

interface GroundProps {
  districts?: DistrictRect[];
  onClick?: () => void;
}

const MAX_DISTRICTS = 12;
const TRANSITION_DURATION = 0.3;

const VERTEX_SHADER = `
  varying vec3 vWorld;
  #include <fog_pars_vertex>

  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorld = worldPosition.xyz;
    vec4 mvPosition = viewMatrix * worldPosition;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const FRAGMENT_SHADER = `
  uniform vec3 uBaseColor;
  uniform vec3 uGridColor;
  uniform vec4 uDistrictRects[${MAX_DISTRICTS}];
  uniform vec3 uDistrictColors[${MAX_DISTRICTS}];
  uniform int uDistrictCount;

  varying vec3 vWorld;
  #include <fog_pars_fragment>

  float gridMask(vec2 p) {
    vec2 cell = abs(fract(p / 20.0 + 0.5) - 0.5) * 20.0;
    float dist = min(cell.x, cell.y);
    return 1.0 - smoothstep(0.0, 0.45, dist);
  }

  void main() {
    float radius = length(vWorld.xz);
    vec3 color = mix(uBaseColor * 1.45, uBaseColor, smoothstep(10.0, 190.0, radius));
    float inDistrict = 0.0;

    for (int i = 0; i < ${MAX_DISTRICTS}; i++) {
      if (i >= uDistrictCount) break;
      vec4 rect = uDistrictRects[i];
      vec2 halfSize = rect.zw * 0.5;
      vec2 delta = abs(vWorld.xz - rect.xy) - halfSize;
      float signedDist = max(delta.x, delta.y);

      if (signedDist < 0.0) {
        inDistrict = 1.0;
        vec3 tint = uDistrictColors[i];
        color = mix(color, tint * 0.42 + vec3(0.012, 0.014, 0.03), 0.72);
        float edge = smoothstep(-1.1, -0.15, signedDist);
        color = mix(color, tint * 1.25, edge * 0.9);
      }
    }

    // 街区外保留简单的街道网格（道路 = 街区之间的地面）
    float grid = gridMask(vWorld.xz);
    color += uGridColor * grid * (1.0 - inDistrict) * 0.55;

    gl_FragColor = vec4(color, 1.0);
    #include <fog_fragment>
    #include <colorspace_fragment>
  }
`;

interface RectState {
  x: number;
  z: number;
  w: number;
  d: number;
}

export default function Ground({ districts = [], onClick }: GroundProps) {
  const currentRef = useRef(new Map<string, RectState>());
  const fromRef = useRef(new Map<string, RectState>());
  const targetsRef = useRef<DistrictRect[]>([]);
  const transitionStart = useRef(0);
  const active = useRef(false);

  const uniforms = useMemo(() => {
    const fog = THREE.UniformsUtils.clone(THREE.UniformsLib.fog);
    return {
      ...fog,
      uBaseColor: { value: new THREE.Color("#0b0b1c") },
      uGridColor: { value: new THREE.Color("#27305a") },
      uDistrictRects: {
        value: Array.from({ length: MAX_DISTRICTS }, () => new THREE.Vector4()),
      },
      uDistrictColors: {
        value: Array.from({ length: MAX_DISTRICTS }, () => new THREE.Color("#000000")),
      },
      uDistrictCount: { value: 0 },
    };
  }, []);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: VERTEX_SHADER,
        fragmentShader: FRAGMENT_SHADER,
        uniforms,
        fog: true,
      }),
    [uniforms]
  );

  useLayoutEffect(() => {
    const visible = districts.slice(0, MAX_DISTRICTS);
    targetsRef.current = visible;
    const fromMap = new Map<string, RectState>();
    visible.forEach((district) => {
      const current = currentRef.current.get(district.key);
      fromMap.set(
        district.key,
        current
          ? { ...current }
          : { x: district.x, z: district.z, w: 0, d: 0 }
      );
    });
    fromRef.current = fromMap;
    uniforms.uDistrictCount.value = visible.length;
    visible.forEach((district, index) => {
      uniforms.uDistrictColors.value[index].set(district.color);
    });
    transitionStart.current = performance.now() / 1000;
    active.current = true;
  }, [districts, uniforms]);

  useFrame(() => {
    if (!active.current) return;
    const elapsed = performance.now() / 1000 - transitionStart.current;
    const t = Math.min(1, elapsed / TRANSITION_DURATION);
    const eased = t * t * (3 - 2 * t);

    targetsRef.current.forEach((district, index) => {
      const from = fromRef.current.get(district.key);
      if (!from) return;
      const x = from.x + (district.x - from.x) * eased;
      const z = from.z + (district.z - from.z) * eased;
      const w = from.w + (district.width - from.w) * eased;
      const d = from.d + (district.depth - from.d) * eased;
      currentRef.current.set(district.key, { x, z, w, d });
      uniforms.uDistrictRects.value[index].set(x, z, w, d);
    });

    if (t >= 1) active.current = false;
  });

  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, -0.12, 0]}
      onClick={(event) => {
        event.stopPropagation();
        onClick?.();
      }}
    >
      <planeGeometry args={[600, 600]} />
      <primitive object={material} attach="material" />
    </mesh>
  );
}
