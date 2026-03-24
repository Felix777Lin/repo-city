"use client";

import { useRef, useMemo, useState, useEffect } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { BuildingData } from "@/types";

interface BuildingProps {
  data: BuildingData;
  isNew?: boolean;
  onHover?: (building: BuildingData | null) => void;
  onClick?: (building: BuildingData) => void;
  isSelected?: boolean;
}

interface PulsingRingProps {
  buildingWidth: number;
  totalHeight: number;
  pulseTime: number;
  offset: number;
}

function PulsingRing({ buildingWidth, totalHeight, pulseTime, offset }: PulsingRingProps) {
  const innerRadius = buildingWidth + 3 + offset;
  const outerRadius = buildingWidth + 5 + offset;
  
  // 计算脉冲效果 - 透明度周期性变化
  const pulseOpacity = 0.3 + (Math.sin(pulseTime * 3 + offset) + 1) / 2 * 0.4;
  
  return (
    <mesh 
      position={[0, totalHeight / 2, 0]}
      rotation={[-Math.PI / 2, 0, 0]}
    >
      <ringGeometry args={[innerRadius, outerRadius, 32]} />
      <meshBasicMaterial 
        color="#00ff88"
        transparent
        opacity={pulseOpacity}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

export default function Building({ data, isNew = false, onHover, onClick, isSelected }: BuildingProps) {
  const groupRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);
  const [animationProgress, setAnimationProgress] = useState(isNew ? 0 : 1);
  const [pulseTime, setPulseTime] = useState(0);
  const windowMaterialsRef = useRef<THREE.MeshBasicMaterial[]>([]);
  
  // 确保 isSelected 是布尔值
  const isActuallySelected = isSelected === true;
  
  const { height, width, depth, position, windowPattern, windowColor } = data;
  
  // 建筑主体尺寸
  const buildingWidth = width * 2;
  const buildingDepth = depth * 2;
  const floorHeight = 3;
  const totalHeight = height * floorHeight;
  
  // 建筑颜色 - 根据语言设置
  const buildingColor = useMemo(() => {
    // 如果有语言信息，使用语言对应的颜色
    if (data.language) {
      const languageColors: Record<string, string> = {
        JavaScript: "#f7df1e",
        TypeScript: "#3178c6",
        Python: "#3776ab",
        Java: "#b07219",
        "C++": "#f34b7d",
        C: "#555555",
        "C#": "#239120",
        Go: "#00add8",
        Rust: "#dea584",
        Ruby: "#cc342d",
        PHP: "#4f5d95",
        Swift: "#fa7343",
        Kotlin: "#a97bff",
        Dart: "#00b4ab",
        Scala: "#c22d40",
        HTML: "#e34c26",
        CSS: "#563d7c",
        Vue: "#42b883",
        Shell: "#89e051",
      };
      const color = languageColors[data.language] || "#4a90d9";
      return new THREE.Color(color);
    }
    // 默认根据高度变化
    const hue = (height * 5) % 360;
    return new THREE.Color().setHSL(hue / 360, 0.4, 0.25);
  }, [data.language, height]);
  
  // 高亮颜色
  const highlightColor = useMemo(() => {
    return new THREE.Color().setHSL(0.15, 0.6, 0.4); // 金色高亮
  }, []);
  
  // 生成窗户几何体
  const windowGeometry = useMemo(() => {
    return new THREE.PlaneGeometry(0.8, 1.2);
  }, []);
  
  // 窗户材质
  const windowMaterial = useMemo(() => {
    return new THREE.MeshBasicMaterial({
      color: windowColor,
      transparent: true,
      opacity: 0.9,
    });
  }, [windowColor]);
  
  // 窗户材质 - 支持呼吸灯效果
  const litWindowMaterials = useMemo(() => {
    return windowPattern.flatMap((row) => 
      row.filter(isLit => isLit).map(() => {
        const material = new THREE.MeshBasicMaterial({
          color: windowColor,
          transparent: true,
          opacity: 0.9,
        });
        windowMaterialsRef.current.push(material);
        return material;
      })
    );
  }, [windowColor, windowPattern]);
  
  // 暗窗户材质
  const darkWindowMaterial = useMemo(() => {
    return new THREE.MeshBasicMaterial({
      color: "#1a1a2e",
      transparent: true,
      opacity: 0.8,
    });
  }, []);
  
  // 动画帧 - 建造动画 + 呼吸灯效果
  useFrame((state, delta) => {
    // 建造动画
    if (animationProgress < 1) {
      const newProgress = Math.min(1, animationProgress + delta * 0.8);
      setAnimationProgress(newProgress);
    }
    
    // 呼吸灯效果 - 窗户亮度周期性变化
    const time = state.clock.elapsedTime;
    setPulseTime(time);
    
    // 为所有亮着的窗户添加呼吸效果
    windowMaterialsRef.current.forEach((material, index) => {
      // 每个窗户有不同的相位，创造波浪效果
      const phase = index * 0.3;
      const breath = (Math.sin(time * 2 + phase) + 1) / 2; // 0 到 1
      const baseOpacity = 0.6;
      const maxOpacity = 1.0;
      material.opacity = baseOpacity + breath * (maxOpacity - baseOpacity);
    });
  });
  
  // 计算动画中的缩放和位置
  const animatedScale = animationProgress;
  const animatedY = -totalHeight * (1 - animationProgress);
  
  const handlePointerOver = (e: any) => {
    e.stopPropagation();
    setHovered(true);
    onHover?.(data);
  };
  
  const handlePointerOut = (e: any) => {
    e.stopPropagation();
    setHovered(false);
    onHover?.(null);
  };

  const handleClick = (e: any) => {
    e.stopPropagation();
    onClick?.(data);
  };
  
  return (
    <group
      ref={groupRef}
      position={[position.x, animatedY, position.z]}
      scale={[1, animatedScale, 1]}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
      onClick={handleClick}
    >
      {/* 建筑主体 */}
      <mesh
        position={[0, totalHeight / 2, 0]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[buildingWidth, totalHeight, buildingDepth]} />
        <meshStandardMaterial
          color={hovered ? highlightColor : buildingColor}
          metalness={0.2}
          roughness={0.7}
          emissive={hovered ? "#ffaa44" : "#000000"}
          emissiveIntensity={hovered ? 0.3 : 0}
        />
      </mesh>
      
      {/* 屋顶 */}
      <mesh
        position={[0, totalHeight + 0.5, 0]}
        castShadow
      >
        <boxGeometry args={[buildingWidth + 0.2, 1, buildingDepth + 0.2]} />
        <meshStandardMaterial
          color={hovered ? "#ffdd44" : "#2a2a4e"}
          metalness={0.3}
          roughness={0.6}
          emissive={hovered ? "#ffcc44" : "#000000"}
          emissiveIntensity={hovered ? 0.4 : 0}
        />
      </mesh>
      
      {/* 窗户 - 只渲染前面，并限制数量 */}
      {windowPattern.slice(0, Math.min(height, 10)).map((row, floorIndex) => {
        // 每层只显示部分窗户
        const windowStep = row.length > 6 ? 2 : 1;
        return (
          <group key={`floor-${floorIndex}`}>
            {row.filter((_, i) => i % windowStep === 0).map((isLit, windowIndex) => {
              const floorY = floorIndex * floorHeight + floorHeight / 2 + 1;
              const windowX = (windowIndex * windowStep - row.length / 2 + 0.5) * 1.2;
              
              return (
                <mesh
                  key={`window-${windowIndex}`}
                  position={[windowX, floorY, buildingDepth / 2 + 0.01]}
                  geometry={windowGeometry}
                  material={isLit ? windowMaterial : darkWindowMaterial}
                />
              );
            })}
          </group>
        );
      })}
      
      {/* 底部入口 */}
      <mesh position={[0, 1.5, buildingDepth / 2 + 0.1]}>
        <boxGeometry args={[1.5, 3, 0.2]} />
        <meshBasicMaterial color={hovered ? "#ffaa44" : "#3a3a5e"} />
      </mesh>
      
      {/* 用户名标签 - 发光效果 */}
      <mesh position={[0, totalHeight + 2, 0]}>
        <sphereGeometry args={[0.3, 8, 8]} />
        <meshBasicMaterial 
          color={hovered ? "#ffaa44" : "#ffdd44"} 
          transparent 
          opacity={hovered ? 1 : 0.8} 
        />
      </mesh>
      
      {/* 悬停时的光环效果 */}
      {hovered && (
        <mesh 
          position={[0, totalHeight / 2, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <ringGeometry args={[buildingWidth + 2, buildingWidth + 4, 16]} />
          <meshBasicMaterial 
            color="#ffaa44"
            transparent
            opacity={0.4}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}

      {/* 选中时的脉冲光环动画效果 */}
      {isActuallySelected && (
        <>
          <PulsingRing 
            buildingWidth={buildingWidth} 
            totalHeight={totalHeight} 
            pulseTime={pulseTime}
            offset={0}
          />
          <PulsingRing 
            buildingWidth={buildingWidth} 
            totalHeight={totalHeight} 
            pulseTime={pulseTime}
            offset={2}
          />
        </>
      )}
    </group>
  );
}
