"use client";

import { Canvas } from "@react-three/fiber";
import { OrbitControls, Stars } from "@react-three/drei";
import { Suspense } from "react";
import Ground from "./Ground";
import Buildings from "./Buildings";
import CameraController from "./CameraController";
import CameraFocusController from "./CameraFocusController";
import { BuildingData } from "@/types";

interface CitySceneProps {
  buildings: BuildingData[];
  newBuildingIds: Set<string>;
  onBuildingHover?: (building: BuildingData | null) => void;
  onBuildingClick?: (building: BuildingData) => void;
  onGroundClick?: () => void;
  selectedBuildingId?: string | null;
  focusTarget?: { x: number; y: number; z: number } | null;
  theme?: "dark" | "light";
  onMouseMove?: (position: { x: number; y: number } | null) => void;
}

export default function CityScene({ 
  buildings, 
  newBuildingIds, 
  onBuildingHover, 
  onBuildingClick,
  onGroundClick,
  selectedBuildingId,
  focusTarget,
  theme = "dark",
  onMouseMove
}: CitySceneProps) {
  const background = theme === "light" ? "#f5f5f5" : "#0a0a1a";
  const fogColor = background;

  return (
    <Canvas
      camera={{
        position: [50, 40, 50],
        fov: 60,
        near: 0.1,
        far: 1000,
      }}
      shadows
      gl={{ antialias: false }}
      onPointerMove={(e) => {
        if (onMouseMove) {
          onMouseMove({ x: e.clientX, y: e.clientY });
        }
      }}
    >
      {/* 背景 - 夜空 */}
      <color attach="background" args={[background]} />
      {theme === "dark" && <Stars radius={300} depth={100} count={2000} factor={4} saturation={0} />}
      
      {/* 光照 - 全局环境光 */}
      <ambientLight intensity={theme === "light" ? 0.8 : 0.5} />
      
      {/* 主光源 - 跟随相机方向 */}
      <directionalLight
        position={[100, 150, 100]}
        intensity={theme === "light" ? 1.5 : 1.2}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-far={500}
        shadow-camera-left={-200}
        shadow-camera-right={200}
        shadow-camera-top={200}
        shadow-camera-bottom={-200}
      />
      
      {/* 补光 - 建筑区域 */}
      <pointLight position={[0, 80, 0]} intensity={0.6} color="#ffffff" distance={200} />
      <pointLight position={[50, 50, 50]} intensity={0.4} color="#4488ff" distance={150} />
      <pointLight position={[-50, 50, -50]} intensity={0.4} color="#ff8844" distance={150} />
      
      {/* 场景内容 */}
      <Suspense fallback={null}>
        <Ground onClick={onGroundClick} />
        <Buildings 
          buildings={buildings} 
          newBuildingIds={newBuildingIds} 
          onBuildingHover={onBuildingHover}
          onBuildingClick={onBuildingClick}
          selectedBuildingId={selectedBuildingId}
        />
      </Suspense>
      
      {/* 相机控制 */}
      <CameraController />
      <OrbitControls
        enablePan={true}
        enableZoom={true}
        enableRotate={true}
        minDistance={10}
        maxDistance={150}
        maxPolarAngle={Math.PI / 2.1}
        target={focusTarget ? [focusTarget.x, focusTarget.y / 2, focusTarget.z] : [0, 0, 0]}
      />
    </Canvas>
  );
}
