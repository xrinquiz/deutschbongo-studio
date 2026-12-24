import React, { useState, useEffect, useRef } from 'react';
import {
  BookOpen,
  Layers,
  Mic,
  BarChart3,
  Search,
  Sun,
  Moon,
  Sparkles,
  Flame,
  X,
  ChevronLeft,
  ChevronRight,
  Apple,
  BookMarked,
} from 'lucide-react';
import { Level, SearchLevel, StudyMode, DayMeta, SearchEntry } from '../types/vocab';

interface NavbarProps {
  level: Level;
  day: number;
  mode: StudyMode;
  daysMeta: DayMeta[];
  darkMode: boolean;
  streakDays: number;
  totalMastered: number;
  totalWords: number;
  hasGeminiKey: boolean;
  onSelectLevel: (lvl: Level) => void;
  onSelectDay: (d: number) => void;
  onSelectMode: (m: StudyMode) => void;
  onToggleDark: () => void;
  onOpenSettings: () => void;
  onJumpToWord: (level: SearchLevel, day: number, wordId: string) => void;
}

const LEVELS: Level[] = ['A1', 'A2', 'B1'];

export const Navbar: React.FC<NavbarProps> = ({
  level,
  day,
  mode,
  daysMeta,
  darkMode,
  streakDays,
  totalMastered,
  totalWords,
  hasGeminiKey,
  onSelectLevel,
  onSelectDay,
  onSelectMode,
  onToggleDark,
  onOpenSettings,
  onJumpToWord,
}) => {
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [searchIdx, setSearchIdx] = useState<SearchEntry[] | null>(null);
  const [loadingIdx, setLoadingIdx] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchOpen && !searchIdx && !loadingIdx) {
      setLoadingIdx(true);
      fetch('/data/search_index.json')
        .then((r) => r.json())
        .then((data: SearchEntry[]) => {
          setSearchIdx(data);
          setLoadingIdx(false);
        })
        .catch(() => setLoadingIdx(false));
    }
    if (searchOpen) {
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [searchOpen, searchIdx, loadingIdx]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const results = React.useMemo(() => {
    if (!searchIdx || !query.trim()) return [];
    const q = query.trim().toLowerCase();
    const out: SearchEntry[] = [];
    for (const item of searchIdx) {
      if (
        item.w.toLowerCase().includes(q) ||
        item.e.toLowerCase().includes(q) ||
        item.b.toLowerCase().includes(q)
      ) {
        out.push(item);
        if (out.length >= 30) break;
      }
    }
    return out;
  }, [searchIdx, query]);

  const cardBg = darkMode ? 'bg-slate-900/95 border-slate-800' : 'bg-white/95 border-slate-200';

  return (
    <>
      <header
        className={`sticky top-0 z-40 border-b backdrop-blur-md transition-colors ${cardBg}`}
      >
        <div className="mx-auto max-w-7xl px-3 sm:px-6">
          {/* Top Row */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 py-2.5 sm:py-3">
            {/* Brand */}
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 via-rose-500 to-indigo-600 text-white shadow-md shadow-rose-500/20">
                <span className="text-base sm:text-lg font-extrabold tracking-tight">DB</span>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="truncate text-sm sm:text-lg font-extrabold tracking-tight">
                    DeutschBongo <span className="text-amber-500">Studio</span>
                  </h1>
                  <span
                    className={`hidden md:inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    Netzwerk neu A1–B1
                  </span>
                </div>
                <p className={`hidden sm:block text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  Visual Vocabulary • A1/A2/B2 Sentences • Solo Flashcards
                </p>
              </div>
            </div>

            {/* Right Utility Actions (placed above level/day on narrow mobile, right-aligned on desktop) */}
            <div className="flex items-center gap-1.5 sm:gap-2 lg:order-3">
              <button
                onClick={() => setSearchOpen(true)}
                aria-label="Search words"
                className={`flex items-center gap-1.5 rounded-xl border px-2.5 sm:px-3 py-1.5 min-h-[36px] text-xs font-semibold transition cursor-pointer ${
                  darkMode
                    ? 'border-slate-700 bg-slate-800 text-slate-300 hover:border-slate-600'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                }`}
              >
                <Search className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">শব্দ খুঁজুন</span>
                <kbd
                  className={`hidden md:inline rounded px-1.5 py-0.5 text-[10px] ${
                    darkMode ? 'bg-slate-700 text-slate-300' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  Ctrl+K
                </kbd>
              </button>

              <div
                title="Study Streak & Mastered Words"
                className={`hidden xl:flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs font-bold ${
                  darkMode ? 'bg-amber-500/10 text-amber-400' : 'bg-amber-50 text-amber-700'
                }`}
              >
                <Flame className="h-3.5 w-3.5 fill-current" />
                <span>{streakDays}d</span>
                <span className="opacity-40">|</span>
                <span>
                  {totalMastered}/{totalWords || 5465}
                </span>
              </div>

              <button
                onClick={onOpenSettings}
                title="AI Tutor & Settings"
                className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 min-h-[36px] text-xs font-semibold transition cursor-pointer ${
                  hasGeminiKey
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-500'
                    : darkMode
                    ? 'border-slate-700 bg-slate-800 text-slate-300 hover:text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">AI Tutor</span>
              </button>

              <button
                onClick={onToggleDark}
                aria-label="Toggle Dark Mode"
                className={`rounded-xl border p-2 min-h-[36px] min-w-[36px] flex items-center justify-center transition cursor-pointer ${
                  darkMode
                    ? 'border-slate-700 bg-slate-800 text-amber-400 hover:bg-slate-700'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                }`}
              >
                {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
            </div>

            {/* Level + Day Selector */}
            <div className="flex w-full lg:w-auto lg:order-2 items-center gap-2 min-w-0">
              {/* Level Pill */}
              <div
                className={`inline-flex shrink-0 rounded-xl p-1 ${
                  darkMode ? 'bg-slate-800' : 'bg-slate-100'
                }`}
              >
                {LEVELS.map((lvl) => {
                  const active = level === lvl;
                  return (
                    <button
                      key={lvl}
                      onClick={() => onSelectLevel(lvl)}
                      className={`rounded-lg px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                        active
                          ? 'bg-indigo-600 text-white shadow-sm'
                          : darkMode
                          ? 'text-slate-300 hover:text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {lvl}
                    </button>
                  );
                })}
              </div>

              {/* Day Prev / Dropdown / Next */}
              <div
                className={`flex flex-1 min-w-0 items-center rounded-xl border ${
                  darkMode ? 'border-slate-700 bg-slate-800/80' : 'border-slate-200 bg-slate-50'
                }`}
              >
                <button
                  onClick={() => day > 1 && onSelectDay(day - 1)}
                  disabled={day <= 1}
                  title="Previous Day"
                  className="shrink-0 p-2 disabled:opacity-30 hover:text-indigo-500 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <select
                  value={day}
                  onChange={(e) => onSelectDay(Number(e.target.value))}
                  aria-label="Select Day"
                  className={`w-full min-w-0 lg:max-w-[260px] truncate bg-transparent py-1.5 pr-1 text-xs sm:text-sm font-bold outline-none cursor-pointer ${
                    darkMode ? 'text-white' : 'text-slate-800'
                  }`}
                >
                  {(daysMeta.length > 0
                    ? daysMeta
                    : Array.from({ length: 30 }, (_, i) => ({
                        day: i + 1,
                        chapter: `Day ${i + 1}`,
                        count: 0,
                      }))
                  ).map((dm) => (
                    <option
                      key={dm.day}
                      value={dm.day}
                      className={darkMode ? 'bg-slate-900 text-white' : 'bg-white text-slate-900'}
                    >
                      Day {String(dm.day).padStart(2, '0')} — {dm.chapter.replace(/^Kapitel\s+\d+:\s*/, '')} ({dm.count})
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => day < 30 && onSelectDay(day + 1)}
                  disabled={day >= 30}
                  title="Next Day"
                  className="shrink-0 p-2 disabled:opacity-30 hover:text-indigo-500 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Mode Tabs Row */}
          <nav className="no-scrollbar -mb-px flex gap-1 overflow-x-auto pb-0">
            {(
              [
                { id: 'study', label: 'ভোকাবুলারি ও বাক্য', sub: 'Study Deck', icon: BookOpen },
                { id: 'obst_gemuese', label: 'ফল ও শাকসবজি', sub: 'Obst & Gemüse', icon: Apple },
                { id: 'extra_vocab', label: 'এক্সট্রা ভোকাবুলারি', sub: '30-Day • 3,847', icon: BookMarked },
                { id: 'flashcards', label: 'ফ্ল্যাশকার্ড প্র্যাকটিস', sub: 'DE ↔ BN Flip', icon: Layers },
                { id: 'speaking', label: 'স্পিকিং ও বাক্য ল্যাব', sub: 'Quiz & Shadowing', icon: Mic },
                { id: 'progress', label: 'আমার অগ্রগতি', sub: '30-Day Tracker', icon: BarChart3 },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => onSelectMode(tab.id)}
                  className={`flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-2.5 text-xs sm:text-sm font-bold transition cursor-pointer ${
                    active
                      ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                      : darkMode
                      ? 'border-transparent text-slate-400 hover:text-slate-200'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{tab.label}</span>
                  <span
                    className={`hidden md:inline rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                      active
                        ? 'bg-indigo-500/15 text-indigo-500'
                        : darkMode
                        ? 'bg-slate-800 text-slate-400'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {tab.sub}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Global Search Modal */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 p-4 pt-16 backdrop-blur-sm"
          onClick={() => setSearchOpen(false)}
        >
          <div
            className={`w-full max-w-2xl overflow-hidden rounded-2xl border shadow-2xl ${
              darkMode ? 'border-slate-700 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-900'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className={`flex items-center gap-3 border-b px-4 py-3 ${
                darkMode ? 'border-slate-800' : 'border-slate-100'
              }`}
            >
              <Search className="h-5 w-5 text-indigo-500" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="যেকোনো জার্মান, ইংরেজি বা বাংলা শব্দ লিখুন (যেমন: Pilz, Ausbildung, আকাশ)..."
                className="w-full bg-transparent text-sm outline-none"
              />
              <button
                onClick={() => setSearchOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-96 overflow-y-auto p-2">
              {loadingIdx && (
                <p className="py-8 text-center text-sm text-slate-400">Loading 9,612-word search index...</p>
              )}
              {!loadingIdx && !query.trim() && (
                <p className="py-8 text-center text-xs text-slate-400">
                  A1, A2, B1, ফল-শাকসবজি ও এক্সট্রা ভোকাবুলারি — মোট ৯,৬১২টি শব্দের মধ্যে সরাসরি খুঁজুন
                </p>
              )}
              {!loadingIdx && query.trim() && results.length === 0 && (
                <p className="py-8 text-center text-sm text-slate-400">কোনো শব্দ পাওয়া যায়নি।</p>
              )}
              {results.map((r) => (
                <button
                  key={r.id}
                  onClick={() => {
                    onJumpToWord(r.l, r.d, r.id);
                    setSearchOpen(false);
                    setQuery('');
                  }}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition cursor-pointer ${
                    darkMode ? 'hover:bg-slate-800' : 'hover:bg-indigo-50/70'
                  }`}
                >
                  <div>
                    <div className="font-bold text-sm">{r.w}</div>
                    <div className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                      {r.e} • <span className="font-bn">{r.b}</span>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-bold ${
                      r.l === 'OG'
                        ? 'bg-emerald-500/15 text-emerald-500'
                        : r.l === 'EX'
                        ? 'bg-sky-500/15 text-sky-500'
                        : 'bg-indigo-500/15 text-indigo-500'
                    }`}
                  >
                    {r.l === 'OG'
                      ? r.d === 1
                        ? '🍎 Obst'
                        : '🥦 Gemüse'
                      : r.l === 'EX'
                      ? `📘 Extra • Day ${String(r.d).padStart(2, '0')}`
                      : `${r.l} • Day ${String(r.d).padStart(2, '0')}`}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
