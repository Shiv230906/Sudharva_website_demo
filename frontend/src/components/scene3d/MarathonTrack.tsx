import React, { useMemo } from 'react';
import * as THREE from 'three';

// Shared geometries for palm trees to reduce allocation and draw call overhead
const trunkGeo = new THREE.CylinderGeometry(0.2, 0.35, 4.5, 6);
const frondGeo = new THREE.ConeGeometry(0.55, 2.6, 4);
const trunkMat = new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.9 });
const frondMat1 = new THREE.MeshStandardMaterial({ color: '#10B981', roughness: 0.7 });
const frondMat2 = new THREE.MeshStandardMaterial({ color: '#059669', roughness: 0.7 });

export const PalmTree: React.FC<{ position: [number, number, number]; scale?: number }> = React.memo(({
  position,
  scale = 1,
}) => {
  return (
    <group position={position} scale={scale}>
      {/* Trunk */}
      <mesh geometry={trunkGeo} material={trunkMat} position={[0, 2.25, 0]} rotation={[0.08, 0, 0.05]} />
      {/* Fronds */}
      <group position={[0.15, 4.4, 0.1]}>
        {[0, 45, 90, 135, 180, 225, 270, 315].map((angle, i) => (
          <mesh
            key={i}
            geometry={frondGeo}
            material={i % 2 === 0 ? frondMat1 : frondMat2}
            rotation={[0.3, (angle * Math.PI) / 180, 0.4]}
          />
        ))}
      </group>
    </group>
  );
});
PalmTree.displayName = 'PalmTree';

/**
 * Distant Sunset Skyline Buildings (shared materials & low-poly)
 */
const buildingMat1 = new THREE.MeshStandardMaterial({ color: '#1E1B4B', roughness: 0.8 });
const buildingMat2 = new THREE.MeshStandardMaterial({ color: '#311042', roughness: 0.8 });
const buildingMat3 = new THREE.MeshStandardMaterial({ color: '#1F2937', roughness: 0.8 });

export const Skyline: React.FC = React.memo(() => {
  const buildings = useMemo(() => [
    { x: -35, z: 90, w: 6, h: 22, d: 6, mat: buildingMat1 },
    { x: -25, z: 95, w: 8, h: 32, d: 7, mat: buildingMat2 },
    { x: -14, z: 92, w: 7, h: 26, d: 8, mat: buildingMat3 },
    { x: -2, z: 98, w: 9, h: 38, d: 9, mat: buildingMat2 },
    { x: 12, z: 94, w: 7, h: 28, d: 7, mat: buildingMat1 },
    { x: 24, z: 96, w: 8, h: 34, d: 8, mat: buildingMat2 },
    { x: 36, z: 91, w: 6, h: 24, d: 6, mat: buildingMat3 },
  ], []);

  return (
    <group>
      {buildings.map((b, i) => (
        <group key={i} position={[b.x, b.h / 2, b.z]}>
          <mesh material={b.mat}>
            <boxGeometry args={[b.w, b.h, b.d]} />
          </mesh>
        </group>
      ))}
    </group>
  );
});
Skyline.displayName = 'Skyline';

/**
 * Instanced Dashed Lane Dividers
 * Replaces 85 separate plane meshes with 1 single InstancedMesh draw call.
 */
const DashGeometry = new THREE.PlaneGeometry(0.18, 4.5);
const DashMaterial = new THREE.MeshBasicMaterial({ color: '#FFFFFF', opacity: 0.7, transparent: true });

const InstancedDashes: React.FC = () => {
  const lanes = useMemo(() => [-4.8, -2.4, 0, 2.4, 4.8], []);
  const dashesPerLane = 17;
  const count = lanes.length * dashesPerLane;

  const instancedRef = useMemo(() => {
    const mesh = new THREE.InstancedMesh(DashGeometry, DashMaterial, count);
    const dummy = new THREE.Object3D();
    let idx = 0;
    for (const laneX of lanes) {
      for (let d = 0; d < dashesPerLane; d++) {
        dummy.position.set(laneX, 0.02, -70 + d * 9);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(idx++, dummy.matrix);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    return mesh;
  }, [lanes, dashesPerLane, count]);

  return <primitive object={instancedRef} />;
};

/**
 * Marathon Road with running lanes, side barriers, start/finish banners
 */
export const MarathonTrack: React.FC = React.memo(() => {
  const roadLength = 170;
  const roadWidth = 14;

  return (
    <group>
      {/* Main Asphalt Road */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[roadWidth, roadLength]} />
        <meshStandardMaterial color="#1E293B" roughness={0.7} />
      </mesh>

      {/* Surrounding Coastal Terrain (Light pastel coastal ground) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]} receiveShadow>
        <planeGeometry args={[120, roadLength + 40]} />
        <meshStandardMaterial color="#E2E8F0" roughness={0.9} />
      </mesh>

      {/* Instanced dashed lane lines (1 draw call) */}
      <InstancedDashes />

      {/* Side Track Solid Curbs & Barriers */}
      {[-roadWidth / 2, roadWidth / 2].map((xSide, i) => (
        <group key={i}>
          {/* Curb */}
          <mesh position={[xSide, 0.1, 0]}>
            <boxGeometry args={[0.5, 0.25, roadLength]} />
            <meshStandardMaterial color={i === 0 ? "#F43F5E" : "#8B5CF6"} roughness={0.5} />
          </mesh>
          {/* Barrier Rail */}
          <mesh position={[xSide + (i === 0 ? -0.4 : 0.4), 0.5, 0]}>
            <boxGeometry args={[0.15, 0.5, roadLength]} />
            <meshStandardMaterial color="#475569" metalness={0.5} roughness={0.4} />
          </mesh>
        </group>
      ))}

      {/* START LINE (Z = -75) */}
      <group position={[0, 0.03, -75]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[roadWidth, 2.5]} />
          <meshBasicMaterial color="#F43F5E" />
        </mesh>
        {/* Overhead Start Banner Arch */}
        <group position={[0, 0, 0]}>
          <mesh position={[-roadWidth / 2, 3.5, 0]}>
            <cylinderGeometry args={[0.2, 0.2, 7, 8]} />
            <meshStandardMaterial color="#E11D48" />
          </mesh>
          <mesh position={[roadWidth / 2, 3.5, 0]}>
            <cylinderGeometry args={[0.2, 0.2, 7, 8]} />
            <meshStandardMaterial color="#E11D48" />
          </mesh>
          <mesh position={[0, 6.8, 0]}>
            <boxGeometry args={[roadWidth + 1, 1.4, 0.4]} />
            <meshStandardMaterial color="#E11D48" />
          </mesh>
        </group>
      </group>

      {/* FINISH LINE (Z = 75) Checkered finish */}
      <group position={[0, 0.03, 75]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[roadWidth, 3]} />
          <meshStandardMaterial color="#10B981" />
        </mesh>
        {/* Overhead Finish Arch */}
        <group position={[0, 0, 0]}>
          <mesh position={[-roadWidth / 2, 4, 0]}>
            <cylinderGeometry args={[0.25, 0.25, 8, 8]} />
            <meshStandardMaterial color="#10B981" />
          </mesh>
          <mesh position={[roadWidth / 2, 4, 0]}>
            <cylinderGeometry args={[0.25, 0.25, 8, 8]} />
            <meshStandardMaterial color="#10B981" />
          </mesh>
          <mesh position={[0, 7.5, 0]}>
            <boxGeometry args={[roadWidth + 1, 1.6, 0.5]} />
            <meshStandardMaterial color="#10B981" />
          </mesh>
        </group>
      </group>

      {/* Palm Trees along track */}
      {[-8, -4, 0, 4, 8].map((mul, idx) => (
        <React.Fragment key={idx}>
          <PalmTree position={[-roadWidth / 2 - 3.5, 0, mul * 9]} scale={1 + (idx % 3) * 0.15} />
          <PalmTree position={[roadWidth / 2 + 3.5, 0, mul * 9 + 4]} scale={1 + (idx % 2) * 0.2} />
        </React.Fragment>
      ))}

      {/* Skyline in distance */}
      <Skyline />
    </group>
  );
});
MarathonTrack.displayName = 'MarathonTrack';
