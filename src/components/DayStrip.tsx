import React, { useState } from 'react';
import { Calendar, ChevronDown, ChevronUp, CheckCircle2 } from 'lucide-react';
import { DayMeta, Level } from '../types/vocab';

interface DayStripProps {
  level: Level;
  currentDay: number;
  daysMeta: DayMeta[];
  darkMode: boolean;
  dayMasteredCounts: Record<number, number>;
  onSelectDay: (d: number) => void;
}

export const DayStrip: React.FC<DayStripProps> = ({
  level,
  currentDay,
  daysMeta,
  darkMode,
  dayMasteredCounts,
  onSelectDay,
}) => {
  const [expanded, setExpanded] = useState(false);

  const currentMeta = daysMeta.find((d) => d.day === currentDay);
  const currentMastered = dayMasteredCounts[currentDay] || 0;
  const currentTotal = currentMeta?.count || 0;
  const pct = currentTotal > 0 ? Math.round((currentMastered / currentTotal) * 100) : 0;

  return (
    <div
      className={`rounded-2xl border p-4 transition-colors ${
        darkMode ? 'border-slate-800 bg-slate-900/70' : 'border-slate-200 bg-white shadow-xs'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white font-extrabold text-sm shadow-sm">
            {level}
            <br />
            D{String(currentDay).padStart(2, '0')}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-extrabold">
                {level} — Day {String(currentDay).padStart(2, '0')}
              </h2>
              {currentMeta && (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    darkMode ? 'bg-indigo-500/15 text-indigo-300' : 'bg-indigo-50 text-indigo-700'
                  }`}
                >
                  {currentMeta.chapter}
                </span>
              )}
            </div>
            <div className="mt-1 flex items-center gap-3 text-xs">
              <span className={darkMode ? 'text-slate-400' : 'text-slate-500'}>
                আজকের শব্দ: <strong>{currentTotal}টি</strong>
              </span>
              <span className="text-emerald-500 font-semibold flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" />
                মুখস্থ: {currentMastered}/{currentTotal} ({pct}%)
              </span>
            </div>
          </div>
        </div>

        <button
          onClick={() => setExpanded((p) => !p)}
          className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition cursor-pointer ${
            darkMode
              ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Calendar className="h-4 w-4 text-indigo-500" />
          <span>৩০ দিনের প্ল্যান দেখুন</span>
          {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
      </div>

      {/* Progress Bar */}
      <div
        className={`mt-3 h-2 w-full overflow-hidden rounded-full ${
          darkMode ? 'bg-slate-800' : 'bg-slate-100'
        }`}
      >
        <div
          className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-sky-500 to-emerald-500 transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* Expandable 30-Day Grid */}
      {expanded && (
        <div className="mt-4 grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-10 gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
          {daysMeta.map((dm) => {
            const active = dm.day === currentDay;
            const mCount = dayMasteredCounts[dm.day] || 0;
            const done = dm.count > 0 && mCount >= dm.count;
            return (
              <button
                key={dm.day}
                onClick={() => {
                  onSelectDay(dm.day);
                  setExpanded(false);
                }}
                title={`${dm.chapter} (${dm.count} words)`}
                className={`group relative flex flex-col items-start rounded-xl border p-2 text-left transition cursor-pointer ${
                  active
                    ? 'border-indigo-500 bg-indigo-600 text-white shadow-md'
                    : done
                    ? darkMode
                      ? 'border-emerald-700/60 bg-emerald-950/40 text-emerald-200'
                      : 'border-emerald-300 bg-emerald-50 text-emerald-900'
                    : darkMode
                    ? 'border-slate-800 bg-slate-800/60 text-slate-300 hover:border-slate-600'
                    : 'border-slate-200 bg-slate-50/80 text-slate-700 hover:border-indigo-300 hover:bg-white'
                }`}
              >
                <div className="flex w-full items-center justify-between text-xs font-extrabold">
                  <span>Day {String(dm.day).padStart(2, '0')}</span>
                  {done && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />}
                </div>
                <span
                  className={`mt-0.5 line-clamp-1 text-[10px] ${
                    active ? 'text-indigo-100' : darkMode ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  {dm.chapter.replace(/^Kapitel\s+\d+:\s*/, '')}
                </span>
                <span
                  className={`mt-1 text-[10px] font-semibold ${
                    active ? 'text-indigo-100' : 'text-slate-400'
                  }`}
                >
                  {mCount}/{dm.count}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
