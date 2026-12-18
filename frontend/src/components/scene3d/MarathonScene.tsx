import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Canvas, useThree, useFrame } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import {
  RotateCcw,
  Eye,
  Layers,
  ArrowRight,
  Grid3x3,
  ZoomIn,
  ZoomOut,
  Users,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import { MarathonTrack } from './MarathonTrack';
import { RunnerAvatar, AvatarLoadStatus } from './RunnerAvatar';
import {
  preloadFbxAvatar,
  assignDistributedAvatars,
  AssignedRunnerAvatar,
  resolveValidAvatarId,
} from './fbxAvatarManager';
import { Track2DFallback } from './Track2DFallback';
import { TrackLoadingPlaceholder } from './TrackLoadingPlaceholder';
import { LeaderboardEntry } from '../../types';

// ---------------------------------------------------------------------------
// Camera Constants & Types
// ---------------------------------------------------------------------------
export const VISIBLE_RUNNER_COUNT = 25;
export const MOBILE_VISIBLE_RUNNER_COUNT = 15;

const MIN_ZOOM_DISTANCE = 2.4;
const MAX_ZOOM_DISTANCE = 44;
const TRACK_START_Z = -58;
const TRACK_FINISH_Z = 72;
const TRACK_LENGTH = TRACK_FINISH_Z - TRACK_START_Z; // 130 m
const ROAD_WIDTH = 24;
const LANE_COUNT = 6;
const MIN_SAME_LANE_Z_GAP = 3.6;

export interface CameraGoal {
  active: boolean;
  position: THREE.Vector3;
  target: THREE.Vector3;
}

export interface CameraPreset {
  id: 'race' | 'front' | 'side' | 'top';
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

// Preserves user's camera zoom/orbit/focus across SPA navigation away and back
let persistedSceneCamera: {
  position: [number, number, number];
  target: [number, number, number];
  presetId: CameraPreset['id'];
  focusedRunnerId: number | string | null;
} | null = null;

// ---------------------------------------------------------------------------
// Helper: deterministic collision-aware multi-lane track coordinates
// ---------------------------------------------------------------------------
export interface RunnerTrackLayout {
  x: number;
  z: number;
  lane: number;
  lateralOffset: number;
}

function stableHashNumber(value: string | number): number {
  const str = String(value);
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function getRunnerLaneIndex(runner: LeaderboardEntry): number {
  if (runner.is_logged_in_user) return 2; // Highlighted user in central lane
  const laneSequence = [4, 1, 5, 0, 3, 1, 4, 5, 3, 0, 4, 1, 5, 3];
  const seedHash = stableHashNumber(`${runner.id}:${runner.avatar_seed ?? ''}`);
  const index = (seedHash + Math.abs(runner.rank)) % laneSequence.length;
  return laneSequence[index] ?? 1;
}

function getRunnerTrackCoords(runner: LeaderboardEntry): { x: number; z: number; lane: number } {
  const lane = getRunnerLaneIndex(runner);
  const laneWidth = ROAD_WIDTH / LANE_COUNT;
  const x = (lane - (LANE_COUNT - 1) / 2) * laneWidth;
  const pct = Math.min(100, Math.max(0, Number(runner.completion_percentage ?? 0)));
  const z = TRACK_START_Z + (pct / 100) * TRACK_LENGTH;
  return { x, z, lane };
}

/**
 * Distributes all visible runners naturally across the 6 lanes:
 * - Z strictly reflects backend completion_percentage (never randomized).
 * - Avoids placing two runners inside the same lane within 3.6 m of each other.
 * - Adds deterministic subtle lateral offset (±0.48 m) within each 4.0 m lane
 *   so runners do not stand in rigid geometric rows or columns.
 */
function computeNaturalRunnerLayouts(
  runners: LeaderboardEntry[]
): Map<string | number, RunnerTrackLayout> {
  const layoutMap = new Map<string | number, RunnerTrackLayout>();
  const laneWidth = ROAD_WIDTH / LANE_COUNT;
  const laneOccupiedZ: number[][] = Array.from({ length: LANE_COUNT }, () => []);

  // Place logged-in user first so they anchor central lane 2 cleanly
  const ordered = [...runners].sort((a, b) => {
    if (a.is_logged_in_user !== b.is_logged_in_user) return a.is_logged_in_user ? -1 : 1;
    return b.steps_earned - a.steps_earned || a.rank - b.rank;
  });

  for (const runner of ordered) {
    const pct = Math.min(100, Math.max(0, Number(runner.completion_percentage ?? 0)));
    const z = TRACK_START_Z + (pct / 100) * TRACK_LENGTH;
    const hash = stableHashNumber(`${runner.id}:${runner.avatar_seed ?? runner.bib_number}`);
    const preferredLane = getRunnerLaneIndex(runner);

    // Deterministic candidate lane probe order starting from preferredLane
    const candidates: number[] = runner.is_logged_in_user
      ? [2, 3, 1, 4, 0, 5]
      : Array.from({ length: LANE_COUNT }, (_, step) => {
          const stride = (hash % 2 === 0 ? 1 : -1) * step;
          return ((preferredLane + stride) % LANE_COUNT + LANE_COUNT) % LANE_COUNT;
        });

    let chosenLane = candidates[0];
    let bestMinDist = -1;

    for (const lane of candidates) {
      const existingZ = laneOccupiedZ[lane];
      const minDist =
        existingZ.length === 0
          ? Infinity
          : Math.min(...existingZ.map((oz) => Math.abs(oz - z)));

      if (minDist >= MIN_SAME_LANE_Z_GAP) {
        chosenLane = lane;
        break;
      }
      if (minDist > bestMinDist) {
        bestMinDist = minDist;
        chosenLane = lane;
      }
    }

    laneOccupiedZ[chosenLane].push(z);

    // Subtle deterministic lateral jitter (±0.48 m inside 4.0 m lane)
    const rawOffset = runner.is_logged_in_user
      ? 0
      : (((hash >> 4) % 100) / 99 - 0.5) * 0.96;
    const lateralOffset = Number(rawOffset.toFixed(2));
    const x = (chosenLane - (LANE_COUNT - 1) / 2) * laneWidth + lateralOffset;

    layoutMap.set(runner.id, { x, z, lane: chosenLane, lateralOffset });
  }

  return layoutMap;
}

// ---------------------------------------------------------------------------
// CameraController — Event-Driven Lerp + Ground Bounds Clamping
// Never resets user zoom or orbit during React updates!
// ---------------------------------------------------------------------------
interface CameraControllerProps {
  goalRef: React.MutableRefObject<CameraGoal>;
  controlsRef: React.RefObject<OrbitControlsImpl>;
  initialPosition: [number, number, number];
  initialTarget: [number, number, number];
}

const CameraController: React.FC<CameraControllerProps> = ({
  goalRef,
  controlsRef,
  initialPosition,
  initialTarget,
}) => {
  const { camera } = useThree();
  const didInitRef = useRef(false);

  // Set initial camera pose exactly once on mount
  useEffect(() => {
    if (didInitRef.current) return;
    didInitRef.current = true;
    camera.position.set(...initialPosition);
    if (controlsRef.current) {
      controlsRef.current.target.set(...initialTarget);
      controlsRef.current.update();
    }
  }, [camera, controlsRef, initialPosition, initialTarget]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;

    const clampedDelta = Math.min(delta, 0.05);

    // Only animate camera when an explicit preset / focus / zoom button triggered a goal
    if (goalRef.current.active) {
      const alpha = 1 - Math.exp(-9.0 * clampedDelta);
      camera.position.lerp(goalRef.current.position, alpha);
      controls.target.lerp(goalRef.current.target, alpha);

      const posDist = camera.position.distanceTo(goalRef.current.position);
      const tgtDist = controls.target.distanceTo(goalRef.current.target);
      if (posDist < 0.06 && tgtDist < 0.06) {
        camera.position.copy(goalRef.current.position);
        controls.target.copy(goalRef.current.target);
        goalRef.current.active = false;
      }
      controls.update();
    }

    // Enforce ground & track safety bounds so camera never clips below the asphalt or far outside track
    controls.target.x = THREE.MathUtils.clamp(controls.target.x, -12, 12);
    controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0.85, 3.6);
    controls.target.z = THREE.MathUtils.clamp(controls.target.z, TRACK_START_Z - 4, TRACK_FINISH_Z + 4);

    if (camera.position.y < 0.9) {
      camera.position.y = 0.9;
    }
  });

  // Save current camera position & target when unmounting (e.g. navigating to Leaderboard)
  useEffect(() => {
    return () => {
      const controls = controlsRef.current;
      if (controls) {
        persistedSceneCamera = {
          position: [camera.position.x, camera.position.y, camera.position.z],
          target: [controls.target.x, controls.target.y, controls.target.z],
          presetId: persistedSceneCamera?.presetId ?? 'race',
          focusedRunnerId: persistedSceneCamera?.focusedRunnerId ?? null,
        };
      }
    };
  }, [camera, controlsRef]);

  return null;
};

// ---------------------------------------------------------------------------
// Memoized SceneWorld so UI overlay state updates never re-reconcile Canvas children
// ---------------------------------------------------------------------------
interface SceneWorldProps {
  cameraRef: React.MutableRefObject<THREE.PerspectiveCamera | null>;
  controlsRef: React.RefObject<OrbitControlsImpl>;
  cameraGoalRef: React.MutableRefObject<CameraGoal>;
  initialPosition: [number, number, number];
  initialTarget: [number, number, number];
  displayRunners: LeaderboardEntry[];
  distributedAvatars: Map<string | number, AssignedRunnerAvatar>;
  runnerLayouts: Map<string | number, RunnerTrackLayout>;
  currentUserRank: number;
  focusedRunnerId: number | string | null;
  onOrbitStart: () => void;
  onOrbitEnd: () => void;
  onAvatarLoadStatus: (id: number | string, status: AvatarLoadStatus) => void;
}

const SceneWorld: React.FC<SceneWorldProps> = React.memo(({
  cameraRef,
  controlsRef,
  cameraGoalRef,
  initialPosition,
  initialTarget,
  displayRunners,
  distributedAvatars,
  runnerLayouts,
  currentUserRank,
  focusedRunnerId,
  onOrbitStart,
  onOrbitEnd,
  onAvatarLoadStatus,
}) => {
  return (
    <>
      <color attach="background" args={['#EEF2F6']} />
      <fog attach="fog" args={['#E2E8F0', 55, 135]} />

      <hemisphereLight args={['#FFFFFF', '#94A3B8', 1.15]} />
      <directionalLight position={[-15, 28, -25]} intensity={1.45} color="#FFFBF5" />
      <directionalLight position={[14, 16, 40]} intensity={0.95} color="#E0F2FE" />
      <directionalLight position={[0, 12, -45]} intensity={0.65} color="#FFE4E6" />

      <PerspectiveCamera
        ref={cameraRef}
        makeDefault
        position={initialPosition}
        fov={52}
        near={0.4}
        far={260}
      />

      <CameraController
        goalRef={cameraGoalRef}
        controlsRef={controlsRef}
        initialPosition={initialPosition}
        initialTarget={initialTarget}
      />

      <OrbitControls
        ref={controlsRef}
        onStart={onOrbitStart}
        onEnd={onOrbitEnd}
        maxPolarAngle={Math.PI / 2.12}
        minPolarAngle={Math.PI / 14}
        minDistance={MIN_ZOOM_DISTANCE}
        maxDistance={MAX_ZOOM_DISTANCE}
        enableDamping
        dampingFactor={0.08}
        enableZoom={true}
        zoomSpeed={0.95}
        enablePan={true}
        panSpeed={0.85}
        screenSpacePanning={false}
      />

      <MarathonTrack />

      {displayRunners.map((runner) => {
        const layout = runnerLayouts.get(runner.id) ?? {
          ...getRunnerTrackCoords(runner),
          lateralOffset: 0,
        };
        const assigned = distributedAvatars.get(runner.id);
        const rankDelta = Math.abs(runner.rank - currentUserRank);
        const priority = runner.is_logged_in_user
          ? 100
          : focusedRunnerId === runner.id
            ? 85
            : Math.max(10, 72 - rankDelta * 3);
        return (
          <RunnerAvatar
            key={runner.id}
            participantId={runner.id}
            avatarId={assigned?.validAvatarId ?? runner.avatar_id}
            avatarSeed={runner.avatar_seed}
            appearanceConfiguration={runner.appearance_configuration}
            participantName={runner.name}
            participantRank={runner.rank}
            earnedSteps={runner.steps_earned}
            progressPercent={Number(runner.completion_percentage)}
            laneIndex={layout.lane}
            totalLanes={LANE_COUNT}
            lateralOffset={layout.lateralOffset}
            variantIndex={assigned?.variantIndex ?? 0}
            loadPriority={priority}
            isCurrentParticipant={runner.is_logged_in_user}
            isFocusedParticipant={focusedRunnerId === runner.id}
            onLoadStatusChange={onAvatarLoadStatus}
          />
        );
      })}
    </>
  );
});
SceneWorld.displayName = 'SceneWorld';

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------
interface MarathonSceneProps {
  participants: LeaderboardEntry[];
  selectedBib?: string;
  runnersAheadCount?: number;
  runnersBehindCount?: number;
  visibleRunnerCount?: number;
  desktopMaxAhead?: number;
  desktopMaxBehind?: number;
  mobileMaxAhead?: number;
  mobileMaxBehind?: number;
}

// ---------------------------------------------------------------------------
// Main Marathon Scene
// ---------------------------------------------------------------------------
export const MarathonScene: React.FC<MarathonSceneProps> = ({
  participants,
  selectedBib,
  runnersAheadCount,
  runnersBehindCount,
  visibleRunnerCount,
  desktopMaxAhead = 12,
  desktopMaxBehind = 12,
  mobileMaxAhead = 7,
  mobileMaxBehind = 7,
}) => {
  const [hasWebGLError, setHasWebGLError] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [activePresetId, setActivePresetId] = useState<CameraPreset['id']>(
    persistedSceneCamera?.presetId ?? 'race'
  );
  const [focusedRunnerId, setFocusedRunnerId] = useState<number | string | null>(
    persistedSceneCamera?.focusedRunnerId ?? null
  );
  const [isRunnerListOpen, setIsRunnerListOpen] = useState(false);
  const [loadMap, setLoadMap] = useState<Record<string, AvatarLoadStatus>>({});

  const controlsRef = useRef<OrbitControlsImpl>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);

  // WebGL support check
  useEffect(() => {
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
      if (!gl) setHasWebGLError(true);
      else setIsReady(true);
    } catch {
      setHasWebGLError(true);
    }
  }, []);

  // Responsive breakpoint (default drawer open on wide desktop, compact closed on mobile/tablet)
  useEffect(() => {
    const updateBreakpoint = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
    };
    updateBreakpoint();
    window.addEventListener('resize', updateBreakpoint);
    return () => window.removeEventListener('resize', updateBreakpoint);
  }, []);

  // Current logged-in participant
  const currentUser = useMemo(() => {
    return (
      participants.find(
        (p) => p.is_logged_in_user || (selectedBib && p.bib_number === selectedBib)
      ) || participants[0]
    );
  }, [participants, selectedBib]);

  // Early preload for the logged-in runner so the 3D scene unlocks immediately
  useEffect(() => {
    if (currentUser) {
      const validId = resolveValidAvatarId(
        currentUser.avatar_id,
        currentUser.id,
        currentUser.avatar_seed
      );
      preloadFbxAvatar(validId, currentUser.id, 100);
    }
  }, [currentUser?.id, currentUser?.avatar_id, currentUser?.avatar_seed]);

  // Currently inspected / focused runner (defaults to currentUser until user picks someone else)
  const inspectedRunner = useMemo(() => {
    if (focusedRunnerId !== null) {
      const found = participants.find((p) => p.id === focusedRunnerId);
      if (found) return found;
    }
    return currentUser;
  }, [participants, focusedRunnerId, currentUser]);

  // Nearby participant window: up to VISIBLE_RUNNER_COUNT (25 on desktop: 12 ahead + user + 12 behind)
  // Gracefully tops up from opposite side near rank edges without inventing fake participants
  const displayRunners = useMemo(() => {
    const targetTotal = visibleRunnerCount ?? (isMobile ? MOBILE_VISIBLE_RUNNER_COUNT : VISIBLE_RUNNER_COUNT);
    const maxAhead = isMobile ? mobileMaxAhead : desktopMaxAhead;
    const maxBehind = isMobile ? mobileMaxBehind : desktopMaxBehind;

    if (!currentUser) {
      return participants.slice(0, targetTotal);
    }

    const currentRank = currentUser.rank;
    const allAhead = participants
      .filter((p) => p.id !== currentUser.id && p.rank < currentRank)
      .sort((a, b) => b.rank - a.rank);

    const allBehind = participants
      .filter((p) => p.id !== currentUser.id && p.rank > currentRank)
      .sort((a, b) => a.rank - b.rank);

    let aheadRunners = allAhead.slice(0, maxAhead);
    let behindRunners = allBehind.slice(0, maxBehind);

    // Near top or bottom of rankings, fill remaining visible slots from available participants
    const deficit = Math.max(0, targetTotal - (aheadRunners.length + 1 + behindRunners.length));
    if (deficit > 0) {
      if (aheadRunners.length < maxAhead && allBehind.length > behindRunners.length) {
        behindRunners = allBehind.slice(0, behindRunners.length + deficit);
      } else if (behindRunners.length < maxBehind && allAhead.length > aheadRunners.length) {
        aheadRunners = allAhead.slice(0, aheadRunners.length + deficit);
      }
    }

    const baseList = [...aheadRunners, currentUser, ...behindRunners].slice(0, targetTotal);

    if (inspectedRunner && !baseList.some((r) => r.id === inspectedRunner.id)) {
      baseList.push(inspectedRunner);
    }

    return baseList.sort((a, b) => b.steps_earned - a.steps_earned);
  }, [
    participants,
    currentUser,
    inspectedRunner,
    isMobile,
    visibleRunnerCount,
    desktopMaxAhead,
    desktopMaxBehind,
    mobileMaxAhead,
    mobileMaxBehind,
  ]);

  // Distribute all 14 valid humanoid FBX models before reusing any
  const distributedAvatars = useMemo(
    () => assignDistributedAvatars(displayRunners),
    [displayRunners]
  );

  // Collision-aware multi-lane positions
  const runnerLayouts = useMemo(
    () => computeNaturalRunnerLayouts(displayRunners),
    [displayRunners]
  );

  // Track loading readiness across visible runners
  const handleAvatarLoadStatus = useCallback(
    (participantId: number | string, status: AvatarLoadStatus) => {
      const key = String(participantId);
      setLoadMap((prev) => {
        if (prev[key] === status) return prev;
        return { ...prev, [key]: status };
      });
    },
    []
  );

  const loadingStats = useMemo(() => {
    const total = displayRunners.length;
    let settled = 0;
    for (const r of displayRunners) {
      const st = loadMap[String(r.id)];
      if (st === 'ready' || st === 'error') settled++;
    }
    const currentStatus = currentUser ? loadMap[String(currentUser.id)] : undefined;
    const isCurrentUserSettled = currentUser
      ? currentStatus === 'ready' || currentStatus === 'error'
      : settled > 0;

    return {
      total,
      settled,
      isCurrentUserPending: total > 0 && !isCurrentUserSettled,
      isSyncingCompetitors: isCurrentUserSettled && settled < total,
    };
  }, [displayRunners, loadMap, currentUser]);

  // Helper to build camera presets around any target runner
  const buildPresetsForRunner = useCallback(
    (runner: LeaderboardEntry | undefined): CameraPreset[] => {
      const coords = runner
        ? runnerLayouts.get(runner.id) ?? getRunnerTrackCoords(runner)
        : { x: 0, z: 7, lane: 2 };
      const { x, z } = coords;
      return [
        {
          id: 'race',
          label: 'Race View',
          position: [x * 0.45, 4.7, z - 10.0],
          target: [x * 0.35, 1.5, z + 5.0],
        },
        {
          id: 'front',
          label: 'Front',
          position: [x * 0.4, 2.6, z + 8.5],
          target: [x, 1.5, z],
        },
        {
          id: 'side',
          label: 'Side',
          position: [x + 12.0, 3.0, z],
          target: [x, 1.45, z],
        },
        {
          id: 'top',
          label: 'Top',
          position: [x, 23.0, z + 1.5],
          target: [x, 0.9, z + 1.5],
        },
      ];
    },
    [runnerLayouts]
  );

  // Compute initial pose (restores previous camera pose across SPA route changes if saved)
  const initialPose = useMemo(() => {
    if (persistedSceneCamera) {
      return {
        position: persistedSceneCamera.position,
        target: persistedSceneCamera.target,
      };
    }
    const presets = buildPresetsForRunner(currentUser);
    return presets[0];
    // Intentionally locked to mount-time target so subsequent state updates NEVER reset zoom
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cameraGoalRef = useRef<CameraGoal>({
    active: false,
    position: new THREE.Vector3(...initialPose.position),
    target: new THREE.Vector3(...initialPose.target),
  });

  // Trigger smooth camera transition to a specific preset around the active inspected runner
  const handleSelectPreset = useCallback(
    (presetId: CameraPreset['id']) => {
      setActivePresetId(presetId);
      const presets = buildPresetsForRunner(inspectedRunner);
      const chosen = presets.find((p) => p.id === presetId) || presets[0];
      cameraGoalRef.current.position.set(...chosen.position);
      cameraGoalRef.current.target.set(...chosen.target);
      cameraGoalRef.current.active = true;
      persistedSceneCamera = {
        position: chosen.position,
        target: chosen.target,
        presetId,
        focusedRunnerId,
      };
    },
    [buildPresetsForRunner, inspectedRunner, focusedRunnerId]
  );

  // Focus camera smoothly on a chosen participant from the scrollable list
  const handleSelectRunner = useCallback(
    (runner: LeaderboardEntry) => {
      setFocusedRunnerId(runner.id);
      const presets = buildPresetsForRunner(runner);
      const chosen = presets.find((p) => p.id === activePresetId) || presets[0];
      cameraGoalRef.current.position.set(...chosen.position);
      cameraGoalRef.current.target.set(...chosen.target);
      cameraGoalRef.current.active = true;
      persistedSceneCamera = {
        position: chosen.position,
        target: chosen.target,
        presetId: activePresetId,
        focusedRunnerId: runner.id,
      };
    },
    [buildPresetsForRunner, activePresetId]
  );

  // Reset camera & focus back to the current logged-in participant's Race View
  const handleResetCamera = useCallback(() => {
    setFocusedRunnerId(null);
    setActivePresetId('race');
    const presets = buildPresetsForRunner(currentUser);
    const racePreset = presets[0];
    cameraGoalRef.current.position.set(...racePreset.position);
    cameraGoalRef.current.target.set(...racePreset.target);
    cameraGoalRef.current.active = true;
    persistedSceneCamera = {
      position: racePreset.position,
      target: racePreset.target,
      presetId: 'race',
      focusedRunnerId: null,
    };
  }, [buildPresetsForRunner, currentUser]);

  // Persistent Zoom In (+) / Zoom Out (-) button actions
  const handleZoomStep = useCallback((direction: 'in' | 'out') => {
    const controls = controlsRef.current;
    const cam = cameraRef.current;
    if (!controls || !cam) return;

    const currentTarget = cameraGoalRef.current.active
      ? cameraGoalRef.current.target.clone()
      : controls.target.clone();
    const currentPos = cameraGoalRef.current.active
      ? cameraGoalRef.current.position.clone()
      : cam.position.clone();

    const offset = currentPos.clone().sub(currentTarget);
    const dist = offset.length();
    if (dist < 0.001) return;

    const factor = direction === 'in' ? 0.7 : 1.42;
    const nextDist = THREE.MathUtils.clamp(dist * factor, MIN_ZOOM_DISTANCE, MAX_ZOOM_DISTANCE);
    offset.setLength(nextDist);

    const nextPos = currentTarget.clone().add(offset);
    nextPos.y = Math.max(0.95, nextPos.y);

    cameraGoalRef.current.target.copy(currentTarget);
    cameraGoalRef.current.position.copy(nextPos);
    cameraGoalRef.current.active = true;
  }, []);

  // Scroll / Pan smoothly forward or backward along the marathon track
  const handlePanTrack = useCallback((deltaZ: number) => {
    const controls = controlsRef.current;
    const cam = cameraRef.current;
    if (!controls || !cam) return;

    const currentTarget = cameraGoalRef.current.active
      ? cameraGoalRef.current.target.clone()
      : controls.target.clone();
    const currentPos = cameraGoalRef.current.active
      ? cameraGoalRef.current.position.clone()
      : cam.position.clone();

    const clampedTargetZ = THREE.MathUtils.clamp(
      currentTarget.z + deltaZ,
      TRACK_START_Z,
      TRACK_FINISH_Z
    );
    const actualDeltaZ = clampedTargetZ - currentTarget.z;

    currentTarget.z += actualDeltaZ;
    currentPos.z += actualDeltaZ;

    cameraGoalRef.current.target.copy(currentTarget);
    cameraGoalRef.current.position.copy(currentPos);
    cameraGoalRef.current.active = true;
  }, []);

  // Cancel scripted camera animation immediately when user grabs controls or wheels
  const handleOrbitStart = useCallback(() => {
    cameraGoalRef.current.active = false;
  }, []);

  // Persist user's manual zoom/orbit pose silently without re-rendering
  const handleOrbitEnd = useCallback(() => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    persistedSceneCamera = {
      position: [cam.position.x, cam.position.y, cam.position.z],
      target: [ctrl.target.x, ctrl.target.y, ctrl.target.z],
      presetId: activePresetId,
      focusedRunnerId,
    };
  }, [activePresetId, focusedRunnerId]);

  const aheadBadge = runnersAheadCount ?? 34;
  const behindBadge = runnersBehindCount ?? 80;

  // All runners sorted by rank for the scrollable inspector panel
  const sortedParticipants = useMemo(
    () => [...participants].sort((a, b) => a.rank - b.rank),
    [participants]
  );

  if (hasWebGLError) {
    return <Track2DFallback participants={participants} />;
  }

  const presetButtons: { id: CameraPreset['id']; label: string; icon: React.ReactNode }[] = [
    { id: 'race', label: 'Race View', icon: <Eye className="w-3 h-3" /> },
    { id: 'front', label: 'Front', icon: <ArrowRight className="w-3 h-3" /> },
    { id: 'side', label: 'Side', icon: <Layers className="w-3 h-3" /> },
    { id: 'top', label: 'Top', icon: <Grid3x3 className="w-3 h-3" /> },
  ];

  return (
    <div className="relative w-full h-[500px] sm:h-[550px] rounded-3xl overflow-hidden clean-card border border-slate-200 shadow-md select-none">

      {/* ---------------------------------------------------------------- */}
      {/* TOP-LEFT — Live 3D badge + Focused runner indicator               */}
      {/* ---------------------------------------------------------------- */}
      <div className="absolute top-3.5 left-3.5 z-20 flex flex-wrap items-center gap-2 pointer-events-none">
        <div className="flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-white/95 backdrop-blur-md border border-slate-200 shadow-sm text-xs font-bold text-slate-700">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
          <span>Live 3D Virtual Marathon</span>
          <span className="text-[11px] text-slate-400 hidden sm:inline font-normal">
            ({displayRunners.length} on track · Scroll to zoom)
          </span>
        </div>

        {loadingStats.isSyncingCompetitors && (
          <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded-xl bg-white/95 backdrop-blur-md border border-slate-200 shadow-sm text-[11px] font-semibold text-slate-600">
            <span className="w-3 h-3 rounded-full border-2 border-rose-500 border-t-transparent animate-spin" />
            <span>
              Syncing runners ({loadingStats.settled}/{loadingStats.total})
            </span>
          </div>
        )}

        {focusedRunnerId !== null && inspectedRunner && (
          <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded-xl bg-blue-600 text-white shadow-sm text-[11px] font-bold pointer-events-auto">
            <span>Inspecting: {inspectedRunner.name}</span>
            <button
              onClick={handleResetCamera}
              title="Return to your runner"
              className="ml-1 hover:bg-blue-700 rounded p-0.5 transition-colors"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>

      {/* ---------------------------------------------------------------- */}
      {/* TOP-RIGHT — Camera Presets + Persistent Zoom (+/-) + Reset        */}
      {/* ---------------------------------------------------------------- */}
      <div className="absolute top-3.5 right-3.5 z-20 flex flex-wrap items-center justify-end gap-1.5">
        {!isMobile &&
          presetButtons.map((p) => (
            <button
              key={p.id}
              onClick={() => handleSelectPreset(p.id)}
              title={p.label}
              className={`flex items-center space-x-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border shadow-sm backdrop-blur-md transition-all active:scale-95 ${
                activePresetId === p.id
                  ? 'bg-rose-600 text-white border-rose-700'
                  : 'bg-white/95 hover:bg-white text-slate-700 border-slate-200'
              }`}
            >
              {p.icon}
              <span>{p.label}</span>
            </button>
          ))}

        {/* Visible Persistent Zoom In / Zoom Out Controls */}
        <div className="flex items-center rounded-lg overflow-hidden border border-slate-200 bg-white/95 backdrop-blur-md shadow-sm">
          <button
            onClick={() => handleZoomStep('in')}
            title="Zoom In"
            aria-label="Zoom In"
            className="p-1.5 hover:bg-slate-100 text-slate-700 transition-colors active:scale-95 border-r border-slate-200"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => handleZoomStep('out')}
            title="Zoom Out"
            aria-label="Zoom Out"
            className="p-1.5 hover:bg-slate-100 text-slate-700 transition-colors active:scale-95"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Reset Camera */}
        <button
          onClick={handleResetCamera}
          title="Reset camera to default Race View"
          className="flex items-center space-x-1 px-2.5 py-1.5 rounded-lg bg-white/95 hover:bg-white text-slate-700 border border-slate-200 shadow-sm backdrop-blur-md text-[11px] font-bold transition-all active:scale-95"
        >
          <RotateCcw className="w-3.5 h-3.5 text-rose-600" />
          <span className="hidden sm:inline">Reset</span>
        </button>
      </div>

      {/* ---------------------------------------------------------------- */}
      {/* TOP-RIGHT lower — Runners ahead badge                             */}
      {/* ---------------------------------------------------------------- */}
      <div className="absolute top-14 right-3.5 z-10 pointer-events-none">
        <div className="flex items-center space-x-1.5 px-3 py-1 rounded-xl bg-white/95 backdrop-blur-md border border-slate-200 shadow-sm text-xs font-extrabold text-slate-700">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          <span>+{aheadBadge} ahead</span>
        </div>
      </div>

      {/* ---------------------------------------------------------------- */}
      {/* SCROLLABLE PARTICIPANT INSPECTOR PANEL (Bounded inside container) */}
      {/* ---------------------------------------------------------------- */}
      <div
        className="absolute top-14 left-3.5 z-20 flex flex-col items-start max-w-[calc(100%-28px)]"
        onWheel={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <button
          onClick={() => setIsRunnerListOpen((prev) => !prev)}
          className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-xl border shadow-sm backdrop-blur-md text-xs font-bold transition-all ${
            isRunnerListOpen
              ? 'bg-slate-900 text-white border-slate-800'
              : 'bg-white/95 hover:bg-white text-slate-700 border-slate-200'
          }`}
        >
          <Users className="w-3.5 h-3.5 text-rose-500" />
          <span>Runners ({sortedParticipants.length})</span>
        </button>

        {isRunnerListOpen && (
          <div className="mt-2 w-64 sm:w-72 max-h-[290px] sm:max-h-[330px] rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200 shadow-xl overflow-hidden flex flex-col">
            <div className="px-3.5 py-2 border-b border-slate-100 flex items-center justify-between bg-slate-50/80 shrink-0">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                Click runner to inspect
              </span>
              <button
                onClick={() => setIsRunnerListOpen(false)}
                className="text-slate-400 hover:text-slate-700 p-0.5 rounded"
                aria-label="Close runners list"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="overflow-y-auto divide-y divide-slate-100 overscroll-contain">
              {sortedParticipants.map((r) => {
                const isSelected = focusedRunnerId === r.id;
                const isMe = r.is_logged_in_user;
                const pct = Math.min(100, Math.max(0, Number(r.completion_percentage)));

                return (
                  <button
                    key={r.id}
                    onClick={() => handleSelectRunner(r)}
                    className={`w-full text-left px-3.5 py-2 flex items-center justify-between transition-colors ${
                      isSelected
                        ? 'bg-blue-50/90'
                        : isMe
                          ? 'bg-rose-50/70 hover:bg-rose-50'
                          : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center space-x-2.5 min-w-0">
                      <span
                        className={`text-[11px] font-mono font-extrabold w-6 shrink-0 ${
                          isMe ? 'text-rose-600' : isSelected ? 'text-blue-600' : 'text-slate-400'
                        }`}
                      >
                        #{r.rank}
                      </span>
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: r.avatar_color }}
                      />
                      <div className="truncate">
                        <div
                          className={`text-xs font-bold truncate ${
                            isMe ? 'text-rose-600' : isSelected ? 'text-blue-700' : 'text-slate-800'
                          }`}
                        >
                          {r.name} {isMe && '(You)'}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {pct.toFixed(0)}% track · {r.city}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0 ml-2">
                      <div className="text-xs font-extrabold text-slate-800">
                        {r.steps_earned.toLocaleString()}
                      </div>
                      <div className="text-[10px] text-slate-400">steps</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* ---------------------------------------------------------------- */}
      {/* BOTTOM-LEFT — Behind badge + Track Pan Controls                   */}
      {/* ---------------------------------------------------------------- */}
      <div className="absolute bottom-14 md:bottom-14 left-3.5 z-10 flex items-center space-x-2">
        <div className="flex items-center space-x-1.5 px-3 py-1 rounded-xl bg-white/95 backdrop-blur-md border border-slate-200 shadow-sm text-xs font-extrabold text-slate-700 pointer-events-none">
          <span className="w-2 h-2 rounded-full bg-slate-400" />
          <span>+{behindBadge} behind</span>
        </div>

        <div className="flex items-center rounded-xl overflow-hidden bg-white/95 backdrop-blur-md border border-slate-200 shadow-sm">
          <button
            onClick={() => handlePanTrack(-12)}
            title="Scroll back toward Start"
            className="px-2 py-1 hover:bg-slate-100 text-slate-700 text-[11px] font-bold flex items-center border-r border-slate-200 transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5 mr-0.5" />
            <span className="hidden sm:inline">Back</span>
          </button>
          <button
            onClick={() => handlePanTrack(12)}
            title="Scroll ahead toward Finish"
            className="px-2 py-1 hover:bg-slate-100 text-slate-700 text-[11px] font-bold flex items-center transition-colors"
          >
            <span className="hidden sm:inline">Ahead</span>
            <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
          </button>
        </div>
      </div>

      {/* MOBILE CAMERA PRESETS BAR (visible only < md) */}
      <div className="absolute bottom-3.5 inset-x-3.5 z-10 flex md:hidden items-center justify-center gap-1.5">
        {presetButtons.map((p) => (
          <button
            key={`mob-${p.id}`}
            onClick={() => handleSelectPreset(p.id)}
            className={`flex items-center space-x-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border shadow-sm backdrop-blur-md transition-all active:scale-95 ${
              activePresetId === p.id
                ? 'bg-rose-600 text-white border-rose-700'
                : 'bg-white/95 text-slate-700 border-slate-200'
            }`}
          >
            {p.icon}
            <span>{p.label}</span>
          </button>
        ))}
      </div>

      {/* ---------------------------------------------------------------- */}
      {/* BOTTOM — Nearby Runners Quick Focus Strip (Desktop)               */}
      {/* ---------------------------------------------------------------- */}
      <div
        className="absolute bottom-3.5 left-3.5 right-3.5 z-10 hidden md:flex items-center justify-between px-3.5 py-2 rounded-xl bg-white/95 backdrop-blur-md border border-slate-200 shadow-sm text-xs"
        onWheel={(e) => e.stopPropagation()}
      >
        <div className="flex items-center space-x-2 overflow-x-auto no-scrollbar pr-3">
          <span className="font-extrabold text-slate-800 shrink-0">Nearby Runners:</span>
          {displayRunners.slice(0, 7).map((r) => {
            const isActiveFocus = focusedRunnerId === r.id;
            return (
              <button
                key={r.id}
                onClick={() => handleSelectRunner(r)}
                title={`Inspect ${r.name} (${r.steps_earned} steps)`}
                className={`flex items-center space-x-1.5 px-2 py-0.5 rounded-lg shrink-0 transition-colors ${
                  isActiveFocus
                    ? 'bg-blue-100 text-blue-800 font-bold'
                    : r.is_logged_in_user
                      ? 'bg-rose-50 text-rose-600 font-extrabold hover:bg-rose-100'
                      : 'hover:bg-slate-100 text-slate-600 font-semibold'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: r.avatar_color }}
                />
                <span>
                  {r.name}
                  {r.is_logged_in_user && ' (You)'}
                </span>
              </button>
            );
          })}
          {displayRunners.length > 7 && (
            <button
              onClick={() => setIsRunnerListOpen(true)}
              className="text-rose-600 hover:underline font-bold shrink-0"
            >
              +{displayRunners.length - 7} more
            </button>
          )}
        </div>
        <div className="text-slate-500 font-bold shrink-0 pl-2 border-l border-slate-200">
          Start ➔ Finish (10K)
        </div>
      </div>

      {/* ---------------------------------------------------------------- */}
      {/* NON-BLOCKING VEIL: Only while priority current user initializes   */}
      {/* ---------------------------------------------------------------- */}
      {isReady && loadingStats.isCurrentUserPending && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-900/30 backdrop-blur-[2px] pointer-events-none">
          <div className="px-5 py-3.5 rounded-2xl bg-white/95 shadow-lg border border-slate-200 flex items-center space-x-3">
            <div className="w-5 h-5 rounded-full border-2 border-rose-500 border-t-transparent animate-spin" />
            <div>
              <div className="text-xs font-extrabold text-slate-800">
                Preparing Your Marathon Avatar
              </div>
              <div className="text-[11px] text-slate-500">
                Nearby runners will stream progressively ({loadingStats.settled}/{loadingStats.total})…
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ---------------------------------------------------------------- */}
      {/* 3D CANVAS                                                         */}
      {/* ---------------------------------------------------------------- */}
      {!isReady ? (
        <TrackLoadingPlaceholder />
      ) : (
        <Canvas
          dpr={isMobile ? [1, 1.25] : [1, 1.5]}
          performance={{ min: 0.6 }}
          gl={{
            antialias: true,
            alpha: false,
            powerPreference: 'high-performance',
            stencil: false,
            depth: true,
          }}
          className="w-full h-full cursor-grab active:cursor-grabbing"
          onCreated={({ gl }) => {
            const dom = gl.domElement;
            const onLost = (e: Event) => {
              e.preventDefault();
              console.warn('[MarathonScene] WebGL context lost — switching to safe fallback.');
              setHasWebGLError(true);
            };
            dom.addEventListener('webglcontextlost', onLost, { once: true });
          }}
          onError={() => setHasWebGLError(true)}
        >
          <SceneWorld
            cameraRef={cameraRef}
            controlsRef={controlsRef}
            cameraGoalRef={cameraGoalRef}
            initialPosition={initialPose.position}
            initialTarget={initialPose.target}
            displayRunners={displayRunners}
            distributedAvatars={distributedAvatars}
            runnerLayouts={runnerLayouts}
            currentUserRank={currentUser?.rank ?? 14}
            focusedRunnerId={focusedRunnerId}
            onOrbitStart={handleOrbitStart}
            onOrbitEnd={handleOrbitEnd}
            onAvatarLoadStatus={handleAvatarLoadStatus}
          />
        </Canvas>
      )}
    </div>
  );
};
