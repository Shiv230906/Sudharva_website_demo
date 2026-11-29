import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { Header } from '../components/Header';
import { marathonApi } from '../services/api';
import { mockAchievementsData } from '../mock/marathonData';
import { AchievementsResponse } from '../types';
import {
  Award, CheckCircle2, Lock, Download, Package, Truck,
  Flame, Sparkles, MapPin, Clock
} from 'lucide-react';

export default function AchievementsPage() {
  const [data, setData] = useState<AchievementsResponse>(mockAchievementsData);

  useEffect(() => {
    marathonApi.getAchievements('SUD-2027-01').then((res) => {
      if (res) {
        setData(res);
      }
    });
  }, []);

  const { participant, milestone_progression, badges, certificate, gift_tracking, recent_activity } = data;
  const currentPct = milestone_progression.current_percentage;

  const milestones = [
    { title: "25% Starter", pct: 25, reached: milestone_progression.starter_25, desc: "First 2,500 steps logged" },
    { title: "50% Halfway Hero", pct: 50, reached: milestone_progression.halfway_50, desc: "Crossed the midpoint" },
    { title: "75% Final Stretch", pct: 75, reached: milestone_progression.final_stretch_75, desc: "Into the final sprint" },
    { title: "100% Finisher", pct: 100, reached: milestone_progression.finisher_100, desc: "Crossed marathon finish line" },
  ];

  return (
    <div className="min-h-screen text-slate-800 flex flex-col">
      <Head>
        <title>SUDHARVA MARATHON 2027 - Achievements & Milestones</title>
      </Head>

      <Header />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Page Header */}
        <div className="mb-8">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold mb-3 uppercase tracking-wider">
            <Award className="w-3.5 h-3.5 text-rose-600" />
            <span>Honors & Rewards</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-navy-950">
            Achievements & Milestones
          </h1>
          <p className="text-slate-500 text-sm sm:text-base mt-2 max-w-2xl">
            Track your milestone progression from Starter to Finisher, claim your digital completion certificate, and track your official physical finisher medal and kit shipment.
          </p>
        </div>

        {/* SECTION 1: MILESTONE PROGRESSION (25%, 50%, 75%, 100%) */}
        <div className="clean-card p-6 sm:p-8 rounded-3xl mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-8 gap-2">
            <div>
              <h2 className="text-xl font-black text-navy-950">Milestone Progression Track</h2>
              <p className="text-xs text-slate-500 font-medium">Unlock official honors as supporter contributions boost your marathon steps</p>
            </div>
            <div className="text-right">
              <span className="text-2xl font-black text-rose-600">{currentPct.toFixed(1)}%</span>
              <span className="text-xs text-slate-500 block font-bold">Total Completion</span>
            </div>
          </div>

          {/* Connected Progression Stepper */}
          <div className="relative">
            {/* Background connecting bar */}
            <div className="absolute top-1/2 left-0 w-full h-2 -translate-y-1/2 bg-slate-100 rounded-full z-0 hidden sm:block border border-slate-200">
              <div
                className="h-full bg-gradient-to-r from-rose-500 via-pink-500 to-purple-600 rounded-full transition-all duration-700"
                style={{ width: `${Math.min(100, currentPct)}%` }}
              />
            </div>

            {/* Stepper Nodes */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-6 relative z-10">
              {milestones.map((m, idx) => (
                <div
                  key={idx}
                  className={`p-5 rounded-2xl border transition-all duration-300 ${
                    m.reached
                      ? 'bg-rose-50/70 border-rose-300 shadow-sm'
                      : 'bg-white border-slate-200 opacity-80'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm ${
                        m.reached
                          ? 'bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-sm'
                          : 'bg-slate-100 text-slate-400 border border-slate-200'
                      }`}
                    >
                      {m.reached ? <CheckCircle2 className="w-5 h-5 text-white" /> : <Lock className="w-4 h-4 text-slate-400" />}
                    </div>
                    <span
                      className={`text-xs font-black px-2 py-0.5 rounded-md ${
                        m.reached
                          ? 'bg-rose-100 text-rose-700 border border-rose-200'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {m.pct}%
                    </span>
                  </div>
                  <h3 className="font-extrabold text-navy-950 text-sm mb-1">{m.title}</h3>
                  <p className="text-xs text-slate-500 font-medium">{m.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* SECTION 2: BADGE COLLECTION */}
        <div className="mb-10">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-xl font-black text-navy-950">Badge Collection</h2>
              <p className="text-xs text-slate-500 font-medium">Honoring donor engagement, consistency, and running milestones</p>
            </div>
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-700">
              {badges.filter((b) => b.is_unlocked).length} of {badges.length} Unlocked
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {badges.map((b) => (
              <div
                key={b.id}
                className={`p-6 rounded-2xl clean-card border transition-all duration-200 relative overflow-hidden ${
                  b.is_unlocked
                    ? 'border-slate-200 hover:border-rose-300'
                    : 'border-slate-200 opacity-60 bg-slate-50'
                }`}
              >
                <div className="flex items-start space-x-4">
                  {/* Badge Icon */}
                  <div
                    className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 shadow-sm ${
                      b.is_unlocked
                        ? 'bg-rose-50 border border-rose-200 text-rose-600'
                        : 'bg-slate-100 border border-slate-200 text-slate-400'
                    }`}
                  >
                    {b.is_unlocked ? (
                      <Award className="w-7 h-7 text-rose-600" />
                    ) : (
                      <Lock className="w-5 h-5" />
                    )}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <h3 className="font-black text-navy-950 text-base">{b.title}</h3>
                      {b.is_unlocked ? (
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                          Unlocked
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-500">
                          Locked
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-1.5 leading-relaxed font-medium">
                      {b.description}
                    </p>
                    <div className="text-[11px] font-bold text-rose-600 mt-2">
                      Required: {b.required_percentage}% completion
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* SECTION 3 & 4: COMPLETION CERTIFICATE & PHYSICAL GIFT TRACKER */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-10">
          
          {/* Digital Completion Certificate */}
          <div className="clean-card p-6 sm:p-8 rounded-3xl flex flex-col justify-between">
            <div>
              <div className="flex items-center space-x-3 mb-4">
                <div className="p-2.5 rounded-xl bg-purple-50 text-purple-600">
                  <Award className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-navy-950">Digital Finisher Certificate</h3>
                  <p className="text-xs text-slate-500 font-medium">Officially verified completion record</p>
                </div>
              </div>

              {/* Certificate Preview Card */}
              <div className="my-6 p-6 rounded-2xl bg-gradient-to-br from-blue-50/70 via-pink-50/50 to-purple-50/70 border-2 border-dashed border-rose-300 relative overflow-hidden">
                <div className="text-center space-y-2">
                  <span className="text-[10px] font-bold tracking-widest text-rose-700 uppercase">
                    Official Certificate of Participation
                  </span>
                  <h4 className="text-2xl font-black text-navy-950">
                    {participant.name}
                  </h4>
                  <p className="text-xs text-slate-600 max-w-sm mx-auto">
                    Recognized for running in the <strong className="text-navy-950">{participant.category.name}</strong> category with over <strong className="text-rose-600">{participant.step_progress.steps_earned.toLocaleString()} verified steps</strong>.
                  </p>
                  <div className="pt-2 flex justify-center items-center space-x-4 text-[11px] text-slate-500 font-mono">
                    <span>ID: {certificate?.certificate_code || "SUD-2027-01"}</span>
                    <span>•</span>
                    <span>Sudharva Marathon 2027</span>
                  </div>
                </div>
              </div>
            </div>

            <button
              onClick={() => alert(`Certificate downloaded: ${certificate?.certificate_code || "SUD-2027-01"}`)}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 font-bold text-sm text-white shadow-md shadow-rose-500/20 flex items-center justify-center space-x-2 transition-all duration-200"
            >
              <Download className="w-4 h-4" />
              <span>Download Official Certificate</span>
            </button>
          </div>

          {/* Physical Finisher Gift & Medal Tracker */}
          <div className="clean-card p-6 sm:p-8 rounded-3xl flex flex-col justify-between">
            <div>
              <div className="flex items-center space-x-3 mb-4">
                <div className="p-2.5 rounded-xl bg-rose-50 text-rose-600">
                  <Package className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-navy-950">Physical Finisher Kit Tracker</h3>
                  <p className="text-xs text-slate-500 font-medium">Official medal, dri-fit runner tee, & bib frame</p>
                </div>
              </div>

              {/* Status Stepper */}
              <div className="my-6 space-y-4">
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-bold text-slate-500 uppercase">Shipment Status</span>
                    <span className="text-xs font-black px-2.5 py-1 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-200">
                      {gift_tracking?.status || 'DISPATCHED'}
                    </span>
                  </div>

                  <div className="flex items-center space-x-3 pt-2">
                    <Truck className="w-5 h-5 text-rose-600 shrink-0" />
                    <div>
                      <div className="text-sm font-bold text-navy-950">{gift_tracking?.item_name || 'Official Finisher Kit & Medal'}</div>
                      <div className="text-xs text-slate-500">Carrier: {gift_tracking?.courier_partner} • AWB #{gift_tracking?.tracking_number}</div>
                    </div>
                  </div>

                  <div className="flex items-center space-x-3 pt-1 text-xs text-slate-600">
                    <MapPin className="w-4 h-4 text-purple-600 shrink-0" />
                    <span className="truncate">{gift_tracking?.shipping_address}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs text-slate-500 font-medium">
              <span>Estimated Delivery:</span>
              <span className="text-navy-950 font-bold">{gift_tracking?.estimated_delivery || 'March 2, 2027'}</span>
            </div>
          </div>

        </div>

        {/* SECTION 5: RECENT ACTIVITY */}
        <div className="clean-card p-6 sm:p-8 rounded-3xl mb-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-xl font-black text-navy-950">Recent Activity & Contributions</h2>
              <p className="text-xs text-slate-500 font-medium">Log of received supporter contributions and milestone unlocks</p>
            </div>
            <Clock className="w-5 h-5 text-slate-400" />
          </div>

          <div className="space-y-4">
            {recent_activity.map((act, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 border border-slate-200/80 hover:border-rose-200 hover:bg-white transition-all"
              >
                <div className="flex items-center space-x-4">
                  <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center shadow-xs">
                    {act.type === 'CONTRIBUTION' ? <Flame className="w-5 h-5" /> : <Sparkles className="w-5 h-5" />}
                  </div>
                  <div>
                    <div className="text-sm font-bold text-navy-950">{act.title}</div>
                    <div className="text-xs text-slate-500 mt-0.5">{act.description}</div>
                  </div>
                </div>
                <div className="text-xs text-slate-400 font-bold whitespace-nowrap pl-4">
                  {act.timestamp}
                </div>
              </div>
            ))}
          </div>
        </div>

      </main>
    </div>
  );
}
