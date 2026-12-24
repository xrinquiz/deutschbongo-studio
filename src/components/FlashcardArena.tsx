import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Volume2,
  RotateCw,
  CheckCircle2,
  AlertCircle,
  Shuffle,
  Eye,
  EyeOff,
  Trophy,
  ArrowLeftRight,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Repeat,
} from 'lucide-react';
import { VocabWord } from '../types/vocab';
import { speakGerman, stopSpeaking } from '../utils/speech';
import { VocabVisual } from './VocabVisual';

interface FlashcardArenaProps {
  words: VocabWord[];
  darkMode: boolean;
  masteredMap: Record<string, boolean>;
  reviewMap: Record<string, boolean>;
  onMarkMastered: (id: string, mastered: boolean) => void;
  onMarkReview: (id: string, review: boolean) => void;
}

type Direction = 'DE_TO_BN' | 'BN_TO_DE';
type DeckFilter = 'ALL' | 'MASTERED' | 'REVIEW' | 'UNMASTERED';

export const FlashcardArena: React.FC<FlashcardArenaProps> = ({
  words,
  darkMode,
  masteredMap,
  reviewMap,
  onMarkMastered,
  onMarkReview,
}) => {
  const [direction, setDirection] = useState<Direction>('DE_TO_BN');
  const [deckFilter, setDeckFilter] = useState<DeckFilter>('ALL');
  const [showVisualOnFront, setShowVisualOnFront] = useState(true);
  const [autoAudio, setAutoAudio] = useState(true);
  const [repeatLoop, setRepeatLoop] = useState(false);
  const [shuffled, setShuffled] = useState(false);

  const loopTimerRef = useRef<number | null>(null);
  const loopTokenRef = useRef(0);

  const [queue, setQueue] = useState<VocabWord[]>([]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [sessionDone, setSessionDone] = useState(false);

  // Live counts for the current day's words
  const counts = useMemo(() => {
    let mastered = 0;
    let review = 0;
    let unmastered = 0;
    for (const w of words) {
      if (masteredMap[w.id]) mastered++;
      else unmastered++;
      if (reviewMap[w.id]) review++;
    }
    return { all: words.length, mastered, review, unmastered };
  }, [words, masteredMap, reviewMap]);

  const buildDeck = useCallback(
    (filter: DeckFilter, doShuffle: boolean) => {
      let list = [...words];
      if (filter === 'MASTERED') {
        list = list.filter((w) => masteredMap[w.id]);
      } else if (filter === 'REVIEW') {
        list = list.filter((w) => reviewMap[w.id]);
      } else if (filter === 'UNMASTERED') {
        list = list.filter((w) => !masteredMap[w.id]);
      }
      if (doShuffle) {
        for (let i = list.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [list[i], list[j]] = [list[j], list[i]];
        }
      }
      return list;
    },
    [words, masteredMap, reviewMap]
  );

  const resetSession = useCallback((customList: VocabWord[]) => {
    setQueue(customList);
    setIndex(0);
    setFlipped(false);
    setSessionDone(customList.length === 0);
  }, []);

  // Rebuild deck when day, filter, or shuffle toggles (not on individual card status click so user keeps place)
  useEffect(() => {
    resetSession(buildDeck(deckFilter, shuffled));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [words, deckFilter, shuffled]);

  const currentCard = queue[index] || null;

  useEffect(() => {
    // Invalidate any previous loop or speech when card/mode/toggles change
    loopTokenRef.current += 1;
    const token = loopTokenRef.current;
    if (loopTimerRef.current !== null) {
      window.clearTimeout(loopTimerRef.current);
      loopTimerRef.current = null;
    }
    stopSpeaking();

    if (!currentCard || sessionDone) return;

    if (repeatLoop) {
      const playLoop = () => {
        if (loopTokenRef.current !== token) return;
        speakGerman(currentCard.word, {
          rate: 0.9,
          onEnd: () => {
            if (loopTokenRef.current !== token) return;
            loopTimerRef.current = window.setTimeout(playLoop, 950);
          },
        });
      };
      playLoop();
    } else if (autoAudio) {
      if (direction === 'DE_TO_BN' && !flipped) {
        speakGerman(currentCard.word, { rate: 0.92 });
      } else if (direction === 'BN_TO_DE' && flipped) {
        speakGerman(currentCard.word, { rate: 0.92 });
      }
    }

    return () => {
      loopTokenRef.current += 1;
      if (loopTimerRef.current !== null) {
        window.clearTimeout(loopTimerRef.current);
        loopTimerRef.current = null;
      }
      stopSpeaking();
    };
  }, [currentCard, flipped, direction, autoAudio, repeatLoop, sessionDone]);

  const handleFlip = useCallback(() => {
    if (!currentCard) return;
    setFlipped((p) => !p);
  }, [currentCard]);

  const handlePrev = useCallback(() => {
    if (sessionDone && queue.length > 0) {
      setSessionDone(false);
      setIndex(queue.length - 1);
      setFlipped(false);
      return;
    }
    if (index > 0) {
      setIndex((i) => i - 1);
      setFlipped(false);
    }
  }, [index, sessionDone, queue.length]);

  const handleNext = useCallback(() => {
    if (!currentCard) return;
    if (index + 1 >= queue.length) {
      setSessionDone(true);
    } else {
      setIndex((i) => i + 1);
      setFlipped(false);
    }
  }, [currentCard, index, queue.length]);

  const handleMarkNeedPractice = useCallback(() => {
    if (!currentCard) return;
    onMarkMastered(currentCard.id, false);
    onMarkReview(currentCard.id, true);
    if (index + 1 < queue.length) {
      setIndex((i) => i + 1);
      setFlipped(false);
    } else {
      setSessionDone(true);
    }
  }, [currentCard, index, queue.length, onMarkMastered, onMarkReview]);

  const handleMarkGotIt = useCallback(() => {
    if (!currentCard) return;
    onMarkMastered(currentCard.id, true);
    onMarkReview(currentCard.id, false);
    if (index + 1 < queue.length) {
      setIndex((i) => i + 1);
      setFlipped(false);
    } else {
      setSessionDone(true);
    }
  }, [currentCard, index, queue.length, onMarkMastered, onMarkReview]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        handleFlip();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.key === '1') {
        handleMarkNeedPractice();
      } else if (e.key === '2') {
        handleMarkGotIt();
      } else if (e.key.toLowerCase() === 'a' && currentCard) {
        speakGerman(currentCard.word, { rate: 0.9 });
      } else if (e.key.toLowerCase() === 'r') {
        setRepeatLoop((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleFlip, handlePrev, handleNext, handleMarkNeedPractice, handleMarkGotIt, currentCard]);

  const cardSurface = darkMode
    ? 'border-slate-700 bg-slate-900 text-white'
    : 'border-slate-200 bg-white text-slate-900';

  const isCurrentMastered = currentCard ? Boolean(masteredMap[currentCard.id]) : false;
  const isCurrentReview = currentCard ? Boolean(reviewMap[currentCard.id]) : false;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {/* Top Control Bar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 ${
          darkMode ? 'border-slate-800 bg-slate-900/80' : 'border-slate-200 bg-white shadow-xs'
        }`}
      >
        {/* Direction Switcher */}
        <button
          onClick={() => {
            setDirection((d) => (d === 'DE_TO_BN' ? 'BN_TO_DE' : 'DE_TO_BN'));
            setFlipped(false);
          }}
          className="flex items-center gap-2 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs sm:text-sm font-bold text-white shadow-sm transition hover:bg-indigo-500 cursor-pointer"
        >
          <ArrowLeftRight className="h-4 w-4" />
          <span>
            {direction === 'DE_TO_BN'
              ? '🇩🇪 জার্মান → 🇧🇩 বাংলা'
              : '🇧🇩 বাংলা → 🇩🇪 জার্মান'}
          </span>
        </button>

        {/* Toggles */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowVisualOnFront((p) => !p)}
            className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              showVisualOnFront
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-500'
                : darkMode
                ? 'border-slate-700 bg-slate-800 text-slate-400'
                : 'border-slate-200 bg-slate-50 text-slate-600'
            }`}
          >
            {showVisualOnFront ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            <span>ছবি হিন্ট</span>
          </button>

          <button
            onClick={() => setAutoAudio((p) => !p)}
            className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              autoAudio
                ? 'border-indigo-500/40 bg-indigo-500/10 text-indigo-500'
                : darkMode
                ? 'border-slate-700 bg-slate-800 text-slate-400'
                : 'border-slate-200 bg-slate-50 text-slate-600'
            }`}
          >
            <Volume2 className="h-3.5 w-3.5" />
            <span>অটো অডিও</span>
          </button>

          <button
            onClick={() => setRepeatLoop((p) => !p)}
            title="একটানা জার্মান উচ্চারণ রিপিট করতে থাকবে"
            className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
              repeatLoop
                ? 'border-rose-500 bg-rose-600 text-white shadow-sm shadow-rose-500/25'
                : darkMode
                ? 'border-slate-700 bg-slate-800 text-slate-400 hover:text-slate-200'
                : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Repeat className={`h-3.5 w-3.5 ${repeatLoop ? 'animate-spin' : ''}`} style={repeatLoop ? { animationDuration: '4s' } : undefined} />
            <span>{repeatLoop ? 'রিপিট লুপ: চালু' : 'রিপিট লুপ'}</span>
          </button>

          <button
            onClick={() => setShuffled((p) => !p)}
            className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              shuffled
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-500'
                : darkMode
                ? 'border-slate-700 bg-slate-800 text-slate-400'
                : 'border-slate-200 bg-slate-50 text-slate-600'
            }`}
          >
            <Shuffle className="h-3.5 w-3.5" />
            <span>শাফেল</span>
          </button>
        </div>
      </div>

      {/* Category Filter Tabs: All / Got It (পেরেছি) / Need Practice (নিড প্র্যাকটিস) / Remaining */}
      <div
        className={`grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 rounded-2xl border p-2.5 sm:p-3 ${
          darkMode ? 'border-slate-800 bg-slate-900/60' : 'border-slate-200 bg-white shadow-2xs'
        }`}
      >
        {(
          [
            { id: 'ALL', label: `সব শব্দ (${counts.all})`, activeCls: 'bg-indigo-600 text-white' },
            { id: 'REVIEW', label: `নিড প্র্যাকটিস (${counts.review})`, activeCls: 'bg-amber-500 text-white' },
            { id: 'MASTERED', label: `পেরেছি (${counts.mastered})`, activeCls: 'bg-emerald-600 text-white' },
            { id: 'UNMASTERED', label: `বাকি আছে (${counts.unmastered})`, activeCls: 'bg-slate-700 text-white' },
          ] as const
        ).map((tab) => {
          const active = deckFilter === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setDeckFilter(tab.id)}
              className={`rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold transition cursor-pointer ${
                active
                  ? tab.activeCls
                  : darkMode
                  ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Empty State / Session Completed */}
      {sessionDone ? (
        <div
          className={`flex flex-col items-center justify-center rounded-3xl border p-10 text-center ${cardSurface}`}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-500">
            <Trophy className="h-9 w-9" />
          </div>
          <h3 className="mt-4 text-2xl font-extrabold">
            {queue.length === 0
              ? 'এই অপশনে এখনো কোনো কার্ড নেই!'
              : 'এই সেটের সব কার্ড দেখা শেষ হয়েছে!'}
          </h3>
          <p className={`mt-2 max-w-md text-sm font-bn ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
            {queue.length === 0
              ? 'কার্ড দেখার সময় "নিড প্র্যাকটিস" বা "পেরেছি" বাটনে ক্লিক করলে সেগুলো এখানে জমা হবে।'
              : `মোট পেরেছি: ${counts.mastered}টি • নিড প্র্যাকটিস: ${counts.review}টি। চাইলে আগের কার্ডে ফিরে যেতে পারেন বা নিড প্র্যাকটিস সেট চালু করতে পারেন।`}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {queue.length > 0 && (
              <button
                onClick={handlePrev}
                className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold cursor-pointer ${
                  darkMode ? 'border-slate-700 bg-slate-800 text-white' : 'border-slate-200 bg-slate-50 text-slate-800'
                }`}
              >
                <ChevronLeft className="h-4 w-4" />
                <span>আগের কার্ডে ফিরুন (Before)</span>
              </button>
            )}
            {counts.review > 0 && deckFilter !== 'REVIEW' && (
              <button
                onClick={() => setDeckFilter('REVIEW')}
                className="flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-amber-400 cursor-pointer"
              >
                <AlertCircle className="h-4 w-4" />
                <span>নিড প্র্যাকটিস কার্ডগুলো পড়ুন ({counts.review})</span>
              </button>
            )}
            <button
              onClick={() => {
                if (deckFilter !== 'ALL') setDeckFilter('ALL');
                else resetSession(buildDeck('ALL', shuffled));
              }}
              className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-500 cursor-pointer"
            >
              <RotateCw className="h-4 w-4" />
              <span>প্রথম থেকে সবগুলো দেখুন</span>
            </button>
          </div>
        </div>
      ) : currentCard ? (
        <>
          {/* Progress indicator */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
            <span className={darkMode ? 'text-slate-300' : 'text-slate-600'}>
              কার্ড {index + 1} / {queue.length}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {repeatLoop && (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-0.5 text-rose-500 animate-pulse">
                  <Repeat className="h-3.5 w-3.5" /> জার্মান অডিও লুপ চালু
                </span>
              )}
              {isCurrentMastered && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-emerald-500">
                  <CheckCircle2 className="h-3.5 w-3.5" /> পেরেছি
                </span>
              )}
              {isCurrentReview && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-amber-500">
                  <AlertCircle className="h-3.5 w-3.5" /> নিড প্র্যাকটিস
                </span>
              )}
            </div>
          </div>

          <div
            className={`h-2 w-full overflow-hidden rounded-full ${
              darkMode ? 'bg-slate-800' : 'bg-slate-200'
            }`}
          >
            <div
              className="h-full rounded-full bg-indigo-600 transition-all duration-300"
              style={{ width: `${Math.round(((index + 1) / queue.length) * 100)}%` }}
            />
          </div>

          {/* 3D Flip Card (CSS Grid stacking so card height grows smoothly on any phone/tablet without clipping) */}
          <div className="perspective-1200">
            <div
              onClick={handleFlip}
              className={`grid w-full cursor-pointer transition-transform duration-500 transform-style-3d ${
                flipped ? 'rotate-y-180' : ''
              }`}
            >
              {/* FRONT SIDE */}
              <div
                className={`backface-hidden col-start-1 row-start-1 flex min-h-[360px] sm:min-h-[410px] flex-col items-center justify-between rounded-3xl border p-4 sm:p-8 shadow-xl ${cardSurface}`}
              >
                <div className="flex w-full flex-wrap items-center justify-between gap-2">
                  <span
                    className={`rounded-full px-2.5 sm:px-3 py-1 text-[11px] sm:text-xs font-bold ${
                      darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {direction === 'DE_TO_BN' ? '🇩🇪 জার্মান → 🇧🇩 বাংলা' : '🇧🇩 বাংলা → 🇩🇪 জার্মান'}
                  </span>
                  <span className="text-[11px] sm:text-xs font-semibold text-indigo-500">
                    উত্তর দেখতে ট্যাপ/ক্লিক করুন
                  </span>
                </div>

                <div className="my-4 flex w-full flex-col items-center text-center">
                  {showVisualOnFront && (
                    <div className="mb-4 h-32 w-44 sm:h-36 sm:w-48 overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700 bg-white shadow-sm">
                      <VocabVisual
                        word={currentCard}
                        alt="visual hint"
                        className="h-full w-full object-cover"
                      />
                    </div>
                  )}

                  {direction === 'DE_TO_BN' ? (
                    <>
                      <h2 className="break-words max-w-full text-2xl sm:text-4xl font-extrabold tracking-tight">
                        {currentCard.word}
                      </h2>
                      {currentCard.plural && (
                        <p className={`mt-1.5 text-xs sm:text-sm ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                          Plural: {currentCard.plural}
                        </p>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          speakGerman(currentCard.word, { rate: 0.9 });
                        }}
                        className="mt-4 flex min-h-[40px] items-center gap-2 rounded-xl bg-indigo-500/15 px-4 py-2 text-xs font-bold text-indigo-500 hover:bg-indigo-500/25 cursor-pointer"
                      >
                        <Volume2 className="h-4 w-4" />
                        <span>উচ্চারণ শুনুন (A)</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <h2 className="font-bn break-words max-w-full text-2xl sm:text-4xl font-extrabold text-indigo-600 dark:text-indigo-400">
                        {currentCard.bn}
                      </h2>
                      <p className={`mt-2 text-sm sm:text-base font-medium ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                        ({currentCard.en})
                      </p>
                      <p className="mt-4 text-xs font-semibold text-amber-500">
                        মনে মনে জার্মান শব্দ ও আর্টিকেল (der/die/das) বলুন, তারপর ক্লিক করে মিলিয়ে নিন!
                      </p>
                    </>
                  )}
                </div>

                <div className="text-xs text-slate-400">
                  #{currentCard.num} • {currentCard.level} Day {currentCard.day}
                </div>
              </div>

              {/* BACK SIDE */}
              <div
                className={`backface-hidden rotate-y-180 col-start-1 row-start-1 flex min-h-[360px] sm:min-h-[410px] flex-col justify-between rounded-3xl border p-4 sm:p-8 shadow-xl ${cardSurface}`}
              >
                <div className="flex flex-col sm:flex-row items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="break-words text-xl sm:text-3xl font-extrabold">{currentCard.word}</h2>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          speakGerman(currentCard.word, { rate: 0.9 });
                        }}
                        className="rounded-lg bg-indigo-600 p-2 text-white hover:bg-indigo-500 cursor-pointer"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                    </div>
                    {currentCard.plural && (
                      <p className="text-xs text-slate-400 mt-0.5">Plural: {currentCard.plural}</p>
                    )}
                    <p className="font-bn mt-2 text-lg sm:text-xl font-bold text-emerald-500">
                      {currentCard.bn}
                    </p>
                    <p className={`text-xs sm:text-sm ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                      {currentCard.en}
                    </p>
                  </div>

                  <div className="h-24 w-32 self-center sm:self-start shrink-0 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-white">
                    <VocabVisual
                      word={currentCard}
                      alt={currentCard.word}
                      className="h-full w-full object-cover"
                    />
                  </div>
                </div>

                <div className="my-4 space-y-2">
                  {currentCard.sentences.slice(0, 3).map((s, i) => (
                    <div
                      key={i}
                      onClick={(e) => {
                        e.stopPropagation();
                        speakGerman(s.de, { rate: 0.9 });
                      }}
                      className={`rounded-xl border p-2.5 text-xs transition hover:border-indigo-400 ${
                        darkMode ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-indigo-500 break-words">[{s.level}] {s.de}</span>
                        <Volume2 className="h-3.5 w-3.5 shrink-0 text-indigo-400" />
                      </div>
                      <p className="font-bn mt-1 text-emerald-600 dark:text-emerald-400">{s.bn}</p>
                    </div>
                  ))}
                </div>

                <div
                  className={`rounded-xl p-2.5 text-xs font-bn ${
                    darkMode ? 'bg-amber-950/30 text-amber-300' : 'bg-amber-50 text-amber-800'
                  }`}
                >
                  <Sparkles className="mr-1 inline h-3.5 w-3.5" />
                  {currentCard.usage.situationBn}
                </div>
              </div>
            </div>
          </div>

          {/* Navigation Row: Before / Flip / After (Next) */}
          <div className="grid grid-cols-3 gap-2 pt-1">
            <button
              onClick={handlePrev}
              disabled={index <= 0}
              className={`flex min-h-[44px] items-center justify-center gap-1 rounded-2xl border px-2 sm:px-4 py-2.5 sm:py-3 text-[11px] sm:text-sm font-extrabold transition disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed ${
                darkMode
                  ? 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 shadow-xs'
              }`}
            >
              <ChevronLeft className="h-4 w-4 shrink-0" />
              <span className="sm:hidden">আগে</span>
              <span className="hidden sm:inline">আগেরটি (Before)</span>
            </button>

            <button
              onClick={handleFlip}
              className="flex min-h-[44px] items-center justify-center gap-1 rounded-2xl bg-indigo-600 px-2 sm:px-4 py-2.5 sm:py-3 text-[11px] sm:text-sm font-extrabold text-white shadow-md shadow-indigo-600/20 transition hover:bg-indigo-500 cursor-pointer"
            >
              <RotateCw className="h-4 w-4 shrink-0" />
              <span className="sm:hidden">{flipped ? 'সামনে' : 'উল্টান'}</span>
              <span className="hidden sm:inline">{flipped ? 'সামনে দেখুন' : 'উত্তর দেখুন'}</span>
            </button>

            <button
              onClick={handleNext}
              className={`flex min-h-[44px] items-center justify-center gap-1 rounded-2xl border px-2 sm:px-4 py-2.5 sm:py-3 text-[11px] sm:text-sm font-extrabold transition cursor-pointer ${
                darkMode
                  ? 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 shadow-xs'
              }`}
            >
              <span className="sm:hidden">পরে</span>
              <span className="hidden sm:inline">পরেরটি (Next)</span>
              <ChevronRight className="h-4 w-4 shrink-0" />
            </button>
          </div>

          {/* Evaluation Row: Need Practice vs Got It (পেরেছি) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              onClick={handleMarkNeedPractice}
              className={`flex items-center justify-center gap-2 rounded-2xl border-2 px-6 py-3.5 text-sm font-extrabold transition cursor-pointer ${
                isCurrentReview
                  ? 'border-amber-500 bg-amber-500 text-white shadow-lg shadow-amber-500/25'
                  : 'border-amber-500/50 bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500 hover:text-white'
              }`}
            >
              <AlertCircle className="h-5 w-5" />
              <span>ভুল হয়েছে / নিড প্র্যাকটিস (1)</span>
            </button>

            <button
              onClick={handleMarkGotIt}
              className={`flex items-center justify-center gap-2 rounded-2xl border-2 px-6 py-3.5 text-sm font-extrabold transition cursor-pointer ${
                isCurrentMastered
                  ? 'border-emerald-600 bg-emerald-600 text-white shadow-lg shadow-emerald-600/25'
                  : 'border-emerald-500/50 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-600 hover:text-white'
              }`}
            >
              <CheckCircle2 className="h-5 w-5" />
              <span>ঠিক আছে / পেরেছি ✓ (2)</span>
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
};
