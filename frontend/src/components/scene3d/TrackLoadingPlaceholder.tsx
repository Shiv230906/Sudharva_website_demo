import React from 'react';

/**
 * Visually consistent loading placeholder inside the track card
 * Completely free of Three.js / R3F dependencies to guarantee safe SSR prerendering
 */
export const TrackLoadingPlaceholder: React.FC = () => (
  <div className="w-full h-full min-h-[380px] flex flex-col items-center justify-center bg-gradient-to-b from-slate-50 via-sky-50/30 to-slate-50 p-6 text-center">
    {/* Animated Runner & Track Graphic */}
    <div className="relative w-48 h-14 mb-4 flex items-center justify-center">
      <div className="absolute inset-x-0 h-1.5 bg-slate-200 rounded-full overflow-hidden">
        <div className="h-full bg-gradient-to-r from-rose-500 to-pink-500 rounded-full w-1/3 animate-[pulse_1.5s_ease-in-out_infinite]" />
      </div>
      <div className="relative z-10 w-9 h-9 rounded-xl bg-gradient-to-tr from-rose-500 to-pink-600 text-white flex items-center justify-center shadow-md shadow-rose-500/20 animate-bounce text-base">
        🏃
      </div>
    </div>
    <div className="text-sm font-extrabold text-navy-950">Initializing Virtual Marathon Track</div>
    <div className="text-xs text-slate-500 mt-1 max-w-xs">
      Loading 3D lanes, environmental lighting, and live runners...
    </div>
  </div>
);
