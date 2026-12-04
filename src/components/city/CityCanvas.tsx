"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import * as THREE from "three";
import { BuildingData } from "@/types";
import { DistrictRect } from "@/features/city/layout";
import CityBuildings from "./CityBuildings";
import Ground from "./Ground";

interface CityCanvasProps {
  buildings: BuildingData[];
  districts?: DistrictRect[];
  selectedBuildingId?: string | null;
  onBuildingHover?: (building: BuildingData | null) => void;
  onBuildingClick?: (building: BuildingData) => void;
  onGroundClick?: () => void;
  theme?: "dark" | "light";
}

interface RenderStats {
  calls: number;
  triangles: number;
  points: number;
  lines: number;
  geometries: number;
  textures: number;
}

/** 唯一的相机控制器：three 内置 OrbitControls（不依赖 drei） */
function OrbitRig({ buildings }: { buildings: BuildingData[] }) {
  const { camera, gl } = useThree();
  const controlsRef = useRef<OrbitControls | null>(null);
  const fittedRef = useRef(false);

  useEffect(() => {
    const controls = new OrbitControls(camera, gl.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = true;
    controls.enableZoom = true;
    controls.enableRotate = true;
    controls.minDistance = 10;
    controls.maxDistance = 900;
    controls.maxPolarAngle = Math.PI / 2.05;
    controls.target.set(0, 2, 0);
    controls.update();
    controlsRef.current = controls;
    return () => {
      controls.dispose();
      controlsRef.current = null;
    };
  }, [camera, gl]);

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls || fittedRef.current || buildings.length === 0) return;

    const maxHeight = buildings.reduce((max, building) => Math.max(max, building.height * 3), 0);
    const extent = buildings.reduce(
      (max, building) => Math.max(max, Math.abs(building.position.x), Math.abs(building.position.z)),
      40
    );
    const distance = Math.max(80, extent * 2.6, maxHeight * 1.7);
    camera.position.set(distance * 0.66, distance * 0.78, distance * 0.66);
    controls.target.set(0, maxHeight * 0.24, 0);
    controls.update();
    fittedRef.current = true;
  }, [buildings, camera]);

  useFrame(() => controlsRef.current?.update());
  return null;
}

/** 确定性星空（不新增材质/贴图，1 个 Points） */
function Starfield() {
  const positions = useMemo(() => {
    const count = 700;
    const array = new Float32Array(count * 3);
    let seed = 20261203;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
    for (let i = 0; i < count; i++) {
      const radius = 180 + random() * 220;
      const theta = random() * Math.PI * 2;
      const phi = Math.acos(2 * random() - 1);
      array[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      array[i * 3 + 1] = Math.abs(radius * Math.cos(phi)) * 0.6 + 10;
      array[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
    }
    return array;
  }, []);

  return (
    <points>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#9fb4ff" size={1.4} sizeAttenuation transparent opacity={0.7} />
    </points>
  );
}

/** 只上报一次 renderer.info，供实测与调试，不产生持续渲染 */
function RenderProbe({ onStats }: { onStats: (stats: RenderStats) => void }) {
  const gl = useThree((state) => state.gl);
  const frames = useRef(0);
  const reported = useRef(false);

  useFrame(() => {
    frames.current += 1;
    if (reported.current || frames.current < 8) return;
    reported.current = true;
    const stats: RenderStats = {
      calls: gl.info.render.calls,
      triangles: gl.info.render.triangles,
      points: gl.info.render.points,
      lines: gl.info.render.lines,
      geometries: gl.info.memory.geometries,
      textures: gl.info.memory.textures,
    };
    (window as unknown as { __repoCityRenderStats?: RenderStats }).__repoCityRenderStats = stats;
    onStats(stats);
  });

  return null;
}

export default function CityCanvas({
  buildings,
  districts,
  selectedBuildingId,
  onBuildingHover,
  onBuildingClick,
  onGroundClick,
  theme = "dark",
}: CityCanvasProps) {
  const background = theme === "light" ? "#f5f5f5" : "#050510";
  const [stats, setStats] = useState<RenderStats | null>(null);
  const [debug, setDebug] = useState(false);

  useEffect(() => {
    setDebug(new URLSearchParams(window.location.search).has("debug"));
  }, []);

  return (
    <>
      <Canvas
        camera={{ position: [60, 45, 60], fov: 60, near: 0.1, far: 1500 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        dpr={[1, 2]}
        shadows={false}
        style={{ width: "100%", height: "100%" }}
      >
        <color attach="background" args={[background]} />
        <fog attach="fog" args={[background, 110, 380]} />

        {/* 夜景：环境光/方向光压暗，窗户发光由建筑着色器负责 */}
        <ambientLight intensity={0.32} />
        <directionalLight position={[80, 120, 60]} intensity={0.45} />

        <CityBuildings
          buildings={buildings}
          selectedBuildingId={selectedBuildingId}
          onHover={onBuildingHover}
          onClick={onBuildingClick}
        />
        <Ground districts={districts} onClick={onGroundClick} />
        {theme === "dark" && <Starfield />}

        <OrbitRig buildings={buildings} />
        <RenderProbe onStats={setStats} />
      </Canvas>

      {debug && stats && (
        <div
          className="fixed bottom-16 right-4 z-50 px-3 py-2 rounded-lg bg-black/70 text-[11px] text-emerald-300 font-mono border border-emerald-500/30"
          data-render-calls={stats.calls}
          data-render-triangles={stats.triangles}
          data-render-geometries={stats.geometries}
        >
          draw calls: {stats.calls}
          <br />
          triangles: {stats.triangles}
          <br />
          points: {stats.points} · lines: {stats.lines}
          <br />
          geometries: {stats.geometries} · textures: {stats.textures}
        </div>
      )}
    </>
  );
}
