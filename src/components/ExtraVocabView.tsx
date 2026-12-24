import React, { useState, useMemo, useEffect } from 'react';
import {
  BookOpen,
  Layers,
  Mic,
  Search,
  CheckCircle2,
  CheckCheck,
  Volume2,
  Filter,
  Calendar,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import { ExtraIndexMeta, ExtraDayData, UserProgress } from '../types/vocab';
import { WordCard } from './WordCard';
import { FlashcardArena } from './FlashcardArena';
import { SpeakingLab } from './SpeakingLab';
import { getGermanVoiceInfo } from '../utils/speech';

interface ExtraVocabViewProps {
  extraIndex: ExtraIndexMeta | null;
  extraDay: number;
  dayData: ExtraDayData | null;
  loading: boolean;
  darkMode: boolean;
  progress: UserProgress;
  highlightedWordId: string | null;
  geminiKey: string;
  onSelectDay: (d: number) => void;
  onToggleMastered: (id: string) => void;
  onToggleReview: (id: string) => void;
  onMarkMastered: (id: string, val: boolean) => void;
  onMarkReview: (id: string, val: boolean) => void;
  onMarkAllDayMastered: () => void;
  onSaveNote: (id: string, note: string) => void;
  onOpenSettings: () => void;
}

type SubMode = 'cards' | 'flashcards' | 'speaking';
type PosFilter = 'ALL' | 'noun' | 'verb' | 'adj_phrase' | 'UNMASTERED' | 'REVIEW';

export const ExtraVocabView: React.FC<ExtraVocabViewProps> = ({
  extraIndex,
  extraDay,
  dayData,
  loading,
  darkMode,
  progress,
  highlightedWordId,
  geminiKey,
  onSelectDay,
  onToggleMastered,
  onToggleReview,
  onMarkMastered,
  onMarkReview,
  onMarkAllDayMastered,
  onSaveNote,
  onOpenSettings,
}) => {
  const [subMode, setSubMode] = useState<SubMode>('cards');
  const [posFilter, setPosFilter] = useState<PosFilter>('ALL');
  const [query, setQuery] = useState('');
  const [gridExpanded, setGridExpanded] = useState(false);
  const [visibleCount, setVisibleCount] = useState(30);

  useEffect(() => {
    setVisibleCount(30);
    setPosFilter('ALL');
    setQuery('');
  }, [extraDay]);

  useEffect(() => {
    setVisibleCount(30);
  }, [posFilter, query]);

  const daysMeta = extraIndex?.days || [];
  const currentMeta = daysMeta.find((d) => d.day === extraDay);

  const dayMasteredCounts = useMemo(() => {
    const counts: Record<number, number> = {};
    for (const [id, ok] of Object.entries(progress.mastered)) {
      if (!ok || !id.startsWith('ex_d')) continue;
      const m = id.match(/^ex_d(\d{2})_/);
      if (m) {
        const dNum = parseInt(m[1], 10);
        counts[dNum] = (counts[dNum] || 0) + 1;
      }
    }
    return counts;
  }, [progress.mastered]);

  const totalExtraMastered = useMemo(
    () => Object.values(dayMasteredCounts).reduce((a, b) => a + b, 0),
    [dayMasteredCounts]
  );

  const filteredWords = useMemo(() => {
    if (!dayData) return [];
    const q = query.trim().toLowerCase();
    return dayData.words.filter((w) => {
      if (posFilter === 'noun' && w.pos !== 'noun') return false;
      if (posFilter === 'verb' && w.pos !== 'verb') return false;
      if (posFilter === 'adj_phrase' && w.pos !== 'adj' && w.pos !== 'phrase') return false;
      if (posFilter === 'UNMASTERED' && progress.mastered[w.id]) return false;
      if (posFilter === 'REVIEW' && !progress.review[w.id]) return false;
      if (q) {
        const hit =
          w.word.toLowerCase().includes(q) ||
          w.en.toLowerCase().includes(q) ||
          w.bn.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [dayData, posFilter, query, progress.mastered, progress.review]);

  useEffect(() => {
    if (!highlightedWordId || loading || !dayData) return;
    setSubMode('cards');
    setPosFilter('ALL');
    setQuery('');
    const idx = dayData.words.findIndex((w) => w.id === highlightedWordId);
    if (idx >= visibleCount) {
      setVisibleCount(idx + 10);
    }
    const t = setTimeout(() => {
      const el = document.getElementById(`word-${highlightedWordId}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 140);
    return () => clearTimeout(t);
  }, [highlightedWordId, loading, dayData, visibleCount]);

  const currentMastered = dayMasteredCounts[extraDay] || 0;
  const currentTotal = currentMeta?.count || dayData?.count || 0;
  const dayPct = currentTotal > 0 ? Math.round((currentMastered / currentTotal) * 100) : 0;
  const voiceInfo = getGermanVoiceInfo();

  return (
    <div className="space-y-5">
      {/* Header & 30-Day Plan Selector */}
      <div
        className={`rounded-2xl border p-4 sm:p-5 transition-colors ${
          darkMode
            ? 'border-sky-800/50 bg-gradient-to-br from-sky-950/60 via-slate-900 to-slate-900'
            : 'border-sky-200 bg-gradient-to-br from-sky-50 via-white to-indigo-50/50 shadow-xs'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-sky-600 px-3 py-0.5 text-[11px] font-extrabold text-white">
                📘 এক্সট্রা ভোকাবুলারি • Langenscheidt
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  darkMode ? 'bg-slate-800 text-indigo-300' : 'bg-indigo-50 text-indigo-700'
                }`}
              >
                <Volume2 className="h-3 w-3" />
                জার্মান উচ্চারণ ({voiceInfo.available ? 'de-DE সক্রিয়' : 'de-DE'})
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              Extra Vocabulary — Day {String(extraDay).padStart(2, '0')} ({currentTotal} Words)
            </h2>
            {currentMeta?.chapter && (
              <p className={`text-xs sm:text-sm font-semibold ${darkMode ? 'text-sky-300' : 'text-sky-700'}`}>
                {currentMeta.chapter}
              </p>
            )}
            <p className={`font-bn text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              ৩০ দিনের ৩,৮৪৭টি শব্দ • মোট মুখস্থ: <strong>{totalExtraMastered}/3847</strong> • আজকের মুখস্থ:{' '}
              <strong className="text-emerald-500">
                {currentMastered}/{currentTotal} ({dayPct}%)
              </strong>
            </p>
          </div>

          {/* Day Switcher Controls */}
          <div className="flex w-full sm:w-auto flex-wrap items-center gap-2">
            <div
              className={`flex flex-1 sm:flex-initial min-w-0 items-center rounded-xl border ${
                darkMode ? 'border-slate-700 bg-slate-800/90' : 'border-slate-200 bg-white'
              }`}
            >
              <button
                onClick={() => extraDay > 1 && onSelectDay(extraDay - 1)}
                disabled={extraDay <= 1}
                title="Previous Day"
                className="shrink-0 p-2 disabled:opacity-30 hover:text-sky-500 cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <select
                value={extraDay}
                onChange={(e) => onSelectDay(Number(e.target.value))}
                aria-label="Select Extra Vocabulary Day"
                className={`w-full min-w-0 sm:max-w-[260px] truncate bg-transparent py-1.5 pr-1 text-xs sm:text-sm font-bold outline-none cursor-pointer ${
                  darkMode ? 'text-white' : 'text-slate-800'
                }`}
              >
                {(daysMeta.length > 0
                  ? daysMeta
                  : Array.from({ length: 30 }, (_, i) => ({
                      day: i + 1,
                      chapter: `Day ${i + 1}`,
                      count: 128,
                    }))
                ).map((dm) => (
                  <option
                    key={dm.day}
                    value={dm.day}
                    className={darkMode ? 'bg-slate-900 text-white' : 'bg-white text-slate-900'}
                  >
                    Day {String(dm.day).padStart(2, '0')} — {dm.chapter.replace(/^Category\s+\d+:\s*/, '')} ({dm.count})
                  </option>
                ))}
              </select>
              <button
                onClick={() => extraDay < 30 && onSelectDay(extraDay + 1)}
                disabled={extraDay >= 30}
                title="Next Day"
                className="shrink-0 p-2 disabled:opacity-30 hover:text-sky-500 cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <button
              onClick={() => setGridExpanded((p) => !p)}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition cursor-pointer ${
                darkMode
                  ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Calendar className="h-4 w-4 text-sky-500" />
              <span>৩০ দিনের প্ল্যান</span>
              {gridExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Day Progress Bar */}
        <div
          className={`mt-3 h-2 w-full overflow-hidden rounded-full ${
            darkMode ? 'bg-slate-800' : 'bg-slate-200'
          }`}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-500 via-indigo-500 to-emerald-500 transition-all duration-500"
            style={{ width: `${dayPct}%` }}
          />
        </div>

        {/* Expandable 30-Day Grid */}
        {gridExpanded && (
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-10 gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            {daysMeta.map((dm) => {
              const active = dm.day === extraDay;
              const mCount = dayMasteredCounts[dm.day] || 0;
              const done = dm.count > 0 && mCount >= dm.count;
              return (
                <button
                  key={dm.day}
                  onClick={() => {
                    onSelectDay(dm.day);
                    setGridExpanded(false);
                  }}
                  title={`${dm.chapter} (${dm.count} words)`}
                  className={`flex flex-col items-start rounded-xl border p-2 text-left transition cursor-pointer ${
                    active
                      ? 'border-sky-500 bg-sky-600 text-white shadow-md'
                      : done
                      ? darkMode
                        ? 'border-emerald-700/60 bg-emerald-950/40 text-emerald-200'
                        : 'border-emerald-300 bg-emerald-50 text-emerald-900'
                      : darkMode
                      ? 'border-slate-800 bg-slate-800/60 text-slate-300 hover:border-slate-600'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-sky-300'
                  }`}
                >
                  <div className="flex w-full items-center justify-between text-xs font-extrabold">
                    <span>Day {String(dm.day).padStart(2, '0')}</span>
                    {done && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />}
                  </div>
                  <span
                    className={`mt-0.5 line-clamp-1 text-[10px] ${
                      active ? 'text-sky-100' : darkMode ? 'text-slate-400' : 'text-slate-500'
                    }`}
                  >
                    {dm.chapter.replace(/^Category\s+\d+:\s*/, '')}
                  </span>
                  <span
                    className={`mt-1 text-[10px] font-semibold ${
                      active ? 'text-sky-100' : 'text-slate-400'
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

      {/* Sub-Mode Bar: Cards / Flashcards / Speaking Lab */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3 ${
          darkMode ? 'border-slate-800 bg-slate-900/70' : 'border-slate-200 bg-white shadow-xs'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'cards', label: `ভিজ্যুয়াল কার্ড ও বাক্য (${filteredWords.length})`, icon: BookOpen },
              { id: 'flashcards', label: `ফ্ল্যাশকার্ড প্র্যাকটিস (${dayData?.count || 0})`, icon: Layers },
              { id: 'speaking', label: `স্পিকিং ও বাক্য ল্যাব`, icon: Mic },
            ] as const
          ).map((m) => {
            const Icon = m.icon;
            const active = subMode === m.id;
            return (
              <button
                key={m.id}
                onClick={() => setSubMode(m.id)}
                className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold transition cursor-pointer ${
                  active
                    ? 'bg-sky-600 text-white shadow-sm'
                    : darkMode
                    ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>

        {subMode === 'cards' && dayData && (
          <div className="flex w-full sm:w-auto flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1">
              <Filter className="h-3.5 w-3.5 text-sky-500 mr-1" />
              {(
                [
                  { id: 'ALL', label: `সব (${dayData.words.length})` },
                  { id: 'noun', label: 'Nouns' },
                  { id: 'verb', label: 'Verbs' },
                  { id: 'adj_phrase', label: 'Adj/Phrase' },
                  { id: 'UNMASTERED', label: 'বাকি' },
                  { id: 'REVIEW', label: 'রিভিশন' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  onClick={() => setPosFilter(f.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                    posFilter === f.id
                      ? 'bg-indigo-600 text-white'
                      : darkMode
                      ? 'bg-slate-800 text-slate-300'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div
              className={`flex flex-1 sm:flex-initial items-center gap-2 rounded-xl border px-3 py-1.5 text-xs ${
                darkMode ? 'border-slate-700 bg-slate-800' : 'border-slate-200 bg-slate-50'
              }`}
            >
              <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="আজকের শব্দে খুঁজুন..."
                className="w-full sm:w-40 bg-transparent outline-none"
              />
            </div>

            <button
              onClick={onMarkAllDayMastered}
              title="Mark all words in this day as mastered"
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                darkMode
                  ? 'border-emerald-700/60 bg-emerald-950/40 text-emerald-400 hover:bg-emerald-900/40'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
              }`}
            >
              <CheckCheck className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">সব মুখস্থ</span>
            </button>
          </div>
        )}
      </div>

      {/* Loading / Main Content */}
      {loading || !dayData ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className={`h-48 animate-pulse rounded-2xl border ${
                darkMode ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-white'
              }`}
            />
          ))}
        </div>
      ) : (
        <>
          {subMode === 'cards' && (
            <div className="space-y-4">
              {filteredWords.length === 0 ? (
                <div
                  className={`rounded-2xl border p-10 text-center ${
                    darkMode ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-white'
                  }`}
                >
                  <Sparkles className="mx-auto h-8 w-8 text-sky-400" />
                  <p className="mt-2 font-bn text-sm text-slate-400">
                    এই ফিল্টারে কোনো শব্দ পাওয়া যায়নি। অন্য ফিল্টার বেছে নিন!
                  </p>
                </div>
              ) : (
                <>
                  {filteredWords.slice(0, visibleCount).map((w) => (
                    <WordCard
                      key={w.id}
                      word={w}
                      darkMode={darkMode}
                      isMastered={Boolean(progress.mastered[w.id])}
                      isReview={Boolean(progress.review[w.id])}
                      note={progress.notes[w.id] || ''}
                      highlighted={highlightedWordId === w.id}
                      geminiKey={geminiKey}
                      onToggleMastered={onToggleMastered}
                      onToggleReview={onToggleReview}
                      onSaveNote={onSaveNote}
                      onOpenSettings={onOpenSettings}
                    />
                  ))}
                  {visibleCount < filteredWords.length && (
                    <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                      <button
                        onClick={() => setVisibleCount((c) => c + 30)}
                        className="rounded-xl bg-sky-600 px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-sky-500 cursor-pointer"
                      >
                        আরও ৩০টি দেখুন ({filteredWords.length - visibleCount}টি বাকি)
                      </button>
                      <button
                        onClick={() => setVisibleCount(filteredWords.length)}
                        className={`rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-bold cursor-pointer ${
                          darkMode
                            ? 'border-slate-700 bg-slate-800 text-slate-200'
                            : 'border-slate-200 bg-white text-slate-700'
                        }`}
                      >
                        সবগুলো দেখুন ({filteredWords.length})
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {subMode === 'flashcards' && (
            <FlashcardArena
              words={dayData.words}
              darkMode={darkMode}
              masteredMap={progress.mastered}
              reviewMap={progress.review}
              onMarkMastered={onMarkMastered}
              onMarkReview={onMarkReview}
            />
          )}

          {subMode === 'speaking' && (
            <SpeakingLab
              words={dayData.words}
              darkMode={darkMode}
              geminiKey={geminiKey}
              onOpenSettings={onOpenSettings}
            />
          )}
        </>
      )}
    </div>
  );
};
