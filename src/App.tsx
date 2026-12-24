import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Filter, Layers, CheckCheck, Search, Sparkles } from 'lucide-react';
import {
  Level,
  StudyMode,
  IndexMeta,
  DayData,
  ObstGemueseData,
  ExtraIndexMeta,
  ExtraDayData,
  UserProgress,
} from './types/vocab';
import {
  loadProgress,
  saveProgress,
  loadTheme,
  saveTheme,
  loadGeminiKey,
  saveGeminiKey,
} from './utils/progress';
import { Navbar } from './components/Navbar';
import { DayStrip } from './components/DayStrip';
import { WordCard } from './components/WordCard';
import { FlashcardArena } from './components/FlashcardArena';
import { SpeakingLab } from './components/SpeakingLab';
import { ProgressDashboard } from './components/ProgressDashboard';
import { SettingsModal } from './components/SettingsModal';
import { ObstGemueseView } from './components/ObstGemueseView';
import { ExtraVocabView } from './components/ExtraVocabView';

type PosFilter = 'ALL' | 'noun' | 'verb' | 'adj_phrase' | 'UNMASTERED' | 'REVIEW';

export function App() {
  const [level, setLevel] = useState<Level>('A1');
  const [day, setDay] = useState<number>(1);
  const [mode, setMode] = useState<StudyMode>('study');
  const [darkMode, setDarkMode] = useState<boolean>(() => loadTheme() === 'dark');
  const [geminiKey, setGeminiKey] = useState<string>(() => loadGeminiKey());
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [indexMeta, setIndexMeta] = useState<IndexMeta | null>(null);
  const [dayData, setDayData] = useState<DayData | null>(null);
  const [loadingDay, setLoadingDay] = useState<boolean>(true);
  const [obstGemueseData, setObstGemueseData] = useState<ObstGemueseData | null>(null);
  const [loadingOg, setLoadingOg] = useState<boolean>(false);
  const [extraIndex, setExtraIndex] = useState<ExtraIndexMeta | null>(null);
  const [extraDay, setExtraDay] = useState<number>(1);
  const [extraDayData, setExtraDayData] = useState<ExtraDayData | null>(null);
  const [loadingExtra, setLoadingExtra] = useState<boolean>(false);
  const [posFilter, setPosFilter] = useState<PosFilter>('ALL');
  const [dayQuery, setDayQuery] = useState('');
  const [highlightedWordId, setHighlightedWordId] = useState<string | null>(null);

  const [progress, setProgress] = useState<UserProgress>(() => loadProgress());
  const cacheRef = useRef<Record<string, DayData>>({});
  const extraCacheRef = useRef<Record<number, ExtraDayData>>({});

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    saveTheme(darkMode ? 'dark' : 'light');
  }, [darkMode]);

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  useEffect(() => {
    fetch('/data/index.json')
      .then((r) => r.json())
      .then((meta: IndexMeta) => setIndexMeta(meta))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const key = `${level.toLowerCase()}_d${String(day).padStart(2, '0')}`;
    if (cacheRef.current[key]) {
      setDayData(cacheRef.current[key]);
      setLoadingDay(false);
      return;
    }
    setLoadingDay(true);
    fetch(`/data/${level.toLowerCase()}/day_${String(day).padStart(2, '0')}.json`)
      .then((r) => r.json())
      .then((data: DayData) => {
        cacheRef.current[key] = data;
        setDayData(data);
        setLoadingDay(false);
      })
      .catch(() => setLoadingDay(false));
  }, [level, day]);

  useEffect(() => {
    if (mode === 'obst_gemuese' && !obstGemueseData && !loadingOg) {
      setLoadingOg(true);
      fetch('/data/obst_gemuese.json')
        .then((r) => r.json())
        .then((data: ObstGemueseData) => {
          setObstGemueseData(data);
          setLoadingOg(false);
        })
        .catch(() => setLoadingOg(false));
    }
  }, [mode, obstGemueseData, loadingOg]);

  useEffect(() => {
    if ((mode === 'extra_vocab' || mode === 'progress') && !extraIndex) {
      fetch('/data/extra/index.json')
        .then((r) => r.json())
        .then((meta: ExtraIndexMeta) => setExtraIndex(meta))
        .catch(() => {});
    }
  }, [mode, extraIndex]);

  useEffect(() => {
    if (mode !== 'extra_vocab') return;
    if (extraCacheRef.current[extraDay]) {
      setExtraDayData(extraCacheRef.current[extraDay]);
      setLoadingExtra(false);
      return;
    }
    setLoadingExtra(true);
    fetch(`/data/extra/day_${String(extraDay).padStart(2, '0')}.json`)
      .then((r) => r.json())
      .then((data: ExtraDayData) => {
        extraCacheRef.current[extraDay] = data;
        setExtraDayData(data);
        setLoadingExtra(false);
      })
      .catch(() => setLoadingExtra(false));
  }, [mode, extraDay]);

  // Scroll to highlighted word after day loads
  useEffect(() => {
    if (!highlightedWordId || loadingDay || mode !== 'study') return;
    const t = setTimeout(() => {
      const el = document.getElementById(`word-${highlightedWordId}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
    return () => clearTimeout(t);
  }, [highlightedWordId, loadingDay, mode, dayData]);

  const daysMeta = indexMeta?.levels[level] || [];

  const totalMastered = useMemo(
    () => Object.values(progress.mastered).filter(Boolean).length,
    [progress.mastered]
  );

  const dayMasteredCounts = useMemo(() => {
    const counts: Record<number, number> = {};
    const prefix = `${level.toLowerCase()}_d`;
    for (const [id, ok] of Object.entries(progress.mastered)) {
      if (!ok || !id.startsWith(prefix)) continue;
      const m = id.match(/_d(\d{2})_/);
      if (m) {
        const dNum = parseInt(m[1], 10);
        counts[dNum] = (counts[dNum] || 0) + 1;
      }
    }
    return counts;
  }, [progress.mastered, level]);

  const filteredWords = useMemo(() => {
    if (!dayData) return [];
    const q = dayQuery.trim().toLowerCase();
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
  }, [dayData, posFilter, dayQuery, progress.mastered, progress.review]);

  const handleToggleMastered = (id: string) => {
    setProgress((prev) => {
      const nextVal = !prev.mastered[id];
      const nextReview = { ...prev.review };
      if (nextVal) delete nextReview[id];
      return {
        ...prev,
        mastered: { ...prev.mastered, [id]: nextVal },
        review: nextReview,
      };
    });
  };

  const handleToggleReview = (id: string) => {
    setProgress((prev) => ({
      ...prev,
      review: { ...prev.review, [id]: !prev.review[id] },
    }));
  };

  const handleMarkMastered = (id: string, val: boolean) => {
    setProgress((prev) => ({
      ...prev,
      mastered: { ...prev.mastered, [id]: val },
    }));
  };

  const handleMarkReview = (id: string, val: boolean) => {
    setProgress((prev) => ({
      ...prev,
      review: { ...prev.review, [id]: val },
    }));
  };

  const handleSaveNote = (id: string, note: string) => {
    setProgress((prev) => ({
      ...prev,
      notes: { ...prev.notes, [id]: note },
    }));
  };

  const handleMarkAllDayMastered = () => {
    if (!dayData) return;
    setProgress((prev) => {
      const nextM = { ...prev.mastered };
      const nextR = { ...prev.review };
      for (const w of dayData.words) {
        nextM[w.id] = true;
        delete nextR[w.id];
      }
      return { ...prev, mastered: nextM, review: nextR };
    });
  };

  const handleMarkAllExtraDayMastered = () => {
    if (!extraDayData) return;
    setProgress((prev) => {
      const nextM = { ...prev.mastered };
      const nextR = { ...prev.review };
      for (const w of extraDayData.words) {
        nextM[w.id] = true;
        delete nextR[w.id];
      }
      return { ...prev, mastered: nextM, review: nextR };
    });
  };

  return (
    <div
      className={`min-h-screen transition-colors ${
        darkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
      }`}
    >
      <Navbar
        level={level}
        day={day}
        mode={mode}
        daysMeta={daysMeta}
        darkMode={darkMode}
        streakDays={progress.streakDays}
        totalMastered={totalMastered}
        totalWords={(indexMeta?.totalWords || 5465) + 300 + (extraIndex?.totalWords || 3847)}
        hasGeminiKey={Boolean(geminiKey)}
        onSelectLevel={(lvl) => {
          setLevel(lvl);
          if (mode === 'obst_gemuese' || mode === 'extra_vocab') setMode('study');
          setPosFilter('ALL');
          setHighlightedWordId(null);
        }}
        onSelectDay={(d) => {
          setDay(d);
          if (mode === 'obst_gemuese' || mode === 'extra_vocab') setMode('study');
          setPosFilter('ALL');
          setHighlightedWordId(null);
        }}
        onSelectMode={setMode}
        onToggleDark={() => setDarkMode((p) => !p)}
        onOpenSettings={() => setSettingsOpen(true)}
        onJumpToWord={(lvl, d, wid) => {
          if (lvl === 'OG') {
            setMode('obst_gemuese');
            setHighlightedWordId(wid);
            return;
          }
          if (lvl === 'EX') {
            setExtraDay(d);
            setMode('extra_vocab');
            setHighlightedWordId(wid);
            return;
          }
          setLevel(lvl);
          setDay(d);
          setMode('study');
          setPosFilter('ALL');
          setDayQuery('');
          setHighlightedWordId(wid);
        }}
      />

      <main className="mx-auto max-w-7xl px-3 py-5 sm:px-6 space-y-5">
        {mode !== 'progress' && mode !== 'obst_gemuese' && mode !== 'extra_vocab' && (
          <DayStrip
            level={level}
            currentDay={day}
            daysMeta={daysMeta}
            darkMode={darkMode}
            dayMasteredCounts={dayMasteredCounts}
            onSelectDay={(d) => {
              setDay(d);
              setHighlightedWordId(null);
            }}
          />
        )}

        {loadingDay && mode !== 'progress' && mode !== 'obst_gemuese' && mode !== 'extra_vocab' ? (
          <div className="space-y-4">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className={`h-56 animate-pulse rounded-2xl border ${
                  darkMode ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-white'
                }`}
              />
            ))}
          </div>
        ) : (
          <>
            {mode === 'study' && dayData && (
              <>
                {/* Study Toolbar */}
                <div
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5 ${
                    darkMode ? 'border-slate-800 bg-slate-900/70' : 'border-slate-200 bg-white shadow-xs'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Filter className="h-4 w-4 text-indigo-500 mr-1" />
                    {(
                      [
                        { id: 'ALL', label: `সব (${dayData.words.length})` },
                        { id: 'noun', label: 'Nouns (der/die/das)' },
                        { id: 'verb', label: 'Verbs' },
                        { id: 'adj_phrase', label: 'Adj / Phrase' },
                        { id: 'UNMASTERED', label: 'বাকি আছে' },
                        { id: 'REVIEW', label: 'রিভিশন' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        onClick={() => setPosFilter(f.id)}
                        className={`rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                          posFilter === f.id
                            ? 'bg-indigo-600 text-white'
                            : darkMode
                            ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex w-full sm:w-auto flex-wrap items-center gap-2">
                    <div
                      className={`flex flex-1 sm:flex-initial items-center gap-2 rounded-xl border px-3 py-2 text-xs ${
                        darkMode ? 'border-slate-700 bg-slate-800' : 'border-slate-200 bg-slate-50'
                      }`}
                    >
                      <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <input
                        value={dayQuery}
                        onChange={(e) => setDayQuery(e.target.value)}
                        placeholder="আজকের শব্দে খুঁজুন..."
                        className="w-full sm:w-44 bg-transparent outline-none"
                      />
                    </div>

                    <button
                      onClick={() => setMode('flashcards')}
                      className="flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-amber-400 cursor-pointer"
                    >
                      <Layers className="h-3.5 w-3.5" />
                      <span>ফ্ল্যাশকার্ড টেস্ট দিন</span>
                    </button>

                    <button
                      onClick={handleMarkAllDayMastered}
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
                </div>

                {/* Word Cards List */}
                {filteredWords.length === 0 ? (
                  <div
                    className={`rounded-2xl border p-10 text-center ${
                      darkMode ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-white'
                    }`}
                  >
                    <Sparkles className="mx-auto h-8 w-8 text-indigo-400" />
                    <p className="mt-2 font-bn text-sm text-slate-400">
                      এই ফিল্টারে কোনো শব্দ পাওয়া যায়নি। অন্য ফিল্টার বেছে নিন!
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {filteredWords.map((w) => (
                      <WordCard
                        key={w.id}
                        word={w}
                        darkMode={darkMode}
                        isMastered={Boolean(progress.mastered[w.id])}
                        isReview={Boolean(progress.review[w.id])}
                        note={progress.notes[w.id] || ''}
                        highlighted={highlightedWordId === w.id}
                        geminiKey={geminiKey}
                        onToggleMastered={handleToggleMastered}
                        onToggleReview={handleToggleReview}
                        onSaveNote={handleSaveNote}
                        onOpenSettings={() => setSettingsOpen(true)}
                      />
                    ))}
                  </div>
                )}
              </>
            )}

            {mode === 'obst_gemuese' && (
              <ObstGemueseView
                data={obstGemueseData}
                loading={loadingOg}
                darkMode={darkMode}
                progress={progress}
                highlightedWordId={highlightedWordId}
                geminiKey={geminiKey}
                onToggleMastered={handleToggleMastered}
                onToggleReview={handleToggleReview}
                onMarkMastered={handleMarkMastered}
                onMarkReview={handleMarkReview}
                onSaveNote={handleSaveNote}
                onOpenSettings={() => setSettingsOpen(true)}
              />
            )}

            {mode === 'extra_vocab' && (
              <ExtraVocabView
                extraIndex={extraIndex}
                extraDay={extraDay}
                dayData={extraDayData}
                loading={loadingExtra}
                darkMode={darkMode}
                progress={progress}
                highlightedWordId={highlightedWordId}
                geminiKey={geminiKey}
                onSelectDay={(d) => {
                  setExtraDay(d);
                  setHighlightedWordId(null);
                }}
                onToggleMastered={handleToggleMastered}
                onToggleReview={handleToggleReview}
                onMarkMastered={handleMarkMastered}
                onMarkReview={handleMarkReview}
                onMarkAllDayMastered={handleMarkAllExtraDayMastered}
                onSaveNote={handleSaveNote}
                onOpenSettings={() => setSettingsOpen(true)}
              />
            )}

            {mode === 'flashcards' && dayData && (
              <FlashcardArena
                words={dayData.words}
                darkMode={darkMode}
                masteredMap={progress.mastered}
                reviewMap={progress.review}
                onMarkMastered={handleMarkMastered}
                onMarkReview={handleMarkReview}
              />
            )}

            {mode === 'speaking' && dayData && (
              <SpeakingLab
                words={dayData.words}
                darkMode={darkMode}
                geminiKey={geminiKey}
                onOpenSettings={() => setSettingsOpen(true)}
              />
            )}

            {mode === 'progress' && (
              <ProgressDashboard
                indexMeta={indexMeta}
                extraIndex={extraIndex}
                progress={progress}
                darkMode={darkMode}
                onJumpToDay={(lvl, d) => {
                  setLevel(lvl);
                  setDay(d);
                  setMode('study');
                }}
                onJumpToObstGemuese={() => setMode('obst_gemuese')}
                onJumpToExtraDay={(d) => {
                  setExtraDay(d);
                  setMode('extra_vocab');
                }}
                onResetProgress={() =>
                  setProgress({
                    mastered: {},
                    review: {},
                    notes: {},
                    streakDays: 1,
                    lastStudyDate: new Date().toISOString().slice(0, 10),
                  })
                }
              />
            )}
          </>
        )}
      </main>

      <SettingsModal
        open={settingsOpen}
        darkMode={darkMode}
        geminiKey={geminiKey}
        onSaveKey={(k) => {
          setGeminiKey(k);
          saveGeminiKey(k);
        }}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}

export default App;
