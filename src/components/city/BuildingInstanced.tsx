"use client";

import { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { BuildingData } from "@/types";

interface BuildingInstancedProps {
  buildings: BuildingData[];
}

export default function BuildingInstanced({ buildings }: BuildingInstancedProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  
  // 创建所有建筑的几何体和材质
  const { geometries, materials, dummy } = useMemo(() => {
    const geometries: THREE.BoxGeometry[] = [];
    const materials: THREE.MeshStandardMaterial[] = [];
    const dummy = new THREE.Object3D();
    
    // 预创建不同尺寸的几何体
    const sizes = new Set<string>();
    buildings.forEach(b => {
      sizes.add(`${b.width}x${b.height}x${b.depth}`);
    });
    
    sizes.forEach(size => {
      const [w, h, d] = size.split('x').map(Number);
      geometries.push(new THREE.BoxGeometry(w * 2, h * 3, d * 2));
    });
    
    // 创建材质
    materials.push(new THREE.MeshStandardMaterial({
      color: "#2a3a5e",
      metalness: 0.2,
      roughness: 0.7,
    }));
    
    return { geometries, materials, dummy };
  }, [buildings]);
  
  // 更新每个建筑的位置
  useFrame(() => {
    if (!meshRef.current) return;
    
    buildings.forEach((building, index) => {
      dummy.position.set(
        building.position.x,
        building.height * 1.5,
        building.position.z
      );
      dummy.updateMatrix();
      meshRef.current!.setMatrixAt(index, dummy.matrix);
    });
    
    meshRef.current.instanceMatrix.needsUpdate = true;
  });
  
  return (
    <instancedMesh
      ref={meshRef}
      args={[geometries[0], materials[0], buildings.length]}
      castShadow
      receiveShadow
    />
  );
}
