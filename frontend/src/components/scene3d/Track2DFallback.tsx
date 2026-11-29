import React from 'react';
import { LeaderboardEntry } from '../../types';

interface Track2DFallbackProps {
  participants: LeaderboardEntry[];
  selectedBib?: string;
}

export const Track2DFallback: React.FC<Track2DFallbackProps> = ({ participants }) => {
  return (
    <div className="relative w-full rounded-3xl overflow-hidden clean-card p-6 border border-slate-200">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center space-x-2">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
          <h3 className="text-base font-extrabold text-navy-950">Live Virtual Marathon Track</h3>
        </div>
        <span className="text-xs px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 font-bold border border-slate-200">
          Interactive View
        </span>
      </div>

      {/* Track Lanes */}
      <div className="space-y-3 my-4">
        {participants.slice(0, 6).map((runner) => {
          const pct = Math.min(100, Math.max(0, Number(runner.completion_percentage)));
          const isUser = runner.is_logged_in_user;

          return (
            <div
              key={runner.id}
              className={`p-3 rounded-2xl border transition-all ${
                isUser
                  ? 'bg-rose-50/80 border-rose-300 shadow-sm'
                  : 'bg-slate-50/80 border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between text-xs mb-1.5 font-bold">
                <div className="flex items-center space-x-2">
                  <span className="w-6 h-6 rounded-lg bg-slate-200 text-slate-700 flex items-center justify-center font-mono">
                    #{runner.rank}
                  </span>
                  <span className={isUser ? 'text-rose-700 font-extrabold' : 'text-slate-800'}>
                    {runner.name} {isUser && '(You)'}
                  </span>
                  <span className="text-slate-400 font-normal">
                    • {runner.category_name}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-navy-950 font-black">{runner.steps_earned.toLocaleString()}</span>
                  <span className="text-slate-500 font-normal ml-1">steps ({pct.toFixed(0)}%)</span>
                </div>
              </div>

              {/* Progress Track Line */}
              <div className="relative w-full bg-slate-200/80 rounded-full h-3 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-700 ${
                    isUser
                      ? 'bg-gradient-to-r from-rose-500 via-pink-500 to-purple-600'
                      : 'bg-gradient-to-r from-blue-400 to-indigo-500'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between text-xs text-slate-500 pt-3 border-t border-slate-100 font-medium">
        <span>🏁 Start Line: 0 Steps</span>
        <span>Finish Line: 10,000 Steps 🏆</span>
      </div>
    </div>
  );
};
