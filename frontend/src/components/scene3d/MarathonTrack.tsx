import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Texture Factories
// ---------------------------------------------------------------------------

/**
 * "SUDHARVA  START  SUDHARVA" banner painted on the road surface at Z = -58.
 */
function createStartLineTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, 1024, 128);

    // Top & bottom crimson stripes
    ctx.fillStyle = '#E11D48';
    ctx.fillRect(0, 0, 1024, 12);
    ctx.fillRect(0, 116, 1024, 12);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 48px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SUDHARVA', 240, 68);

    // Red START badge
    ctx.fillStyle = '#E11D48';
    ctx.fillRect(440, 24, 144, 80);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 42px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('START', 512, 68);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 48px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('SUDHARVA', 784, 68);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

/**
 * Percentage milestone decal painted on road surface (25% / 50% / 75%).
 */
function createProgressMarkerTexture(percent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 128);

    // Dashed transversal line across the road
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.85)';
    ctx.lineWidth = 6;
    ctx.setLineDash([16, 12]);
    ctx.beginPath();
    ctx.moveTo(20, 64);
    ctx.lineTo(492, 64);
    ctx.stroke();

    // Percentage badge
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(225, 29, 72, 0.96)';
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(186, 18, 140, 92, 18);
    } else {
      ctx.rect(186, 18, 140, 92);
    }
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 48px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(percent, 256, 66);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

/**
 * Slim sponsor barrier board — SUDHARVA brand strip on each side of the track.
 */
function createBarrierTexture(theme: 'blue' | 'crimson'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = theme === 'blue' ? '#1E3A8A' : '#BE123C';
    ctx.fillRect(0, 0, 512, 96);

    ctx.fillStyle = theme === 'blue' ? '#38BDF8' : '#FDA4AF';
    ctx.fillRect(0, 0, 512, 5);
    ctx.fillRect(0, 91, 512, 5);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 32px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('SUDHARVA', 20, 44);

    ctx.fillStyle = theme === 'blue' ? '#93C5FD' : '#FECDD3';
    ctx.font = '14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('RUN AGAINST DIABETES • 2027', 20, 74);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

/**
 * Overhead Finish Arch banner texture
 */
function createFinishArchTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#BE123C';
    ctx.fillRect(0, 0, 1024, 160);

    ctx.fillStyle = '#FDA4AF';
    ctx.fillRect(0, 0, 1024, 10);
    ctx.fillRect(0, 150, 1024, 10);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 58px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SUDHARVA FINISH · 100%', 512, 82);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

// ---------------------------------------------------------------------------
// Instanced Dashed Lane Dividers — single draw call for all lane markings
// ---------------------------------------------------------------------------
const DashGeometry = new THREE.PlaneGeometry(0.22, 4.5);
const DashMaterial = new THREE.MeshBasicMaterial({
  color: '#F8FAFC',
  opacity: 0.88,
  transparent: true,
});

const InstancedDashes: React.FC<{ roadWidth: number }> = ({ roadWidth }) => {
  // 6 lanes -> 5 inner dividers + 2 outer guides aligned between lanes
  const laneWidth = roadWidth / 6;
  const laneDividers = useMemo(
    () => [-2, -1, 0, 1, 2].map((f) => f * laneWidth),
    [laneWidth]
  );
  const dashesPerLane = 23;
  const count = laneDividers.length * dashesPerLane;

  const instancedRef = useMemo(() => {
    const mesh = new THREE.InstancedMesh(DashGeometry, DashMaterial, count);
    const dummy = new THREE.Object3D();
    let idx = 0;
    for (const laneX of laneDividers) {
      for (let d = 0; d < dashesPerLane; d++) {
        dummy.position.set(laneX, 0.028, -58 + d * 5.6);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(idx++, dummy.matrix);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    return mesh;
  }, [laneDividers, dashesPerLane, count]);

  return <primitive object={instancedRef} />;
};

// Shared boundary kerb material
const KerbMaterial = new THREE.MeshBasicMaterial({ color: '#FFFFFF' });

// ---------------------------------------------------------------------------
// Marathon Track — main export
// ---------------------------------------------------------------------------
export const MarathonTrack: React.FC = React.memo(() => {
  /**
   * Wide road: 24 m fills ~90% of the viewport.
   * Length: 140 m visible section (start Z=-58, finish Z=+72).
   */
  const roadWidth = 24;
  const roadLength = 140;
  const roadCenterZ = 7;

  // Medium-dark charcoal grey asphalt so black/navy outfits stand out clearly
  const asphaltMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#3B4252',
        roughness: 0.78,
        metalness: 0.06,
      }),
    []
  );

  // Subtle center contrast runner deck strip & perimeter curb shoulder
  const curbMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#2B313C',
        roughness: 0.84,
      }),
    []
  );

  // Procedural textures & shared materials (disposed cleanly on unmount)
  const resources = useMemo(() => {
    const startLineTex = createStartLineTexture();
    const marker25Tex = createProgressMarkerTexture('25%');
    const marker50Tex = createProgressMarkerTexture('50%');
    const marker75Tex = createProgressMarkerTexture('75%');
    const barrierBlueTex = createBarrierTexture('blue');
    const barrierRedTex = createBarrierTexture('crimson');
    const finishBannerTex = createFinishArchTexture();

    const barrierBlueMat = new THREE.MeshBasicMaterial({
      map: barrierBlueTex,
      side: THREE.DoubleSide,
    });
    const barrierRedMat = new THREE.MeshBasicMaterial({
      map: barrierRedTex,
      side: THREE.DoubleSide,
    });
    const barrierRailMat = new THREE.MeshStandardMaterial({
      color: '#BE123C',
      roughness: 0.5,
    });

    return {
      startLineTex,
      marker25Tex,
      marker50Tex,
      marker75Tex,
      barrierBlueTex,
      barrierRedTex,
      finishBannerTex,
      barrierBlueMat,
      barrierRedMat,
      barrierRailMat,
    };
  }, []);

  useEffect(() => {
    return () => {
      asphaltMat.dispose();
      curbMat.dispose();
      resources.startLineTex.dispose();
      resources.marker25Tex.dispose();
      resources.marker50Tex.dispose();
      resources.marker75Tex.dispose();
      resources.barrierBlueTex.dispose();
      resources.barrierRedTex.dispose();
      resources.finishBannerTex.dispose();
      resources.barrierBlueMat.dispose();
      resources.barrierRedMat.dispose();
      resources.barrierRailMat.dispose();
    };
  }, [asphaltMat, curbMat, resources]);

  // Barrier positions along the track (every 9 m on each side)
  const barrierZList = useMemo(() => {
    const list: number[] = [];
    for (let z = -58; z <= 72; z += 9) list.push(z);
    return list;
  }, []);

  return (
    <group>
      {/* SLIM TRACK SHOULDER (Tight to barriers, zero wasted empty terrain) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.015, roadCenterZ]} receiveShadow>
        <planeGeometry args={[roadWidth + 2.4, roadLength + 4]} />
        <primitive object={curbMat} />
      </mesh>

      {/* MAIN CHARCOAL GREY ASPHALT SURFACE */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, roadCenterZ]} receiveShadow>
        <planeGeometry args={[roadWidth, roadLength]} />
        <primitive object={asphaltMat} />
      </mesh>

      {/* White painted outer boundary lines */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[-roadWidth / 2 + 0.16, 0.018, roadCenterZ]}
        material={KerbMaterial}
      >
        <planeGeometry args={[0.28, roadLength]} />
      </mesh>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[roadWidth / 2 - 0.16, 0.018, roadCenterZ]}
        material={KerbMaterial}
      >
        <planeGeometry args={[0.28, roadLength]} />
      </mesh>

      {/* Instanced dashed lane dividers (5 inner lines separating 6 running lanes) */}
      <InstancedDashes roadWidth={roadWidth} />

      {/* SPONSOR BARRIERS — shared materials for minimal draw overhead */}
      {barrierZList.map((zPos, idx) => {
        const mat = idx % 2 === 0 ? resources.barrierBlueMat : resources.barrierRedMat;
        return (
          <React.Fragment key={zPos}>
            <mesh
              position={[-roadWidth / 2 - 0.08, 0.55, zPos]}
              rotation={[0, Math.PI / 2, 0]}
              material={mat}
            >
              <planeGeometry args={[8.5, 1.1]} />
            </mesh>
            <mesh
              position={[roadWidth / 2 + 0.08, 0.55, zPos]}
              rotation={[0, -Math.PI / 2, 0]}
              material={mat}
            >
              <planeGeometry args={[8.5, 1.1]} />
            </mesh>
          </React.Fragment>
        );
      })}

      {/* Barrier base rails */}
      <mesh
        position={[-roadWidth / 2 - 0.1, 0.07, roadCenterZ]}
        material={resources.barrierRailMat}
      >
        <boxGeometry args={[0.18, 0.14, roadLength]} />
      </mesh>
      <mesh
        position={[roadWidth / 2 + 0.1, 0.07, roadCenterZ]}
        material={resources.barrierRailMat}
      >
        <boxGeometry args={[0.18, 0.14, roadLength]} />
      </mesh>

      {/* START LINE — Z = -58 — Z-rotated Math.PI so text reads upright left-to-right */}
      <mesh rotation={[-Math.PI / 2, 0, Math.PI]} position={[0, 0.025, -58]}>
        <planeGeometry args={[roadWidth, 3.6]} />
        <meshBasicMaterial map={resources.startLineTex} />
      </mesh>

      {/* PROGRESS MARKERS — upright left-to-right from Race View camera */}
      <mesh rotation={[-Math.PI / 2, 0, Math.PI]} position={[0, 0.022, -25.5]}>
        <planeGeometry args={[roadWidth * 0.78, 2.6]} />
        <meshBasicMaterial map={resources.marker25Tex} transparent />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, Math.PI]} position={[0, 0.022, 7]}>
        <planeGeometry args={[roadWidth * 0.78, 2.6]} />
        <meshBasicMaterial map={resources.marker50Tex} transparent />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, Math.PI]} position={[0, 0.022, 39.5]}>
        <planeGeometry args={[roadWidth * 0.78, 2.6]} />
        <meshBasicMaterial map={resources.marker75Tex} transparent />
      </mesh>

      {/* FINISH ARCH — Z = +72 */}
      <group position={[0, 0, 72]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
          <planeGeometry args={[roadWidth, 3.8]} />
          <meshStandardMaterial color="#059669" roughness={0.4} />
        </mesh>

        <mesh position={[-roadWidth / 2 - 0.5, 4.5, 0]}>
          <cylinderGeometry args={[0.38, 0.48, 9, 8]} />
          <meshStandardMaterial color="#E11D48" metalness={0.55} roughness={0.3} />
        </mesh>
        <mesh position={[roadWidth / 2 + 0.5, 4.5, 0]}>
          <cylinderGeometry args={[0.38, 0.48, 9, 8]} />
          <meshStandardMaterial color="#E11D48" metalness={0.55} roughness={0.3} />
        </mesh>

        {/* Overhead FINISH banner board with crisp text */}
        <mesh position={[0, 8.5, 0]}>
          <boxGeometry args={[roadWidth + 2.5, 2.4, 0.55]} />
          <meshStandardMaterial color="#BE123C" roughness={0.4} />
        </mesh>
        <mesh position={[0, 8.5, -0.29]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[roadWidth + 2.2, 2.2]} />
          <meshBasicMaterial map={resources.finishBannerTex} />
        </mesh>

        <mesh position={[0, 10.0, 0]}>
          <boxGeometry args={[6, 1.3, 0.4]} />
          <meshStandardMaterial color="#F59E0B" roughness={0.2} metalness={0.5} />
        </mesh>
      </group>
    </group>
  );
});
MarathonTrack.displayName = 'MarathonTrack';
