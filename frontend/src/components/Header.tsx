import React, { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Bell, Trophy, Activity, Award } from 'lucide-react';
import { SudharvaLogo } from './SudharvaLogo';

interface HeaderProps {
  participantName?: string;
  bibNumber?: string;
}

export const Header: React.FC<HeaderProps> = ({
  participantName = 'Rahul',
  bibNumber = 'SUD-2027-01',
}) => {
  const router = useRouter();
  const currentPath = router.pathname;

  const navItems = [
    { label: 'Overview', href: '/', icon: Activity },
    { label: 'Leaderboard', href: '/leaderboard', icon: Trophy },
    { label: 'Achievements', href: '/achievements', icon: Award },
  ];

  // Prefetch sibling routes on mount for snappy SPA page transitions
  useEffect(() => {
    navItems.forEach((item) => {
      if (item.href !== currentPath) {
        router.prefetch(item.href).catch(() => {});
      }
    });
  }, [currentPath, router]);

  const initial = participantName.trim().charAt(0).toUpperCase() || 'R';

  return (
    <header className="sticky top-0 z-50 w-full bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          
          {/* Native Transparent SUDHARVA Brand Logo */}
          <Link href="/" className="flex items-center group py-2 shrink-0">
            <SudharvaLogo className="transition-transform duration-200 group-hover:scale-[1.03]" />
          </Link>

          {/* Navigation Links */}
          <nav className="hidden md:flex items-center space-x-1 p-1 rounded-2xl bg-slate-100 border border-slate-200">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentPath === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center space-x-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all duration-200 ${
                    isActive
                      ? 'bg-gradient-to-r from-rose-500 to-pink-600 text-white shadow-md shadow-rose-500/20'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/80'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-500'}`} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* User profile & Notification */}
          <div className="flex items-center space-x-3 sm:space-x-4">
            <button
              aria-label="Notifications"
              className="relative p-2.5 rounded-xl bg-slate-50 border border-slate-200 hover:border-pink-300 hover:bg-pink-50/50 text-slate-600 hover:text-pink-600 transition-all duration-200"
            >
              <Bell className="w-5 h-5" />
              <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white animate-pulse" />
            </button>

            {/* Participant Profile Pill */}
            <div className="flex items-center space-x-2.5 sm:space-x-3 pl-2 pr-3 sm:pr-4 py-1.5 rounded-2xl bg-slate-50 border border-slate-200">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br from-rose-500 to-purple-600 flex items-center justify-center font-bold text-sm text-white shadow-sm">
                {initial}
              </div>
              <div className="hidden sm:flex flex-col text-left">
                <span className="text-xs font-bold text-slate-900 tracking-wide">{participantName}</span>
                <span className="text-[10px] text-pink-600 font-bold">BIB #{bibNumber}</span>
              </div>
            </div>

          </div>
        </div>

        {/* Mobile Navigation bar */}
        <div className="md:hidden flex items-center justify-around py-2 border-t border-slate-100">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentPath === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-bold ${
                  isActive
                    ? 'bg-rose-500 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>

      </div>
    </header>
  );
};
