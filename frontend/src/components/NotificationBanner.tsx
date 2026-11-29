import React from 'react';
import { Sparkles, ArrowRight } from 'lucide-react';
import Link from 'next/link';

export const NotificationBanner: React.FC = () => {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-blue-50 via-pink-50 to-purple-50 border border-pink-200/80 p-4 mb-8 shadow-sm">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 relative z-10">
        <div className="flex items-center space-x-3">
          <div className="p-2 rounded-xl bg-rose-500 text-white shadow-sm">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-xs uppercase font-extrabold px-2 py-0.5 rounded-md bg-rose-100 text-rose-700 border border-rose-200 tracking-wider">
                Live Notice
              </span>
              <p className="text-sm font-bold text-slate-800">
                New verified contribution: <span className="text-rose-600 font-extrabold">₹15,000</span> (+3,000 steps)!
              </p>
            </div>
            <p className="text-xs text-slate-500 mt-0.5 font-medium">
              Every ₹5 of eligible net supporter contribution generates 1 step towards your 10K goal.
            </p>
          </div>
        </div>
        <Link
          href="/achievements"
          className="flex items-center space-x-1.5 text-xs font-bold text-rose-600 hover:text-rose-700 px-3.5 py-2 rounded-xl bg-white hover:bg-rose-50 border border-rose-200 shadow-sm transition-all whitespace-nowrap"
        >
          <span>View Milestone Progress</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
};
