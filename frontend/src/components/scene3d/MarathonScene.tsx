import React, { useState, useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera } from '@react-three/drei';
import { MarathonTrack } from './MarathonTrack';
import { ProceduralRunner } from './ProceduralRunner';
import { Track2DFallback } from './Track2DFallback';
import { TrackLoadingPlaceholder } from './TrackLoadingPlaceholder';
import { LeaderboardEntry } from '../../types';

interface MarathonSceneProps {
  participants: LeaderboardEntry[];
  selectedBib?: string;
}

export const MarathonScene: React.FC<MarathonSceneProps> = ({ participants }) => {
  const [hasWebGLError, setHasWebGLError] = useState(false);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    // Fast WebGL capability probe
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
      if (!gl) {
        setHasWebGLError(true);
      } else {
        setIsReady(true);
      }
    } catch {
      setHasWebGLError(true);
    }
  }, []);

  // Limit simultaneous active 3D runners to top 5 to optimize draw calls
  const displayRunners = participants.slice(0, 5);

  if (hasWebGLError) {
    return <Track2DFallback participants={participants} />;
  }

  return (
    <div className="relative w-full h-[400px] rounded-3xl overflow-hidden clean-card border border-slate-200 shadow-md">
      {/* 3D Scene Overlay Badge */}
      <div className="absolute top-4 left-4 z-10 flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-white/95 backdrop-blur-md border border-slate-200 shadow-sm text-xs font-bold text-slate-700 pointer-events-none">
        <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
        <span>Live 3D Virtual Marathon</span>
        <span className="text-[11px] text-slate-400 pl-1 hidden sm:inline font-normal">
          (Interactive • Drag to view lanes)
        </span>
      </div>

      {/* Quick Runner Indicator Legend */}
      <div className="absolute bottom-4 left-4 right-4 z-10 hidden sm:flex items-center justify-between px-4 py-2 rounded-xl bg-white/95 backdrop-blur-md border border-slate-200 shadow-sm text-xs pointer-events-none">
        <div className="flex items-center space-x-4">
          <span className="font-extrabold text-navy-950">Active Runners:</span>
          {displayRunners.map((r) => (
            <div key={r.id} className="flex items-center space-x-1.5">
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: r.avatar_color }}
              />
              <span className={`font-semibold ${r.is_logged_in_user ? 'text-rose-600 font-extrabold' : 'text-slate-600'}`}>
                {r.name} {r.is_logged_in_user && '(You)'}
              </span>
            </div>
          ))}
        </div>
        <div className="text-slate-500 font-bold">
          Start ➔ Finish (10K)
        </div>
      </div>

      {!isReady ? (
        <TrackLoadingPlaceholder />
      ) : (
        <Canvas
          shadows
          dpr={[1, 1.5]}
          performance={{ min: 0.5 }}
          gl={{
            antialias: true,
            alpha: false,
            powerPreference: 'high-performance',
            stencil: false,
            depth: true,
          }}
          className="w-full h-full cursor-grab active:cursor-grabbing"
          onError={() => setHasWebGLError(true)}
        >
          {/* Light coastal sky background */}
          <color attach="background" args={['#F0F6FC']} />

          <ambientLight intensity={0.85} color="#FFFFFF" />
          <directionalLight
            position={[-20, 35, -30]}
            intensity={1.4}
            color="#FFF0F5"
            castShadow
            shadow-mapSize={[512, 512]}
            shadow-camera-near={10}
            shadow-camera-far={120}
            shadow-camera-left={-20}
            shadow-camera-right={20}
            shadow-camera-top={20}
            shadow-camera-bottom={-20}
          />
          <pointLight position={[0, 15, 40]} intensity={0.6} color="#E0F2FE" />
          <pointLight position={[0, 10, -40]} intensity={0.5} color="#FCE7F3" />

          <fog attach="fog" args={['#F0F6FC', 45, 150]} />

          <PerspectiveCamera makeDefault position={[0, 14, -36]} fov={48} />
          <OrbitControls
            maxPolarAngle={Math.PI / 2.15}
            minDistance={8}
            maxDistance={75}
            target={[0, 2, 0]}
            enableDamping
            dampingFactor={0.06}
          />

          {/* Road, Palms, Skyline with Instanced Dividers */}
          <MarathonTrack />

          {/* Procedural Running Avatars with Floating Sprite Nametags */}
          {displayRunners.map((runner, idx) => (
            <ProceduralRunner
              key={runner.id}
              id={runner.id}
              name={runner.name}
              rank={runner.rank}
              steps={runner.steps_earned}
              progressPercent={Number(runner.completion_percentage)}
              laneIndex={idx}
              color={runner.avatar_color || (runner.is_logged_in_user ? '#E11D48' : '#3B82F6')}
              isLoggedInUser={runner.is_logged_in_user}
              totalLanes={displayRunners.length}
            />
          ))}
        </Canvas>
      )}
    </div>
  );
};
