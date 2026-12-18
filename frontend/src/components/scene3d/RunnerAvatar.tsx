import React, { useRef, useMemo, useEffect, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  AvatarAppearanceConfig,
  getAvatarArchetype,
} from './avatarArchetypes';
import {
  getFbxAvatarFile,
  loadFbxTemplate,
  instantiateFbxRunner,
  disposeFbxRunner,
  FbxRunnerInstance,
} from './fbxAvatarManager';

export type AvatarLoadStatus = 'loading' | 'ready' | 'error';

export interface RunnerAvatarProps {
  participantId: number | string;
  avatarId?: string;
  avatarSeed?: number | string;
  appearanceConfiguration?: Partial<AvatarAppearanceConfig>;
  participantName: string;
  earnedSteps: number;
  participantRank: number;
  isCurrentParticipant: boolean;
  isFocusedParticipant?: boolean;
  progressPercent: number; // 0 to 100
  laneIndex: number;
  totalLanes?: number;
  lateralOffset?: number;
  variantIndex?: number;
  loadPriority?: number;
  onLoadStatusChange?: (participantId: number | string, status: AvatarLoadStatus) => void;
}

// ---------------------------------------------------------------------------
// Shared Ground Disc & Halo Geometries (Zero per-instance geometry leaks)
// ---------------------------------------------------------------------------
const groundShadowGeo = new THREE.CircleGeometry(0.66, 20);
const haloRingGeo = new THREE.RingGeometry(0.84, 1.06, 36);
const shadowMat = new THREE.MeshBasicMaterial({
  color: '#000000',
  opacity: 0.32,
  transparent: true,
  depthWrite: false,
});
const userHaloMat = new THREE.MeshBasicMaterial({
  color: '#E11D48',
  side: THREE.DoubleSide,
  depthWrite: false,
});
const focusHaloMat = new THREE.MeshBasicMaterial({
  color: '#2563EB',
  side: THREE.DoubleSide,
  depthWrite: false,
});

// Clean Fallback Silhouette Geometries (used ONLY if FBX load fails after retries)
const fbHeadGeo = new THREE.SphereGeometry(0.17, 16, 16);
const fbTorsoGeo = new THREE.CapsuleGeometry(0.19, 0.36, 8, 14);
const fbArmGeo = new THREE.CapsuleGeometry(0.055, 0.36, 6, 10);
const fbLegGeo = new THREE.CapsuleGeometry(0.07, 0.56, 6, 12);

/**
 * High-DPI Name Card Texture (512x192) for crisp, non-pixelated typography at all zoom levels.
 * Displays:
 *   Line 1: #Rank · Name
 *   Line 2: X,XXX steps
 */
function createNametagTexture(
  name: string,
  steps: number,
  rank: number,
  isLoggedInUser: boolean,
  isFocused: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, 512, 192);

    // Subtle soft drop shadow inside canvas so cards stand out against asphalt & bright sky
    ctx.save();
    ctx.shadowColor = 'rgba(15, 23, 42, 0.38)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 5;

    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(14, 12, 484, 160, 28);
    } else {
      ctx.rect(14, 12, 484, 160);
    }

    if (isLoggedInUser) {
      ctx.fillStyle = '#E11D48'; // SUDHARVA pink highlight
    } else if (isFocused) {
      ctx.fillStyle = '#EFF6FF';
    } else {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.98)';
    }
    ctx.fill();
    ctx.restore();

    // Crisp card border
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(14, 12, 484, 160, 28);
    } else {
      ctx.rect(14, 12, 484, 160);
    }
    if (isLoggedInUser) {
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 6;
    } else if (isFocused) {
      ctx.strokeStyle = '#2563EB';
      ctx.lineWidth = 6;
    } else {
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 3.5;
    }
    ctx.stroke();

    // Name + Rank headline (auto-fit if long name)
    const cleanName = name.length > 15 ? `${name.slice(0, 14)}…` : name;
    const titleText = `#${rank} · ${cleanName}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    let titleFontSize = 44;
    ctx.font = `800 ${titleFontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
    while (ctx.measureText(titleText).width > 440 && titleFontSize > 28) {
      titleFontSize -= 2;
      ctx.font = `800 ${titleFontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
    }

    ctx.fillStyle = isLoggedInUser ? '#FFFFFF' : '#0F172A';
    ctx.fillText(titleText, 256, 68);

    // Step counter subline
    ctx.font = '700 31px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = isLoggedInUser ? '#FFF1F2' : isFocused ? '#1D4ED8' : '#334155';
    ctx.fillText(`${steps.toLocaleString()} steps`, 256, 126);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 4;
  return texture;
}

/**
 * Clean fallback humanoid silhouette rendered ONLY when an FBX fails to download.
 */
const FallbackRunnerSilhouette: React.FC<{
  jerseyColor: string;
  shortsColor: string;
  skinColor: string;
  isCurrentParticipant: boolean;
}> = React.memo(({ jerseyColor, shortsColor, skinColor, isCurrentParticipant }) => {
  const mats = useMemo(
    () => ({
      jersey: new THREE.MeshStandardMaterial({
        color: jerseyColor,
        roughness: 0.55,
        emissive: isCurrentParticipant ? '#E11D48' : '#000000',
        emissiveIntensity: isCurrentParticipant ? 0.25 : 0,
      }),
      shorts: new THREE.MeshStandardMaterial({ color: shortsColor, roughness: 0.7 }),
      skin: new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.65 }),
    }),
    [jerseyColor, shortsColor, skinColor, isCurrentParticipant]
  );

  useEffect(() => {
    return () => {
      mats.jersey.dispose();
      mats.shorts.dispose();
      mats.skin.dispose();
    };
  }, [mats]);

  return (
    <group>
      <mesh geometry={fbHeadGeo} material={mats.skin} position={[0, 1.72, 0]} />
      <mesh geometry={fbTorsoGeo} material={mats.jersey} position={[0, 1.24, 0]} />
      <mesh geometry={fbArmGeo} material={mats.skin} position={[-0.26, 1.24, 0.06]} rotation={[0.35, 0, 0]} />
      <mesh geometry={fbArmGeo} material={mats.skin} position={[0.26, 1.24, -0.06]} rotation={[-0.35, 0, 0]} />
      <mesh geometry={fbLegGeo} material={mats.shorts} position={[-0.11, 0.52, -0.05]} rotation={[-0.25, 0, 0]} />
      <mesh geometry={fbLegGeo} material={mats.shorts} position={[0.11, 0.52, 0.05]} rotation={[0.25, 0, 0]} />
    </group>
  );
});
FallbackRunnerSilhouette.displayName = 'FallbackRunnerSilhouette';

export const RunnerAvatar: React.FC<RunnerAvatarProps> = React.memo(({
  participantId,
  avatarId,
  avatarSeed,
  appearanceConfiguration,
  participantName,
  earnedSteps,
  participantRank,
  isCurrentParticipant,
  isFocusedParticipant = false,
  progressPercent,
  laneIndex,
  totalLanes = 6,
  lateralOffset = 0,
  variantIndex = 0,
  loadPriority,
  onLoadStatusChange,
}) => {
  const { camera } = useThree();
  const runnerGroup = useRef<THREE.Group>(null);
  const fbxRunnerRef = useRef<FbxRunnerInstance | null>(null);
  const worldPosVec = useRef(new THREE.Vector3());

  const [loadStatus, setLoadStatus] = useState<AvatarLoadStatus>('loading');
  const [fbxRunner, setFbxRunner] = useState<FbxRunnerInstance | null>(null);

  // Target Z position mapping (Start line at Z = -58, Finish arch at Z = +72)
  const targetZ = useMemo(() => {
    const startZ = -58;
    const finishZ = 72;
    const clamped = Math.min(100, Math.max(0, progressPercent));
    return startZ + (clamped / 100) * (finishZ - startZ);
  }, [progressPercent]);

  // Lane X position across track width 24m (6 lanes -> 4.0m each) plus natural lateral offset
  const laneX = useMemo(() => {
    const roadWidth = 24;
    const laneWidth = roadWidth / 6;
    return (laneIndex - (totalLanes - 1) / 2) * laneWidth + lateralOffset;
  }, [laneIndex, totalLanes, lateralOffset]);

  // Archetype colors (also used to tint reused avatar variants cleanly)
  const archetype = useMemo(
    () => getAvatarArchetype(avatarId, participantId, avatarSeed),
    [avatarId, participantId, avatarSeed]
  );
  const appearance: AvatarAppearanceConfig = useMemo(
    () => ({ ...archetype.defaults, ...appearanceConfiguration }),
    [archetype, appearanceConfiguration]
  );

  // Load, clone & fully initialize FBX runner before revealing it
  useEffect(() => {
    let isMounted = true;
    const fbxFile = getFbxAvatarFile(avatarId, participantId, avatarSeed);
    const priority = loadPriority ?? (isCurrentParticipant ? 100 : isFocusedParticipant ? 80 : Math.max(1, 50 - participantRank));

    setLoadStatus('loading');
    onLoadStatusChange?.(participantId, 'loading');

    loadFbxTemplate(fbxFile, priority)
      .then((template) => {
        if (!isMounted) return;
        const phaseOffset = laneIndex * 0.13 + (participantRank % 5) * 0.09;
        const runner = instantiateFbxRunner(
          template,
          1.0,
          phaseOffset,
          variantIndex,
          appearance.jerseyColor
        );

        // Dispose any previous instance before swapping
        disposeFbxRunner(fbxRunnerRef.current);
        fbxRunnerRef.current = runner;
        setFbxRunner(runner);
        setLoadStatus('ready');
        onLoadStatusChange?.(participantId, 'ready');
      })
      .catch((err) => {
        if (!isMounted) return;
        console.warn(`[RunnerAvatar] Failed to load FBX (${fbxFile}) for ${participantName}:`, err);
        setLoadStatus('error');
        onLoadStatusChange?.(participantId, 'error');
      });

    return () => {
      isMounted = false;
      disposeFbxRunner(fbxRunnerRef.current);
      fbxRunnerRef.current = null;
    };
  }, [avatarId, avatarSeed, participantId, participantName, variantIndex, appearance.jerseyColor]);

  // High-DPI Nameplate Sprite
  const nametagSprite = useMemo(() => {
    if (typeof document === 'undefined') return null;
    const tex = createNametagTexture(
      participantName,
      earnedSteps,
      participantRank,
      isCurrentParticipant,
      isFocusedParticipant
    );
    const spriteMat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(spriteMat);
    // Raised cleanly above 2.30 m avatar head + staggered across adjacent lanes
    const staggerY = (laneIndex % 2) * 0.24 + (isCurrentParticipant ? 0.18 : isFocusedParticipant ? 0.15 : 0);
    sprite.position.set(0, 2.86 + staggerY, 0);
    sprite.scale.set(2.5, 0.94, 1);
    return sprite;
  }, [participantName, earnedSteps, participantRank, isCurrentParticipant, isFocusedParticipant, laneIndex]);

  useEffect(() => {
    return () => {
      if (nametagSprite) {
        nametagSprite.material.map?.dispose();
        nametagSprite.material.dispose();
      }
    };
  }, [nametagSprite]);

  // Animation update + smooth Z progress + distance-adaptive nameplate scaling
  useFrame((_, delta) => {
    if (!runnerGroup.current) return;

    const clampedDelta = Math.min(delta, 0.05); // Prevent jump after tab switch

    if (fbxRunnerRef.current) {
      fbxRunnerRef.current.mixer.update(clampedDelta);
    }

    // Smooth longitudinal progress interpolation
    runnerGroup.current.position.z = THREE.MathUtils.lerp(
      runnerGroup.current.position.z,
      targetZ,
      clampedDelta * 4.0
    );
    runnerGroup.current.position.x = laneX;

    // Distance-compensated nameplate scale + overhead Top View offset so avatars stay visible
    if (nametagSprite) {
      runnerGroup.current.getWorldPosition(worldPosVec.current);
      const dist = camera.position.distanceTo(worldPosVec.current);

      // Detect overhead / Top View angle (heightRatio -> 1.0 when camera looks straight down)
      const heightRatio = THREE.MathUtils.clamp(
        (camera.position.y - worldPosVec.current.y) / Math.max(0.1, dist),
        0,
        1
      );
      const overheadBlend = THREE.MathUtils.smoothstep(heightRatio, 0.55, 0.9);

      const staggerY =
        (laneIndex % 2) * 0.24 + (isCurrentParticipant ? 0.18 : isFocusedParticipant ? 0.15 : 0);
      const baseTopY = 2.86 + staggerY;

      // In Top View, shift nameplate cleanly behind the runner (-Z) so their full body & halo remain unobstructed
      nametagSprite.position.set(
        0,
        baseTopY - 1.55 * overheadBlend,
        -1.75 * overheadBlend
      );

      const mult = THREE.MathUtils.clamp(0.68 + dist * 0.044, 0.72, 2.1);
      const overheadScaleFactor = 1 - 0.30 * overheadBlend;
      const baseH = isCurrentParticipant ? 0.96 : isFocusedParticipant ? 0.90 : 0.80;
      const aspect = 512 / 192;
      const finalH = baseH * mult * overheadScaleFactor;
      nametagSprite.scale.set(finalH * aspect, finalH, 1);

      // Priority draw order: current user > focused > closer runners
      nametagSprite.renderOrder = isCurrentParticipant
        ? 100
        : isFocusedParticipant
          ? 90
          : Math.max(1, Math.round(70 - Math.min(68, dist)));

      // Softly fade & hide distant low-priority labels so 25 runners remain readable without crowding
      const mat = nametagSprite.material as THREE.SpriteMaterial;
      if (!isCurrentParticipant && !isFocusedParticipant) {
        const opacity = dist > 40 ? THREE.MathUtils.clamp(1 - (dist - 40) / 15, 0, 0.96) : 0.96;
        mat.opacity = opacity;
        nametagSprite.visible = opacity > 0.08;
      } else {
        mat.opacity = 1.0;
        nametagSprite.visible = true;
      }
    }
  });

  // Never render incomplete placeholder mannequins while loading
  if (loadStatus === 'loading') {
    return null;
  }

  return (
    <group ref={runnerGroup} position={[laneX, 0, targetZ]}>
      {/* Crisp High-DPI Name Card */}
      {nametagSprite && <primitive object={nametagSprite} />}

      {/* Current User Pink Halo Ring or Selected Focus Blue Halo Ring */}
      {isCurrentParticipant && (
        <mesh
          geometry={haloRingGeo}
          material={userHaloMat}
          position={[0, 0.032, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        />
      )}
      {!isCurrentParticipant && isFocusedParticipant && (
        <mesh
          geometry={haloRingGeo}
          material={focusHaloMat}
          position={[0, 0.032, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        />
      )}

      {/* Ground Contact Shadow */}
      <mesh
        geometry={groundShadowGeo}
        material={shadowMat}
        position={[0, 0.016, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      />

      {/* Fully Initialized Normalized Mixamo Humanoid Model OR Clean Error Fallback */}
      {loadStatus === 'ready' && fbxRunner ? (
        <primitive object={fbxRunner.instance} />
      ) : (
        <group scale={[1.18, 1.18, 1.18]}>
          <FallbackRunnerSilhouette
            jerseyColor={appearance.jerseyColor}
            shortsColor={appearance.shortsColor}
            skinColor={appearance.skinColor}
            isCurrentParticipant={isCurrentParticipant}
          />
        </group>
      )}
    </group>
  );
});
RunnerAvatar.displayName = 'RunnerAvatar';
