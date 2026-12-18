import React, { useState, useEffect, useMemo } from 'react';
import dynamic from 'next/dynamic';
import Head from 'next/head';
import Link from 'next/link';
import { NotificationBanner } from '../components/NotificationBanner';
import { TrackLoadingPlaceholder } from '../components/scene3d/TrackLoadingPlaceholder';
import { marathonApi } from '../services/api';
import { mockOverviewData } from '../mock/marathonData';
import { DashboardOverviewData, LeaderboardEntry } from '../types';
import {
  Heart, ArrowUpRight, Flame,
  Award
} from 'lucide-react';

// Dynamic import with dedicated track loading placeholder
const MarathonScene = dynamic(
  () => import('../components/scene3d/MarathonScene').then((mod) => mod.MarathonScene),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-[500px] sm:h-[550px] rounded-3xl overflow-hidden clean-card border border-slate-200 shadow-md">
        <TrackLoadingPlaceholder />
      </div>
    ),
  }
);

export default function OverviewPage() {
  const [data, setData] = useState<DashboardOverviewData>(
    () => marathonApi.getCachedOverviewSync('SUD-2027-01') || mockOverviewData
  );
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [contributionSuccess, setContributionSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const syncOverview = (force = false) => {
      marathonApi.getDashboardOverview('SUD-2027-01', force).then((res) => {
        if (active && res) {
          setData(res);
        }
      });
    };
    syncOverview(false);

    if (marathonApi.isMockMode()) {
      return () => {
        active = false;
      };
    }

    // Periodic background refresh for live verified payment updates
    const interval = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        syncOverview(true);
      }
    }, 12000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  const handleQuickContribute = async (amount: number) => {
    if (!data) return;
    setIsSubmitting(true);
    setContributionSuccess(null);

    const result = await marathonApi.recordContribution(
      data.participant.bib_number,
      amount,
      'Priya Sharma',
      'Keep running strong, Rahul!'
    );

    const refreshed = await marathonApi.getDashboardOverview(data.participant.bib_number, true);
    setData(refreshed);
    setIsSubmitting(false);
    setContributionSuccess(
      result?.status === 'PENDING'
        ? `Order initiated for ₹${amount.toLocaleString()} — awaiting payment gateway webhook verification.`
        : result?.message || `₹${amount.toLocaleString()} simulation processed.`
    );
    setTimeout(() => setContributionSuccess(null), 5000);
  };

  const { participant, nearby_runners, next_achievement, community_stats } = data;
  const stepsTarget = participant.category.target_steps || 10000;
  const stepsEarned = participant.step_progress.steps_earned;
  const stepsRemaining = Math.max(0, stepsTarget - stepsEarned);
  const completionPct = Math.min(100, Math.max(0, Number(participant.step_progress.completion_percentage)));
  const eligibleRupees = Number(participant.step_progress.total_eligible_contributions || 0);
  const conversionRatePaise = participant.step_progress.conversion_rate_paise ?? 500;
  const remainderPaise = participant.step_progress.remaining_paise ?? Math.round((eligibleRupees * 100) % conversionRatePaise);
  const remainderTowardNextStep = Number((remainderPaise / 100).toFixed(2));
  const pendingRupees = data.pending_contributions_rupees ?? 200;
  const nextMilestoneTargetSteps = Math.max(1, Math.round((next_achievement.required_percentage / 100) * stepsTarget));
  const stepsToNextMilestone = Math.max(0, nextMilestoneTargetSteps - stepsEarned);
  const milestonePct = Math.min(100, Math.round((stepsEarned / nextMilestoneTargetSteps) * 100));

  const aheadNeighbors = useMemo(
    () =>
      nearby_runners
        .filter((r) => r.rank < participant.step_progress.current_rank)
        .sort((a, b) => b.rank - a.rank)
        .slice(0, 2),
    [nearby_runners, participant.step_progress.current_rank]
  );

  const behindNeighbors = useMemo(
    () =>
      nearby_runners
        .filter((r) => r.rank > participant.step_progress.current_rank)
        .sort((a, b) => a.rank - b.rank)
        .slice(0, 2),
    [nearby_runners, participant.step_progress.current_rank]
  );

  const sceneRunners: LeaderboardEntry[] = useMemo(() => {
    return [
      {
        id: participant.id,
        name: participant.name,
        bib_number: participant.bib_number,
        category_name: participant.category.name,
        target_steps: stepsTarget,
        steps_earned: stepsEarned,
        completion_percentage: completionPct,
        rank: participant.step_progress.current_rank,
        rank_change: participant.step_progress.rank_change,
        avatar_color: participant.avatar_color || '#E11D48',
        avatar_id: participant.avatar_id || 'runner_01',
        avatar_seed: participant.avatar_seed || '100',
        appearance_configuration: participant.appearance_configuration,
        city: participant.city,
        is_logged_in_user: true,
      },
      ...nearby_runners,
    ].sort((a, b) => b.steps_earned - a.steps_earned);
  }, [participant, nearby_runners, stepsTarget, stepsEarned, completionPct]);

  return (
    <>
      <Head>
        <title>SUDHARVA MARATHON 2027 - Overview</title>
        <meta name="description" content="Every step makes a difference. Virtual Marathon 2027." />
      </Head>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Notification Banner */}
        <NotificationBanner />

        {/* Hero Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
          <div>
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold mb-3 uppercase tracking-wider">
              <Flame className="w-3.5 h-3.5 text-rose-600" />
              <span>Sudharva Marathon 2027</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-navy-950 font-serif">
              Every step makes a difference.
            </h1>
            <p className="text-slate-500 text-sm sm:text-base mt-2 max-w-2xl font-normal">
              Welcome back, <strong className="text-navy-950 font-serif">{participant.name}</strong>! Backed by community supporters. Every ₹5 eligible supporter donation propels your runner forward by 1 step.
            </p>
          </div>

          {/* Quick Rank Badge */}
          <div className="flex items-center space-x-4 p-4 rounded-2xl clean-card shrink-0">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-rose-500 to-pink-600 flex items-center justify-center font-black text-2xl text-white shadow-md shadow-rose-500/20 font-serif">
              #{participant.step_progress.current_rank}
            </div>
            <div>
              <div className="text-xs uppercase tracking-wider text-slate-500 font-bold">Current Standing</div>
              <div className="text-base font-extrabold text-navy-950 flex items-center space-x-1.5 font-serif">
                <span>{participant.category.name} Category</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-extrabold font-sans">
                  +{participant.step_progress.rank_change} Ranks
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 3D Virtual Marathon Track */}
        <div className="mb-6">
          <MarathonScene
            participants={sceneRunners}
            selectedBib={participant.bib_number}
            runnersAheadCount={data.runners_ahead_count ?? 34}
            runnersBehindCount={data.runners_behind_count ?? 80}
          />
        </div>

        {/* ========================================================================= */}
        {/* EXACT SECTION BELOW 3D TRACK: MATCHING REFERENCE SCREENSHOT SPECIFICATION */}
        {/* ========================================================================= */}

        {/* 1. RUNNING PROGRESS FULL-WIDTH CARD */}
        <div className="clean-card rounded-2xl p-5 sm:p-6 mb-6 bg-white border border-[#D5E3F0] shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            
            {/* Progress Text and Metrics */}
            <div className="space-y-1.5 flex-1">
              <div className="flex items-baseline space-x-3">
                <span className="text-2xl sm:text-3xl font-black font-serif text-navy-950 tracking-tight">
                  {stepsEarned.toLocaleString()} / {stepsTarget.toLocaleString()} steps
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 font-medium">
                #{participant.step_progress.current_rank} of {community_stats.total_participants} · {completionPct >= 100 ? 'Finished!' : completionPct >= 50 ? 'Halfway to the finish' : 'Building momentum'}
              </p>

              {/* Thin blue progress bar */}
              <div className="w-full max-w-xl bg-slate-100 rounded-full h-2 overflow-hidden mt-3 border border-slate-200/80">
                <div
                  className="bg-gradient-to-r from-blue-600 to-indigo-600 h-full rounded-full transition-all duration-700"
                  style={{ width: `${completionPct}%` }}
                />
              </div>
            </div>

            {/* Bright pink rounded View Leaderboard button */}
            <div className="shrink-0 sm:self-center">
              <Link
                href="/leaderboard"
                className="inline-flex items-center justify-center px-6 py-2.5 rounded-full bg-gradient-to-r from-rose-500 via-pink-600 to-rose-600 hover:from-rose-600 hover:to-pink-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-rose-500/25 transition-all duration-200 active:scale-95"
              >
                View Leaderboard
              </Link>
            </div>

          </div>
        </div>

        {/* 2. FIVE HORIZONTAL STATISTICS CARDS (All 5 in one row on desktop) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
          
          {/* Card 1 – Your Race Bib */}
          <div className="rounded-2xl p-4 sm:p-5 bg-gradient-to-br from-white via-pink-50/30 to-rose-50/50 border border-pink-200/80 shadow-xs flex flex-col justify-between">
            <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
              YOUR RACE BIB
            </span>
            <div className="my-2">
              <div className="text-2xl sm:text-3xl font-black font-serif text-rose-600 tracking-tight">
                {participant.name}
              </div>
              <div className="text-xs font-mono font-bold text-slate-600 mt-0.5">
                {participant.bib_number}
              </div>
            </div>
            <div>
              <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-pink-100 text-pink-700 border border-pink-200 inline-block">
                {participant.category.name} VIRTUAL
              </span>
            </div>
          </div>

          {/* Card 2 – Steps Earned */}
          <div className="rounded-2xl p-4 sm:p-5 bg-gradient-to-br from-white via-sky-50/30 to-blue-50/50 border border-sky-200/80 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                STEPS EARNED
              </span>
              <div className="w-7 h-7 rounded-full bg-blue-100/80 flex items-center justify-center text-blue-600">
                <ArrowUpRight className="w-3.5 h-3.5 stroke-[2.5]" />
              </div>
            </div>
            <div className="my-2">
              <div className="text-3xl sm:text-4xl font-black font-serif text-navy-950 tracking-tight">
                {stepsEarned.toLocaleString()}
              </div>
            </div>
            <p className="text-xs text-slate-500 font-medium">
              Verified virtual steps
            </p>
          </div>

          {/* Card 3 – Remaining */}
          <div className="rounded-2xl p-4 sm:p-5 bg-gradient-to-br from-white via-emerald-50/30 to-green-50/50 border border-emerald-200/80 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                REMAINING
              </span>
              <div className="w-7 h-7 rounded-full bg-emerald-100/80 flex items-center justify-center text-emerald-600">
                <ArrowUpRight className="w-3.5 h-3.5 stroke-[2.5]" />
              </div>
            </div>
            <div className="my-2">
              <div className="text-3xl sm:text-4xl font-black font-serif text-navy-950 tracking-tight">
                {stepsRemaining.toLocaleString()}
              </div>
            </div>
            <p className="text-xs text-slate-500 font-medium">
              Keep moving forward
            </p>
          </div>

          {/* Card 4 – Completion */}
          <div className="rounded-2xl p-4 sm:p-5 bg-gradient-to-br from-white via-purple-50/30 to-indigo-50/50 border border-purple-200/80 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                COMPLETION
              </span>
            </div>
            <div className="my-2 flex items-center justify-between">
              <div className="text-3xl sm:text-4xl font-black font-serif text-navy-950 tracking-tight">
                {Math.round(completionPct)}%
              </div>
              {/* Circular progress indicator */}
              <div className="relative w-11 h-11 flex items-center justify-center">
                <svg className="w-11 h-11 transform -rotate-90" viewBox="0 0 36 36">
                  <path
                    className="text-purple-100"
                    strokeWidth="3.5"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                  <path
                    className="text-purple-600"
                    strokeDasharray={`${Math.round(completionPct)}, 100`}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                </svg>
              </div>
            </div>
            <p className="text-xs text-slate-500 font-medium">
              {completionPct >= 100 ? 'Finish line crossed' : completionPct >= 50 ? 'Halfway checkpoint' : 'Active checkpoint'}
            </p>
          </div>

          {/* Card 5 – Funds Raised */}
          <div className="rounded-2xl p-4 sm:p-5 bg-gradient-to-br from-white via-orange-50/20 to-rose-50/40 border border-rose-200/80 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                FUNDS RAISED
              </span>
            </div>
            <div className="my-2">
              <div className="text-3xl sm:text-4xl font-black font-serif text-navy-950 tracking-tight">
                ₹{eligibleRupees.toLocaleString('en-IN')}
              </div>
            </div>
            <p className="text-xs text-slate-500 font-medium">
              Verified contributions
            </p>
          </div>

        </div>

        {/* 3. THREE MAIN INFORMATION CARDS */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
          
          {/* Card A – Fuel your next step */}
          <div className="clean-card rounded-3xl p-6 sm:p-7 bg-gradient-to-br from-white via-pink-50/20 to-rose-50/30 border border-pink-200/80 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xl font-bold font-serif text-rose-600">
                  Fuel your next step
                </h3>
                <Heart className="w-5 h-5 text-rose-500 fill-rose-500/20" />
              </div>

              {/* Conversion Highlight Badge */}
              <div className="inline-block px-3 py-1 rounded-full bg-rose-50 border border-rose-200/80 text-rose-700 text-xs font-bold mb-4">
                ₹5 = 1 step
              </div>

              {/* Financial Metrics */}
              <div className="space-y-2.5 text-xs text-slate-600 font-medium my-2">
                <div className="flex justify-between items-center py-1 border-b border-slate-100">
                  <span>Verified:</span>
                  <span className="font-bold text-navy-950 text-sm">₹{eligibleRupees.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between items-center py-1 border-b border-slate-100">
                  <span>Pending verification:</span>
                  <span className="font-bold text-slate-700 text-sm">₹{pendingRupees.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between items-center py-1 border-b border-slate-100">
                  <span>Next verified step:</span>
                  <span className="font-bold text-slate-700 text-sm">₹{remainderTowardNextStep} / ₹{conversionRatePaise / 100}</span>
                </div>
              </div>

              {/* Thin progress bar */}
              <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden my-3 border border-slate-200">
                <div
                  className="bg-rose-500 h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, (remainderPaise / conversionRatePaise) * 100)}%` }}
                />
              </div>

              <p className="text-xs text-slate-500 leading-relaxed">
                Every verified ₹5 adds a virtual step. Pending contributions and registration fees do not count.
              </p>
            </div>

            {/* Quick Support buttons to trigger backend API */}
            <div className="mt-5 pt-3 border-t border-pink-100">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-500 uppercase">Quick Boost:</span>
                <div className="flex gap-1.5">
                  {[500, 1250, 2500].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => handleQuickContribute(preset)}
                      className="px-2.5 py-1 text-xs font-bold rounded-lg bg-white border border-pink-200 text-rose-600 hover:bg-rose-50 hover:border-rose-400 transition-all active:scale-95 disabled:opacity-50"
                    >
                      +₹{preset}
                    </button>
                  ))}
                </div>
              </div>
              {contributionSuccess && (
                <div className="mt-2.5 p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold text-center">
                  {contributionSuccess}
                </div>
              )}
            </div>
          </div>

          {/* Card B – Nearby runners */}
          <div className="clean-card rounded-3xl p-6 sm:p-7 bg-white border border-slate-200 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-bold font-serif text-navy-950">
                  Nearby runners
                </h3>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                  Live standings
                </span>
              </div>

              {/* AHEAD OF YOU */}
              <div className="mb-4">
                <div className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider mb-2">
                  AHEAD OF YOU
                </div>
                <div className="space-y-2">
                  {aheadNeighbors.map((runner) => (
                    <div key={runner.id} className="flex items-center justify-between py-1.5 border-b border-slate-100 last:border-b-0">
                      <div className="flex items-center space-x-2.5">
                        <div
                          className="w-7 h-7 rounded-full flex items-center justify-center font-bold text-white text-xs shadow-2xs"
                          style={{ backgroundColor: runner.avatar_color || '#7C3AED' }}
                        >
                          {runner.name.charAt(0)}
                        </div>
                        <span className="text-sm font-bold text-navy-950">{runner.name}</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className="text-xs font-black text-navy-950">{runner.steps_earned.toLocaleString()} steps</span>
                        <span className="text-[11px] font-extrabold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                          +{Math.max(0, runner.steps_earned - stepsEarned)} from you
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* BEHIND YOU */}
              <div>
                <div className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider mb-2">
                  BEHIND YOU
                </div>
                <div className="space-y-2">
                  {behindNeighbors.map((runner) => (
                    <div key={runner.id} className="flex items-center justify-between py-1.5 border-b border-slate-100 last:border-b-0">
                      <div className="flex items-center space-x-2.5">
                        <div
                          className="w-7 h-7 rounded-full flex items-center justify-center font-bold text-white text-xs shadow-2xs"
                          style={{ backgroundColor: runner.avatar_color || '#3B82F6' }}
                        >
                          {runner.name.charAt(0)}
                        </div>
                        <span className="text-sm font-bold text-navy-950">{runner.name}</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className="text-xs font-black text-navy-950">{runner.steps_earned.toLocaleString()} steps</span>
                        <span className="text-[11px] font-extrabold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                          -{Math.max(0, stepsEarned - runner.steps_earned)} from you
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          </div>

          {/* Card C – Next achievement */}
          <div className="clean-card rounded-3xl p-6 sm:p-7 bg-gradient-to-br from-white via-purple-50/20 to-sky-50/30 border border-purple-200/80 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xl font-bold font-serif text-navy-950">
                  Next achievement
                </h3>
                <span className="px-2.5 py-1 rounded-full bg-purple-100 border border-purple-200 text-purple-700 text-xs font-black">
                  {next_achievement.required_percentage}%
                </span>
              </div>

              <div className="flex items-center space-x-2 my-2">
                <Award className="w-4 h-4 text-rose-500" />
                <h4 className="text-base font-bold font-serif text-rose-600">
                  {next_achievement.title}
                </h4>
              </div>

              <p className="text-xs text-slate-500 mb-4 leading-relaxed font-medium">
                {stepsToNextMilestone > 0
                  ? `Just ${stepsToNextMilestone.toLocaleString()} more steps to your next milestone.`
                  : next_achievement.description}
              </p>

              {/* Progress toward next milestone */}
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-black text-navy-950">{stepsEarned.toLocaleString()} / {nextMilestoneTargetSteps.toLocaleString()} steps</span>
                <span className="font-bold text-blue-600">{milestonePct}%</span>
              </div>

              {/* Blue progress bar */}
              <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden border border-slate-200">
                <div
                  className="bg-blue-600 h-full rounded-full transition-all duration-500"
                  style={{ width: `${milestonePct}%` }}
                />
              </div>
            </div>

            {/* White rounded pink-text button */}
            <div className="mt-6">
              <Link
                href="/achievements"
                className="w-full inline-flex items-center justify-center py-2.5 px-4 rounded-full bg-white hover:bg-rose-50 border border-rose-300 text-rose-600 font-bold text-xs sm:text-sm shadow-xs transition-all duration-200"
              >
                View Achievements
              </Link>
            </div>
          </div>

        </div>

        {/* 4. COMMUNITY IMPACT SECTION (One wide card) */}
        <div className="clean-card rounded-3xl p-6 sm:p-8 mb-6 bg-gradient-to-br from-white via-emerald-50/20 to-sky-50/30 border border-sky-200/70 shadow-xs">
          <h2 className="text-xl sm:text-2xl font-black font-serif text-navy-950 mb-6 text-center sm:text-left">
            One community. Real impact.
          </h2>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 text-center">
            {/* Stat 1 */}
            <div className="p-2">
              <div className="text-3xl sm:text-4xl font-black font-serif text-navy-950 tracking-tight">
                {community_stats.total_participants.toLocaleString()}
              </div>
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mt-1">
                Participants
              </div>
            </div>

            {/* Stat 2 */}
            <div className="p-2">
              <div className="text-3xl sm:text-4xl font-black font-serif text-navy-950 tracking-tight">
                {community_stats.total_steps.toLocaleString()}
              </div>
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mt-1">
                Virtual steps
              </div>
            </div>

            {/* Stat 3 */}
            <div className="p-2">
              <div className="text-3xl sm:text-4xl font-black font-serif text-navy-950 tracking-tight">
                ₹{community_stats.total_funds_raised >= 100000
                  ? `${(community_stats.total_funds_raised / 100000).toFixed(2)} lakh`
                  : community_stats.total_funds_raised.toLocaleString('en-IN')}
              </div>
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mt-1">
                Raised together
              </div>
            </div>

            {/* Stat 4 */}
            <div className="p-2">
              <div className="text-3xl sm:text-4xl font-black font-serif text-navy-950 tracking-tight">
                {community_stats.active_cities}
              </div>
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mt-1">
                Active cities
              </div>
            </div>
          </div>
        </div>

        {/* 5. FOOTER NOTE */}
        <div className="text-center py-4">
          <p className="text-xs text-slate-500 font-medium inline-flex items-center justify-center">
            <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500 mr-1.5 shrink-0" />
            <span>A virtual race. A real difference. Steps update after supporter contributions are verified.</span>
          </p>
        </div>

      </main>
    </>
  );
}
