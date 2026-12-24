import React from 'react';
import { CheckCircle2, RotateCcw, Flame, Award, Trash2, Apple, BookMarked } from 'lucide-react';
import { ExtraIndexMeta, IndexMeta, Level, UserProgress } from '../types/vocab';

interface ProgressDashboardProps {
  indexMeta: IndexMeta | null;
  extraIndex: ExtraIndexMeta | null;
  progress: UserProgress;
  darkMode: boolean;
  onJumpToDay: (level: Level, day: number) => void;
  onJumpToObstGemuese: () => void;
  onJumpToExtraDay: (day: number) => void;
  onResetProgress: () => void;
}

const LEVELS: Level[] = ['A1', 'A2', 'B1'];

export const ProgressDashboard: React.FC<ProgressDashboardProps> = ({
  indexMeta,
  extraIndex,
  progress,
  darkMode,
  onJumpToDay,
  onJumpToObstGemuese,
  onJumpToExtraDay,
  onResetProgress,
}) => {
  const masteredIds = Object.keys(progress.mastered).filter((k) => progress.mastered[k]);
  const reviewIds = Object.keys(progress.review).filter((k) => progress.review[k]);
  const extraTotal = extraIndex?.totalWords || 3847;
  const totalWords = (indexMeta?.totalWords || 5465) + 300 + extraTotal;
  const overallPct = Math.round((masteredIds.length / totalWords) * 100);
  const ogMastered = masteredIds.filter((id) => id.startsWith('og_')).length;
  const exMastered = masteredIds.filter((id) => id.startsWith('ex_')).length;
  const countForExtraDay = (day: number) => {
    const prefix = `ex_d${String(day).padStart(2, '0')}_`;
    return masteredIds.filter((id) => id.startsWith(prefix)).length;
  };

  const countForDay = (lvl: Level, day: number) => {
    const prefix = `${lvl.toLowerCase()}_d${String(day).padStart(2, '0')}_`;
    return masteredIds.filter((id) => id.startsWith(prefix)).length;
  };

  const countForLevel = (lvl: Level) => {
    const prefix = `${lvl.toLowerCase()}_`;
    return masteredIds.filter((id) => id.startsWith(prefix)).length;
  };

  const surface = darkMode
    ? 'border-slate-800 bg-slate-900 text-white'
    : 'border-slate-200 bg-white text-slate-900 shadow-xs';

  return (
    <div className="space-y-6">
      {/* Top KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className={`rounded-2xl border p-5 ${surface}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400">মোট মুখস্থ শব্দ</span>
            <CheckCircle2 className="h-5 w-5 text-emerald-500" />
          </div>
          <div className="mt-2 text-3xl font-extrabold">
            {masteredIds.length} <span className="text-base font-medium text-slate-400">/ {totalWords}</span>
          </div>
          <div className="mt-2 h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div className="h-full bg-emerald-500" style={{ width: `${overallPct}%` }} />
          </div>
        </div>

        <div className={`rounded-2xl border p-5 ${surface}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400">রিভিশন কিউ (Needs Practice)</span>
            <RotateCcw className="h-5 w-5 text-amber-500" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-amber-500">{reviewIds.length}</div>
          <p className="font-bn mt-1 text-xs text-slate-400">
            ফ্ল্যাশকার্ডে গিয়ে রিভিশন ফিল্টার দিয়ে প্র্যাকটিস করুন।
          </p>
        </div>

        <div className={`rounded-2xl border p-5 ${surface}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400">দৈনিক স্টাডি স্ট্রিক</span>
            <Flame className="h-5 w-5 text-rose-500" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-rose-500">{progress.streakDays} দিন</div>
          <p className="font-bn mt-1 text-xs text-slate-400">প্রতিদিন অন্তত ১ দিনের শব্দ পড়ুন!</p>
        </div>
      </div>

      {/* Per-Level 30-Day Mastery Grids */}
      {indexMeta &&
        LEVELS.map((lvl) => {
          const days = indexMeta.levels[lvl];
          const lvlTotal = days.reduce((acc, d) => acc + d.count, 0);
          const lvlMastered = countForLevel(lvl);
          return (
            <div key={lvl} className={`rounded-2xl border p-5 ${surface}`}>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Award className="h-5 w-5 text-indigo-500" />
                  <h3 className="text-lg font-extrabold">
                    German {lvl} — 30-Day Roadmap
                  </h3>
                </div>
                <span className="text-xs font-bold text-emerald-500">
                  {lvlMastered} / {lvlTotal} Mastered
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-10 gap-2">
                {days.map((d) => {
                  const m = countForDay(lvl, d.day);
                  const pct = d.count > 0 ? Math.round((m / d.count) * 100) : 0;
                  return (
                    <button
                      key={d.day}
                      onClick={() => onJumpToDay(lvl, d.day)}
                      title={d.chapter}
                      className={`rounded-xl border p-2.5 text-left transition cursor-pointer ${
                        pct === 100
                          ? 'border-emerald-500 bg-emerald-500/15'
                          : pct > 0
                          ? 'border-indigo-500/40 bg-indigo-500/10'
                          : darkMode
                          ? 'border-slate-800 bg-slate-950/50 hover:border-slate-700'
                          : 'border-slate-200 bg-slate-50 hover:border-indigo-300'
                      }`}
                    >
                      <div className="text-xs font-extrabold">Day {String(d.day).padStart(2, '0')}</div>
                      <div className="mt-1 text-[10px] text-slate-400">
                        {m}/{d.count}
                      </div>
                      <div className="mt-1.5 h-1 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div className="h-full bg-emerald-500" style={{ width: `${pct}%` }} />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}

      {/* Obst & Gemüse Progress Card */}
      <div className={`rounded-2xl border p-5 ${surface}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Apple className="h-5 w-5 text-emerald-500" />
            <div>
              <h3 className="text-lg font-extrabold">Obst & Gemüse — ৩০০টি ফল ও শাকসবজি</h3>
              <p className="font-bn text-xs text-slate-400">
                ১৫০টি ফলের নাম (Obst) + ১৫০টি শাকসবজির নাম (Gemüse)
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-emerald-500">{ogMastered} / 300 Mastered</span>
            <button
              onClick={onJumpToObstGemuese}
              className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500 cursor-pointer"
            >
              খুলুন →
            </button>
          </div>
        </div>
        <div className="mt-3 h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div className="h-full bg-emerald-500" style={{ width: `${Math.round((ogMastered / 300) * 100)}%` }} />
        </div>
      </div>

      {/* Extra Vocabulary 30-Day Progress Grid */}
      {extraIndex && (
        <div className={`rounded-2xl border p-5 ${surface}`}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BookMarked className="h-5 w-5 text-sky-500" />
              <h3 className="text-lg font-extrabold">
                এক্সট্রা ভোকাবুলারি — 30-Day Roadmap ({extraTotal} Words)
              </h3>
            </div>
            <span className="text-xs font-bold text-emerald-500">
              {exMastered} / {extraTotal} Mastered
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-10 gap-2">
            {extraIndex.days.map((d) => {
              const m = countForExtraDay(d.day);
              const pct = d.count > 0 ? Math.round((m / d.count) * 100) : 0;
              return (
                <button
                  key={d.day}
                  onClick={() => onJumpToExtraDay(d.day)}
                  title={d.chapter}
                  className={`rounded-xl border p-2.5 text-left transition cursor-pointer ${
                    pct === 100
                      ? 'border-emerald-500 bg-emerald-500/15'
                      : pct > 0
                      ? 'border-sky-500/40 bg-sky-500/10'
                      : darkMode
                      ? 'border-slate-800 bg-slate-950/50 hover:border-slate-700'
                      : 'border-slate-200 bg-slate-50 hover:border-sky-300'
                  }`}
                >
                  <div className="text-xs font-extrabold">Day {String(d.day).padStart(2, '0')}</div>
                  <div className="mt-1 text-[10px] text-slate-400">
                    {m}/{d.count}
                  </div>
                  <div className="mt-1.5 h-1 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full bg-sky-500" style={{ width: `${pct}%` }} />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex justify-end">
        <button
          onClick={() => {
            if (window.confirm('আপনি কি নিশ্চিতভাবে সব প্রগ্রেস ডেটা রিসেট করতে চান?')) {
              onResetProgress();
            }
          }}
          className="flex items-center gap-2 rounded-xl border border-rose-500/30 px-4 py-2 text-xs font-bold text-rose-500 hover:bg-rose-500/10 cursor-pointer"
        >
          <Trash2 className="h-4 w-4" />
          <span>প্রগ্রেস রিসেট করুন</span>
        </button>
      </div>
    </div>
  );
};
