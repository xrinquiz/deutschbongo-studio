import React, { useState, useMemo, useEffect } from 'react';
import {
  Apple,
  Carrot,
  BookOpen,
  Layers,
  Mic,
  Search,
  CheckCircle2,
  Volume2,
  Filter,
} from 'lucide-react';
import { ObstGemueseData, UserProgress } from '../types/vocab';
import { WordCard } from './WordCard';
import { FlashcardArena } from './FlashcardArena';
import { SpeakingLab } from './SpeakingLab';
import { getGermanVoiceInfo } from '../utils/speech';

interface ObstGemueseViewProps {
  data: ObstGemueseData | null;
  loading: boolean;
  darkMode: boolean;
  progress: UserProgress;
  highlightedWordId: string | null;
  initialSection?: 'ALL' | 'Obst' | 'Gemüse';
  geminiKey: string;
  onToggleMastered: (id: string) => void;
  onToggleReview: (id: string) => void;
  onMarkMastered: (id: string, val: boolean) => void;
  onMarkReview: (id: string, val: boolean) => void;
  onSaveNote: (id: string, note: string) => void;
  onOpenSettings: () => void;
}

type SectionFilter = 'ALL' | 'Obst' | 'Gemüse';
type SubMode = 'cards' | 'flashcards' | 'speaking';
type StatusFilter = 'ALL' | 'UNMASTERED' | 'REVIEW' | 'MASTERED';

export const ObstGemueseView: React.FC<ObstGemueseViewProps> = ({
  data,
  loading,
  darkMode,
  progress,
  highlightedWordId,
  initialSection = 'ALL',
  geminiKey,
  onToggleMastered,
  onToggleReview,
  onMarkMastered,
  onMarkReview,
  onSaveNote,
  onOpenSettings,
}) => {
  const [section, setSection] = useState<SectionFilter>(initialSection);
  const [category, setCategory] = useState<string>('ALL');
  const [subMode, setSubMode] = useState<SubMode>('cards');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [query, setQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(30);

  useEffect(() => {
    if (highlightedWordId && data) {
      setSubMode('cards');
      setSection('ALL');
      setCategory('ALL');
      setStatusFilter('ALL');
      setQuery('');
    }
  }, [highlightedWordId, data]);

  useEffect(() => {
    setVisibleCount(30);
  }, [section, category, statusFilter, query]);

  const categoriesForSection = useMemo(() => {
    if (!data) return [];
    if (section === 'Obst') return data.categories.Obst;
    if (section === 'Gemüse') return data.categories.Gemüse;
    return [...data.categories.Obst, ...data.categories.Gemüse];
  }, [data, section]);

  const sectionWords = useMemo(() => {
    if (!data) return [];
    return data.words.filter((w) => {
      if (section !== 'ALL' && w.section !== section) return false;
      if (category !== 'ALL' && w.category !== category) return false;
      return true;
    });
  }, [data, section, category]);

  const filteredWords = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sectionWords.filter((w) => {
      if (statusFilter === 'UNMASTERED' && progress.mastered[w.id]) return false;
      if (statusFilter === 'MASTERED' && !progress.mastered[w.id]) return false;
      if (statusFilter === 'REVIEW' && !progress.review[w.id]) return false;
      if (q) {
        const hit =
          w.word.toLowerCase().includes(q) ||
          w.en.toLowerCase().includes(q) ||
          w.bn.toLowerCase().includes(q) ||
          (w.category || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [sectionWords, statusFilter, query, progress.mastered, progress.review]);

  useEffect(() => {
    if (!highlightedWordId || loading || subMode !== 'cards' || !data) return;
    const idx = filteredWords.findIndex((w) => w.id === highlightedWordId);
    if (idx >= visibleCount) {
      setVisibleCount(idx + 10);
    }
    const t = setTimeout(() => {
      const el = document.getElementById(`word-${highlightedWordId}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
    return () => clearTimeout(t);
  }, [highlightedWordId, loading, subMode, data, filteredWords, visibleCount]);

  const stats = useMemo(() => {
    if (!data) return { total: 300, mastered: 0, obstMastered: 0, gemMastered: 0 };
    let mastered = 0;
    let obstMastered = 0;
    let gemMastered = 0;
    for (const w of data.words) {
      if (progress.mastered[w.id]) {
        mastered++;
        if (w.section === 'Obst') obstMastered++;
        else gemMastered++;
      }
    }
    return { total: data.count, mastered, obstMastered, gemMastered };
  }, [data, progress.mastered]);

  const voiceInfo = getGermanVoiceInfo();
  const pct = stats.total > 0 ? Math.round((stats.mastered / stats.total) * 100) : 0;

  if (loading || !data) {
    return (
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
    );
  }

  return (
    <div className="space-y-5">
      {/* Hero Banner Card */}
      <div
        className={`rounded-2xl border p-4 sm:p-5 transition-colors ${
          darkMode
            ? 'border-emerald-800/50 bg-gradient-to-br from-emerald-950/60 via-slate-900 to-slate-900'
            : 'border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-amber-50/50 shadow-xs'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-emerald-600 px-3 py-0.5 text-[11px] font-extrabold text-white">
                🍎 ফলের নাম ও শাকসবজির নাম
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
              Obst & Gemüse — ৩০০টি ফল ও শাকসবজি (A1–B2)
            </h2>
            <p className={`font-bn text-xs sm:text-sm ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
              প্রতিটি ফল ও সবজির সাথে রঙিন আর্টিকেল (der/die/das), ভিজ্যুয়াল কার্ড, জার্মান অডিও উচ্চারণ, A1/A2/B2 বাক্য এবং সোলো ফ্ল্যাশকার্ড প্র্যাকটিস।
            </p>
          </div>

          <div className="flex items-center gap-3 text-xs font-bold">
            <div className="flex items-center gap-1.5 rounded-xl bg-emerald-500/15 px-3 py-2 text-emerald-600 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              <span>
                মুখস্থ: {stats.mastered}/{stats.total} ({pct}%)
              </span>
            </div>
          </div>
        </div>

        <div
          className={`mt-3 h-2 w-full overflow-hidden rounded-full ${
            darkMode ? 'bg-slate-800' : 'bg-slate-200'
          }`}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-rose-500 via-amber-500 to-emerald-500 transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>

        {/* Section Tabs: All / Fruits (Obst) / Vegetables (Gemüse) */}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button
            onClick={() => {
              setSection('ALL');
              setCategory('ALL');
            }}
            className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm font-extrabold transition cursor-pointer ${
              section === 'ALL'
                ? 'border-indigo-500 bg-indigo-600 text-white shadow-sm'
                : darkMode
                ? 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700'
                : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300'
            }`}
          >
            <span>সব ফল ও সবজি (All)</span>
            <span className="rounded-lg bg-black/15 px-2 py-0.5 text-[11px]">{data.count}</span>
          </button>

          <button
            onClick={() => {
              setSection('Obst');
              setCategory('ALL');
            }}
            className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm font-extrabold transition cursor-pointer ${
              section === 'Obst'
                ? 'border-rose-500 bg-rose-600 text-white shadow-sm'
                : darkMode
                ? 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-rose-500/40'
                : 'border-slate-200 bg-white text-slate-700 hover:border-rose-300'
            }`}
          >
            <span className="flex items-center gap-2">
              <Apple className="h-4 w-4" />
              <span>ফলের নাম (Obst)</span>
            </span>
            <span className="rounded-lg bg-black/15 px-2 py-0.5 text-[11px]">
              {stats.obstMastered}/{data.obstCount}
            </span>
          </button>

          <button
            onClick={() => {
              setSection('Gemüse');
              setCategory('ALL');
            }}
            className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm font-extrabold transition cursor-pointer ${
              section === 'Gemüse'
                ? 'border-emerald-500 bg-emerald-600 text-white shadow-sm'
                : darkMode
                ? 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-emerald-500/40'
                : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300'
            }`}
          >
            <span className="flex items-center gap-2">
              <Carrot className="h-4 w-4" />
              <span>শাকসবজির নাম (Gemüse)</span>
            </span>
            <span className="rounded-lg bg-black/15 px-2 py-0.5 text-[11px]">
              {stats.gemMastered}/{data.gemueseCount}
            </span>
          </button>
        </div>

        {/* Category Filter Pills */}
        <div className="no-scrollbar mt-3 flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            onClick={() => setCategory('ALL')}
            className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
              category === 'ALL'
                ? 'bg-slate-800 text-white dark:bg-white dark:text-slate-900'
                : darkMode
                ? 'bg-slate-800/80 text-slate-400 hover:text-white'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            সব ক্যাটাগরি ({section === 'ALL' ? data.count : section === 'Obst' ? data.obstCount : data.gemueseCount})
          </button>
          {categoriesForSection.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white'
                    : darkMode
                    ? 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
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
              { id: 'flashcards', label: `ফ্ল্যাশকার্ড প্র্যাকটিস (${sectionWords.length})`, icon: Layers },
              { id: 'speaking', label: `বাক্য ও স্পিকিং ল্যাব`, icon: Mic },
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
                    ? 'bg-indigo-600 text-white shadow-sm'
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

        {subMode === 'cards' && (
          <div className="flex w-full sm:w-auto flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1">
              <Filter className="h-3.5 w-3.5 text-indigo-500 mr-1" />
              {(
                [
                  { id: 'ALL', label: 'সব' },
                  { id: 'UNMASTERED', label: 'বাকি' },
                  { id: 'REVIEW', label: 'রিভিশন' },
                  { id: 'MASTERED', label: 'মুখস্থ' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  onClick={() => setStatusFilter(f.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                    statusFilter === f.id
                      ? 'bg-amber-500 text-white'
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
                placeholder="ফল বা সবজি খুঁজুন..."
                className="w-full sm:w-44 bg-transparent outline-none"
              />
            </div>
          </div>
        )}
      </div>

      {/* Content Area */}
      {subMode === 'cards' && (
        <div className="space-y-4">
          {filteredWords.length === 0 ? (
            <div
              className={`rounded-2xl border p-10 text-center ${
                darkMode ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-white'
              }`}
            >
              <p className="font-bn text-sm text-slate-400">
                এই ফিল্টারে কোনো ফল বা শাকসবজি পাওয়া যায়নি।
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
                    className="rounded-xl bg-indigo-600 px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-indigo-500 cursor-pointer"
                  >
                    আরও ৩০টি দেখুন ({filteredWords.length - visibleCount}টি বাকি)
                  </button>
                  <button
                    onClick={() => setVisibleCount(filteredWords.length)}
                    className={`rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-bold cursor-pointer ${
                      darkMode ? 'border-slate-700 bg-slate-800 text-slate-200' : 'border-slate-200 bg-white text-slate-700'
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
          words={sectionWords}
          darkMode={darkMode}
          masteredMap={progress.mastered}
          reviewMap={progress.review}
          onMarkMastered={onMarkMastered}
          onMarkReview={onMarkReview}
        />
      )}

      {subMode === 'speaking' && (
        <SpeakingLab
          words={sectionWords}
          darkMode={darkMode}
          geminiKey={geminiKey}
          onOpenSettings={onOpenSettings}
        />
      )}
    </div>
  );
};
