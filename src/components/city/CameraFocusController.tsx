"use client";

import { useRef, useEffect } from "react";
import { useThree, useFrame } from "@react-three/fiber";
import * as THREE from "three";

interface CameraFocusControllerProps {
  targetPosition?: { x: number; y: number; z: number } | null;
  onComplete?: () => void;
}

export default function CameraFocusController({ 
  targetPosition, 
  onComplete 
}: CameraFocusControllerProps) {
  const { camera, gl } = useThree();
  const animationRef = useRef<{
    startPos: THREE.Vector3;
    endPos: THREE.Vector3;
    startTime: number;
    duration: number;
    isAnimating: boolean;
  } | null>(null);

  // 当目标位置变化时，开始动画
  useEffect(() => {
    if (!targetPosition) return;
    
    // 计算相机目标位置 - 确保能看清建筑且光照充足
    const distance = 35; // 与建筑保持距离
    const height = Math.max(targetPosition.y + 20, 25); // 足够高度
    
    const endPos = new THREE.Vector3(
      targetPosition.x + distance,
      height,
      targetPosition.z + distance
    );
    
    animationRef.current = {
      startPos: camera.position.clone(),
      endPos,
      startTime: Date.now(),
      duration: 800, // 0.8秒动画
      isAnimating: true,
    };
  }, [targetPosition, camera]);

  useFrame((state, delta) => {
    if (!animationRef.current?.isAnimating) return;
    
    const { startPos, endPos, startTime, duration } = animationRef.current;
    const elapsed = Date.now() - startTime;
    const progress = Math.min(elapsed / duration, 1);
    
    // 缓动函数 - easeOutCubic
    const easeProgress = 1 - Math.pow(1 - progress, 3);
    
    // 插值位置
    camera.position.lerpVectors(startPos, endPos, easeProgress);
    
    // 让相机看向目标
    if (targetPosition) {
      const lookTarget = new THREE.Vector3(
        targetPosition.x,
        targetPosition.y,
        targetPosition.z
      );
      camera.lookAt(lookTarget);
    }
    
    // 动画完成
    if (progress >= 1) {
      animationRef.current.isAnimating = false;
      onComplete?.();
    }
  });

  return null;
}
