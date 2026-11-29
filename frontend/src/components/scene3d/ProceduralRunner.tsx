import React, { useRef, useMemo, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface RunnerProps {
  id: number;
  name: string;
  rank: number;
  steps: number;
  progressPercent: number; // 0 to 100
  laneIndex: number;
  color: string;
  isLoggedInUser: boolean;
  totalLanes?: number;
}

// Module-level shared geometries to avoid per-instance GPU allocations
const headGeo = new THREE.SphereGeometry(0.22, 12, 12);
const headbandGeo = new THREE.CylinderGeometry(0.23, 0.23, 0.06, 12);
const torsoGeo = new THREE.BoxGeometry(0.5, 0.6, 0.28);
const armGeo = new THREE.CylinderGeometry(0.07, 0.06, 0.5, 6);
const handGeo = new THREE.SphereGeometry(0.08, 6, 6);
const shortsGeo = new THREE.BoxGeometry(0.48, 0.25, 0.3);
const legGeo = new THREE.CylinderGeometry(0.08, 0.07, 0.8, 6);
const shoeGeo = new THREE.BoxGeometry(0.13, 0.1, 0.28);
const shadowGeo = new THREE.CircleGeometry(0.45, 12);

// Module-level shared materials
const skinMat = new THREE.MeshStandardMaterial({ color: '#FFDFC4', roughness: 0.6 });
const shortsMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.8 });
const shadowMat = new THREE.MeshBasicMaterial({ color: '#000000', opacity: 0.25, transparent: true });

export const ProceduralRunner: React.FC<RunnerProps> = React.memo(({
  name,
  rank,
  progressPercent,
  laneIndex,
  color,
  isLoggedInUser,
  totalLanes = 5,
}) => {
  const runnerGroup = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);

  const targetZ = useMemo(() => {
    const startZ = -70;
    const finishZ = 70;
    const clamped = Math.min(100, Math.max(0, progressPercent));
    return startZ + (clamped / 100) * (finishZ - startZ);
  }, [progressPercent]);

  const laneX = useMemo(() => {
    const laneWidth = 2.4;
    return (laneIndex - (totalLanes - 1) / 2) * laneWidth;
  }, [laneIndex, totalLanes]);

  // Per-runner materials
  const jerseyMat = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      color: color || '#E11D48',
      emissive: isLoggedInUser ? '#E11D48' : '#000000',
      emissiveIntensity: isLoggedInUser ? 0.35 : 0,
      roughness: 0.4,
    });
  }, [color, isLoggedInUser]);

  const headbandMat = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      color: isLoggedInUser ? '#E11D48' : '#2563EB',
    });
  }, [isLoggedInUser]);

  const shoeMat = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      color: isLoggedInUser ? '#FFFFFF' : '#38BDF8',
    });
  }, [isLoggedInUser]);

  // Floating WebGL Canvas Sprite Nametag
  const labelSprite = useMemo(() => {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      // Rounded pill badge background
      ctx.fillStyle = isLoggedInUser ? 'rgba(225, 29, 72, 0.95)' : 'rgba(15, 23, 42, 0.85)';
      const r = 16;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(6, 6, 244, 52, r);
      } else {
        ctx.rect(6, 6, 244, 52);
      }
      ctx.fill();

      // Border for user
      if (isLoggedInUser) {
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      // Text
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 24px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const labelText = `#${rank} ${name}${isLoggedInUser ? ' (You)' : ''}`;
      ctx.fillText(labelText, 128, 32);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.minFilter = THREE.LinearFilter;
    const spriteMat = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.scale.set(2.4, 0.6, 1);
    sprite.position.set(0, 2.3, 0);
    return sprite;
  }, [name, rank, isLoggedInUser]);

  // Cleanup sprite resources on unmount
  useEffect(() => {
    return () => {
      if (labelSprite) {
        labelSprite.material.map?.dispose();
        labelSprite.material.dispose();
      }
      jerseyMat.dispose();
      headbandMat.dispose();
      shoeMat.dispose();
    };
  }, [labelSprite, jerseyMat, headbandMat, shoeMat]);

  useFrame((state, delta) => {
    if (!runnerGroup.current) return;

    const runSpeed = 11.5;
    const time = state.clock.getElapsedTime() * runSpeed + laneIndex * 1.5;

    // Running legs cycle
    if (leftLegRef.current && rightLegRef.current) {
      leftLegRef.current.rotation.x = Math.sin(time) * 0.7;
      rightLegRef.current.rotation.x = -Math.sin(time) * 0.7;
    }

    // Running arms cycle
    if (leftArmRef.current && rightArmRef.current) {
      leftArmRef.current.rotation.x = -Math.sin(time) * 0.7;
      rightArmRef.current.rotation.x = Math.sin(time) * 0.7;
    }

    // Torso bobbing & natural forward lean
    if (torsoRef.current) {
      torsoRef.current.position.y = 1.05 + Math.abs(Math.sin(time * 2)) * 0.1;
      torsoRef.current.rotation.z = Math.sin(time) * 0.03;
      torsoRef.current.rotation.x = 0.16;
    }

    // Smooth track position interpolation
    runnerGroup.current.position.z = THREE.MathUtils.lerp(
      runnerGroup.current.position.z,
      targetZ,
      delta * 3.5
    );
    runnerGroup.current.position.x = laneX;
  });

  return (
    <group ref={runnerGroup} position={[laneX, 0, targetZ]}>
      {/* Floating 3D Participant Tag */}
      {labelSprite && <primitive object={labelSprite} />}

      {/* Torso & Head */}
      <group ref={torsoRef} position={[0, 1.05, 0]}>
        {/* Head */}
        <mesh geometry={headGeo} material={skinMat} position={[0, 0.7, 0]} />

        {/* Headband */}
        <mesh geometry={headbandGeo} material={headbandMat} position={[0, 0.78, 0]} />

        {/* Chest / Jersey */}
        <mesh geometry={torsoGeo} material={jerseyMat} position={[0, 0.25, 0]} castShadow />

        {/* Left Arm */}
        <group ref={leftArmRef} position={[-0.32, 0.45, 0]}>
          <mesh geometry={armGeo} material={jerseyMat} position={[0, -0.25, 0]} />
          <mesh geometry={handGeo} material={skinMat} position={[0, -0.55, 0]} />
        </group>

        {/* Right Arm */}
        <group ref={rightArmRef} position={[0.32, 0.45, 0]}>
          <mesh geometry={armGeo} material={jerseyMat} position={[0, -0.25, 0]} />
          <mesh geometry={handGeo} material={skinMat} position={[0, -0.55, 0]} />
        </group>
      </group>

      {/* Shorts */}
      <mesh geometry={shortsGeo} material={shortsMat} position={[0, 0.88, 0]} />

      {/* Left Leg */}
      <group ref={leftLegRef} position={[-0.15, 0.8, 0]}>
        <mesh geometry={legGeo} material={skinMat} position={[0, -0.4, 0]} />
        <mesh geometry={shoeGeo} material={shoeMat} position={[0, -0.82, 0.08]} />
      </group>

      {/* Right Leg */}
      <group ref={rightLegRef} position={[0.15, 0.8, 0]}>
        <mesh geometry={legGeo} material={skinMat} position={[0, -0.4, 0]} />
        <mesh geometry={shoeGeo} material={shoeMat} position={[0, -0.82, 0.08]} />
      </group>

      {/* Ground Shadow */}
      <mesh geometry={shadowGeo} material={shadowMat} position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} />
    </group>
  );
});
ProceduralRunner.displayName = 'ProceduralRunner';
