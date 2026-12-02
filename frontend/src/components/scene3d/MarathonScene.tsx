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
import { Track2DFallback } from './Track2DFallback';
import { TrackLoadingPlaceholder } from './TrackLoadingPlaceholder';
import { LeaderboardEntry } from '../../types';

// ---------------------------------------------------------------------------
// Camera Constants & Types
// ---------------------------------------------------------------------------
const MIN_ZOOM_DISTANCE = 2.4;
const MAX_ZOOM_DISTANCE = 44;
const TRACK_START_Z = -58;
const TRACK_FINISH_Z = 72;
const TRACK_LENGTH = TRACK_FINISH_Z - TRACK_START_Z; // 130 m
const ROAD_WIDTH = 24;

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

// ---------------------------------------------------------------------------
// Helper: compute runner world X / Z coordinates consistently
// ---------------------------------------------------------------------------
function getRunnerLaneIndex(runner: LeaderboardEntry): number {
  if (runner.is_logged_in_user) return 2; // Highlighted user in central lane
  const laneSequence = [4, 1, 5, 0, 3, 1, 4, 5, 3, 0, 4, 1, 5, 3];
  const index = Math.abs(runner.rank - 1) % laneSequence.length;
  return laneSequence[index] ?? 1;
}

function getRunnerTrackCoords(runner: LeaderboardEntry): { x: number; z: number; lane: number } {
  const lane = getRunnerLaneIndex(runner);
  const laneWidth = ROAD_WIDTH / 6;
  const x = (lane - 2.5) * laneWidth;
  const pct = Math.min(100, Math.max(0, Number(runner.completion_percentage ?? 0)));
  const z = TRACK_START_Z + (pct / 100) * TRACK_LENGTH;
  return { x, z, lane };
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
      const alpha = 1 - Math.exp(-6.5 * clampedDelta);
      camera.position.lerp(goalRef.current.position, alpha);
      controls.target.lerp(goalRef.current.target, alpha);

      const posDist = camera.position.distanceTo(goalRef.current.position);
      const tgtDist = controls.target.distanceTo(goalRef.current.target);
      if (posDist < 0.05 && tgtDist < 0.05) {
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

  return null;
};

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------
interface MarathonSceneProps {
  participants: LeaderboardEntry[];
  selectedBib?: string;
  runnersAheadCount?: number;
  runnersBehindCount?: number;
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
  desktopMaxAhead = 10,
  desktopMaxBehind = 10,
  mobileMaxAhead = 5,
  mobileMaxBehind = 5,
}) => {
  const [hasWebGLError, setHasWebGLError] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [activePresetId, setActivePresetId] = useState<CameraPreset['id']>('race');
  const [focusedRunnerId, setFocusedRunnerId] = useState<number | string | null>(null);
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

  // Currently inspected / focused runner (defaults to currentUser until user picks someone else)
  const inspectedRunner = useMemo(() => {
    if (focusedRunnerId !== null) {
      const found = participants.find((p) => p.id === focusedRunnerId);
      if (found) return found;
    }
    return currentUser;
  }, [participants, focusedRunnerId, currentUser]);

  // Nearby participant window around current user (+ include inspectedRunner if selected from afar)
  const displayRunners = useMemo(() => {
    const maxAhead = isMobile ? mobileMaxAhead : desktopMaxAhead;
    const maxBehind = isMobile ? mobileMaxBehind : desktopMaxBehind;

    if (!currentUser) {
      return participants.slice(0, isMobile ? 11 : 21);
    }

    const currentRank = currentUser.rank;
    const aheadRunners = participants
      .filter((p) => p.id !== currentUser.id && p.rank < currentRank)
      .sort((a, b) => b.rank - a.rank)
      .slice(0, maxAhead);

    const behindRunners = participants
      .filter((p) => p.id !== currentUser.id && p.rank > currentRank)
      .sort((a, b) => a.rank - b.rank)
      .slice(0, maxBehind);

    const baseList = [...aheadRunners, currentUser, ...behindRunners];

    if (inspectedRunner && !baseList.some((r) => r.id === inspectedRunner.id)) {
      baseList.push(inspectedRunner);
    }

    return baseList.sort((a, b) => b.steps_earned - a.steps_earned);
  }, [
    participants,
    currentUser,
    inspectedRunner,
    isMobile,
    desktopMaxAhead,
    desktopMaxBehind,
    mobileMaxAhead,
    mobileMaxBehind,
  ]);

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
    return {
      total,
      settled,
      isInitializing: total > 0 && settled < total,
    };
  }, [displayRunners, loadMap]);

  // Helper to build camera presets around any target runner
  const buildPresetsForRunner = useCallback((runner: LeaderboardEntry | undefined): CameraPreset[] => {
    const coords = runner ? getRunnerTrackCoords(runner) : { x: 0, z: 7, lane: 2 };
    const { x, z } = coords;
    return [
      {
        id: 'race',
        label: 'Race View',
        position: [x * 0.45, 4.4, z - 9.5],
        target: [x * 0.35, 1.35, z + 5.0],
      },
      {
        id: 'front',
        label: 'Front',
        position: [x * 0.4, 2.4, z + 8.0],
        target: [x, 1.35, z],
      },
      {
        id: 'side',
        label: 'Side',
        position: [x + 11.5, 2.8, z],
        target: [x, 1.3, z],
      },
      {
        id: 'top',
        label: 'Top',
        position: [x, 22.5, z + 1.5],
        target: [x, 0.9, z + 1.5],
      },
    ];
  }, []);

  // Compute initial Race View coordinates once around currentUser
  const initialPose = useMemo(() => {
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
    },
    [buildPresetsForRunner, inspectedRunner]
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
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping" />
          <span>Live 3D Virtual Marathon</span>
          <span className="text-[11px] text-slate-400 hidden sm:inline font-normal">
            ({displayRunners.length} on track · Scroll to zoom)
          </span>
        </div>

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
      {/* AVATAR INITIALIZATION LOADING OVERLAY (Never renders mannequins)  */}
      {/* ---------------------------------------------------------------- */}
      {isReady && loadingStats.isInitializing && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-900/35 backdrop-blur-[2px] pointer-events-none">
          <div className="px-5 py-3.5 rounded-2xl bg-white/95 shadow-lg border border-slate-200 flex items-center space-x-3">
            <div className="w-5 h-5 rounded-full border-2 border-rose-500 border-t-transparent animate-spin" />
            <div>
              <div className="text-xs font-extrabold text-slate-800">
                Initializing 3D Marathon Avatars
              </div>
              <div className="text-[11px] text-slate-500">
                Loaded {loadingStats.settled} of {loadingStats.total} runners…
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
            dom.addEventListener('webglcontextlost', onLost, false);
          }}
          onError={() => setHasWebGLError(true)}
        >
          {/* Bright Clean Stadium Atmosphere */}
          <color attach="background" args={['#EEF2F6']} />
          <fog attach="fog" args={['#E2E8F0', 55, 135]} />

          {/* Balanced High-Visibility Lighting (Keeps dark outfits crisp on grey road) */}
          <hemisphereLight args={['#FFFFFF', '#94A3B8', 1.15]} />
          <directionalLight position={[-15, 28, -25]} intensity={1.45} color="#FFFBF5" />
          <directionalLight position={[14, 16, 40]} intensity={0.95} color="#E0F2FE" />
          <directionalLight position={[0, 12, -45]} intensity={0.65} color="#FFE4E6" />

          {/* Camera Initialized Once (Zoom/Orbit never reset on re-renders) */}
          <PerspectiveCamera
            ref={cameraRef}
            makeDefault
            position={initialPose.position}
            fov={52}
            near={0.4}
            far={260}
          />

          <CameraController
            goalRef={cameraGoalRef}
            controlsRef={controlsRef}
            initialPosition={initialPose.position}
            initialTarget={initialPose.target}
          />

          <OrbitControls
            ref={controlsRef}
            onStart={handleOrbitStart}
            maxPolarAngle={Math.PI / 2.12}
            minPolarAngle={Math.PI / 14}
            minDistance={MIN_ZOOM_DISTANCE}
            maxDistance={MAX_ZOOM_DISTANCE}
            enableDamping
            dampingFactor={0.07}
            enableZoom={true}
            zoomSpeed={0.95}
            enablePan={true}
            panSpeed={0.85}
            screenSpacePanning={false}
          />

          {/* Track */}
          <MarathonTrack />

          {/* Participants */}
          {displayRunners.map((runner) => {
            const { lane } = getRunnerTrackCoords(runner);
            return (
              <RunnerAvatar
                key={runner.id}
                participantId={runner.id}
                avatarId={runner.avatar_id}
                avatarSeed={runner.avatar_seed}
                appearanceConfiguration={runner.appearance_configuration}
                participantName={runner.name}
                participantRank={runner.rank}
                earnedSteps={runner.steps_earned}
                progressPercent={Number(runner.completion_percentage)}
                laneIndex={lane}
                totalLanes={6}
                isCurrentParticipant={runner.is_logged_in_user}
                isFocusedParticipant={focusedRunnerId === runner.id}
                onLoadStatusChange={handleAvatarLoadStatus}
              />
            );
          })}
        </Canvas>
      )}
    </div>
  );
};
