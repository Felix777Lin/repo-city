"use client";

import { useRef } from "react";
import * as THREE from "three";

interface GroundProps {
  onClick?: () => void;
}

export default function Ground({ onClick }: GroundProps) {
  const gridRef = useRef<THREE.GridHelper>(null);
  
  // 城市地面大小
  const groundSize = 200;
  
  return (
    <group>
      {/* 地面 */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.1, 0]}
        receiveShadow
        onClick={(e: any) => {
          e.stopPropagation();
          onClick?.();
        }}
      >
        <planeGeometry args={[groundSize, groundSize]} />
        <meshStandardMaterial
          color="#1a1a2e"
          metalness={0.3}
          roughness={0.8}
        />
      </mesh>
      
      {/* 网格线 */}
      <gridHelper
        ref={gridRef}
        args={[groundSize, 40, "#2a2a4e", "#1a1a3e"]}
        position={[0, 0.01, 0]}
      />
      
      {/* 边界光效 */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.02, 0]}
      >
        <ringGeometry args={[groundSize / 2 - 1, groundSize / 2, 64]} />
        <meshBasicMaterial color="#3a3a6e" transparent opacity={0.5} />
      </mesh>
    </group>
  );
}
