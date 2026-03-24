"use client";

import { useRef, useEffect } from "react";
import { useThree, useFrame } from "@react-three/fiber";
import * as THREE from "three";

// 飞行控制状态
interface FlightState {
  moveForward: boolean;
  moveBackward: boolean;
  moveLeft: boolean;
  moveRight: boolean;
  moveUp: boolean;
  moveDown: boolean;
  velocity: THREE.Vector3;
}

export default function CameraController() {
  const { camera } = useThree();
  const stateRef = useRef<FlightState>({
    moveForward: false,
    moveBackward: false,
    moveLeft: false,
    moveRight: false,
    moveUp: false,
    moveDown: false,
    velocity: new THREE.Vector3(),
  });
  
  const speed = 0.8;
  const damping = 0.92;
  
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      switch (event.code) {
        case "KeyW":
        case "ArrowUp":
          stateRef.current.moveForward = true;
          break;
        case "KeyS":
        case "ArrowDown":
          stateRef.current.moveBackward = true;
          break;
        case "KeyA":
        case "ArrowLeft":
          stateRef.current.moveLeft = true;
          break;
        case "KeyD":
        case "ArrowRight":
          stateRef.current.moveRight = true;
          break;
        case "Space":
          stateRef.current.moveUp = true;
          break;
        case "ShiftLeft":
        case "ShiftRight":
          stateRef.current.moveDown = true;
          break;
      }
    };
    
    const handleKeyUp = (event: KeyboardEvent) => {
      switch (event.code) {
        case "KeyW":
        case "ArrowUp":
          stateRef.current.moveForward = false;
          break;
        case "KeyS":
        case "ArrowDown":
          stateRef.current.moveBackward = false;
          break;
        case "KeyA":
        case "ArrowLeft":
          stateRef.current.moveLeft = false;
          break;
        case "KeyD":
        case "ArrowRight":
          stateRef.current.moveRight = false;
          break;
        case "Space":
          stateRef.current.moveUp = false;
          break;
        case "ShiftLeft":
        case "ShiftRight":
          stateRef.current.moveDown = false;
          break;
      }
    };
    
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, []);
  
  useFrame(() => {
    const state = stateRef.current;
    const direction = new THREE.Vector3();
    
    // 获取相机朝向
    const forward = new THREE.Vector3();
    camera.getWorldDirection(forward);
    forward.y = 0;
    forward.normalize();
    
    const right = new THREE.Vector3();
    right.crossVectors(forward, new THREE.Vector3(0, 1, 0));
    
    // 计算移动方向
    if (state.moveForward) direction.add(forward);
    if (state.moveBackward) direction.sub(forward);
    if (state.moveRight) direction.add(right);
    if (state.moveLeft) direction.sub(right);
    if (state.moveUp) direction.y += 1;
    if (state.moveDown) direction.y -= 1;
    
    direction.normalize();
    
    // 更新速度
    state.velocity.add(direction.multiplyScalar(speed));
    state.velocity.multiplyScalar(damping);
    
    // 更新相机位置
    camera.position.add(state.velocity);
    
    // 限制高度范围
    if (camera.position.y < 5) camera.position.y = 5;
    if (camera.position.y > 100) camera.position.y = 100;
  });
  
  return null;
}
