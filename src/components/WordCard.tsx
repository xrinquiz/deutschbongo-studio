import React, { useState } from 'react';
import {
  Volume2,
  Turtle,
  CheckCircle2,
  RotateCcw,
  Lightbulb,
  Compass,
  Mic,
  Maximize2,
  X,
  Sparkles,
  StickyNote,
} from 'lucide-react';
import { VocabWord, SentenceLevel } from '../types/vocab';
import { speakGerman } from '../utils/speech';
import { generateLiveDialogue, AiCoachResponse } from '../utils/geminiTutor';
import { VocabVisual } from './VocabVisual';

interface WordCardProps {
  word: VocabWord;
  darkMode: boolean;
  isMastered: boolean;
  isReview: boolean;
  note: string;
  highlighted?: boolean;
  geminiKey: string;
  onToggleMastered: (id: string) => void;
  onToggleReview: (id: string) => void;
  onSaveNote: (id: string, note: string) => void;
  onOpenSettings: () => void;
}

function getBadgeStyle(word: VocabWord, darkMode: boolean) {
  if (word.article === 'der') {
    return {
      label: 'der • পুংলিঙ্গ',
      ring: darkMode ? 'border-sky-500/30' : 'border-sky-200',
      pill: darkMode ? 'bg-sky-500/15 text-sky-300' : 'bg-sky-50 text-sky-700',
      accent: 'text-sky-500',
    };
  }
  if (word.article === 'die') {
    return {
      label: 'die • স্ত্রীলিঙ্গ',
      ring: darkMode ? 'border-rose-500/30' : 'border-rose-200',
      pill: darkMode ? 'bg-rose-500/15 text-rose-300' : 'bg-rose-50 text-rose-700',
      accent: 'text-rose-500',
    };
  }
  if (word.article === 'das') {
    return {
      label: 'das • ক্লীবলিঙ্গ',
      ring: darkMode ? 'border-emerald-500/30' : 'border-emerald-200',
      pill: darkMode ? 'bg-emerald-500/15 text-emerald-300' : 'bg-emerald-50 text-emerald-700',
      accent: 'text-emerald-500',
    };
  }
  if (word.pos === 'verb') {
    return {
      label: 'Verb • ক্রিয়া',
      ring: darkMode ? 'border-violet-500/30' : 'border-violet-200',
      pill: darkMode ? 'bg-violet-500/15 text-violet-300' : 'bg-violet-50 text-violet-700',
      accent: 'text-violet-500',
    };
  }
  return {
    label: word.pos === 'phrase' ? 'Phrase • অভিব্যক্তি' : 'Adj / Adv',
    ring: darkMode ? 'border-amber-500/30' : 'border-amber-200',
    pill: darkMode ? 'bg-amber-500/15 text-amber-300' : 'bg-amber-50 text-amber-700',
    accent: 'text-amber-500',
  };
}

const SENTENCE_COLORS: Record<SentenceLevel, string> = {
  A1: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30',
  A2: 'bg-sky-500/15 text-sky-600 dark:text-sky-300 border-sky-500/30',
  B1: 'bg-violet-500/15 text-violet-600 dark:text-violet-300 border-violet-500/30',
  B2: 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30',
};

export const WordCard: React.FC<WordCardProps> = ({
  word,
  darkMode,
  isMastered,
  isReview,
  note,
  highlighted,
  geminiKey,
  onToggleMastered,
  onToggleReview,
  onSaveNote,
  onOpenSettings,
}) => {
  const [sentFilter, setSentFilter] = useState<'ALL' | SentenceLevel>('ALL');
  const [showTips, setShowTips] = useState(true);
  const [zoomed, setZoomed] = useState(false);
  const [editingNote, setEditingNote] = useState(false);
  const [noteDraft, setNoteDraft] = useState(note);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiDialogue, setAiDialogue] = useState<AiCoachResponse | null>(null);

  const badge = getBadgeStyle(word, darkMode);
  const visibleSentences =
    sentFilter === 'ALL'
      ? word.sentences
      : word.sentences.filter((s) => s.level === sentFilter);

  const handleAiDialogue = async () => {
    if (!geminiKey) {
      onOpenSettings();
      return;
    }
    setAiLoading(true);
    setAiError('');
    try {
      const res = await generateLiveDialogue(geminiKey, word);
      setAiDialogue(res);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Failed to generate dialogue');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <>
      <article
        id={`word-${word.id}`}
        className={`group rounded-2xl border transition-all duration-200 ${
          highlighted
            ? 'ring-2 ring-indigo-500 border-indigo-500'
            : isMastered
            ? darkMode
              ? 'border-emerald-800/70 bg-slate-900/90'
              : 'border-emerald-200 bg-white shadow-xs'
            : darkMode
            ? `border-slate-800 bg-slate-900/90 hover:border-slate-700`
            : `border-slate-200 bg-white shadow-xs hover:shadow-md`
        }`}
      >
        <div className="flex flex-col lg:flex-row">
          {/* Left Visual Column (side-by-side on tablet sm..lg, stacked on phone, sidebar on desktop lg+) */}
          <div
            className={`relative flex flex-col sm:flex-row lg:flex-col justify-between gap-4 lg:gap-0 p-3.5 sm:p-4 lg:w-64 lg:shrink-0 border-b lg:border-b-0 lg:border-r ${
              darkMode ? 'border-slate-800 bg-slate-950/40' : 'border-slate-100 bg-slate-50/70'
            } rounded-t-2xl lg:rounded-l-2xl lg:rounded-tr-none`}
          >
            <div className="sm:w-56 sm:shrink-0 lg:w-full">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <span
                  className={`font-mono-code rounded-lg px-2 py-0.5 text-xs font-bold ${
                    darkMode ? 'bg-slate-800 text-slate-300' : 'bg-white text-slate-600 shadow-2xs'
                  }`}
                >
                  #{word.num}
                </span>
                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${badge.pill}`}>
                  {badge.label}
                </span>
              </div>

              <div
                onClick={() => setZoomed(true)}
                className={`relative ${
                  word.section ? 'aspect-[3/1] sm:aspect-[2/1] lg:aspect-[16/9]' : 'aspect-[4/3]'
                } w-full overflow-hidden rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white cursor-zoom-in`}
              >
                <VocabVisual
                  word={word}
                  alt={word.word}
                  className={`h-full w-full ${
                    word.section ? 'object-contain p-0.5' : 'object-cover'
                  } transition-transform duration-300 group-hover:scale-105`}
                />
                <div className="absolute right-2 bottom-2 rounded-lg bg-slate-900/65 p-1.5 text-white opacity-0 transition group-hover:opacity-100">
                  <Maximize2 className="h-3.5 w-3.5" />
                </div>
              </div>
              {word.category && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                  <span
                    className={`rounded-md px-2 py-0.5 ${
                      word.section === 'Obst'
                        ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                        : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                    }`}
                  >
                    {word.section === 'Obst' ? '🍎 Obst' : '🥦 Gemüse'} • {word.category}
                  </span>
                  {word.region && (
                    <span
                      className={`rounded-md px-2 py-0.5 ${
                        darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-200/70 text-slate-600'
                      }`}
                    >
                      {word.region}
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Audio & Status Controls */}
            <div className="mt-1 sm:mt-0 lg:mt-3 flex flex-1 flex-col justify-center gap-2">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => speakGerman(word.word, { rate: 0.95 })}
                  className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-2.5 py-2 text-xs font-bold text-white transition hover:bg-indigo-500 cursor-pointer"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>শুনুন</span>
                </button>
                <button
                  onClick={() => speakGerman(word.word, { rate: 0.68 })}
                  title="Slow pronunciation (0.68x)"
                  className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-bold transition cursor-pointer ${
                    darkMode
                      ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Turtle className="h-3.5 w-3.5 text-emerald-500" />
                  <span>ধীরে</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => onToggleMastered(word.id)}
                  className={`flex min-h-[38px] items-center justify-center gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                    isMastered
                      ? 'border-emerald-500 bg-emerald-500 text-white'
                      : darkMode
                      ? 'border-slate-700 bg-slate-800/70 text-slate-300 hover:border-emerald-500/60'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-emerald-400 hover:text-emerald-700'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{isMastered ? 'মুখস্থ!' : 'মুখস্থ'}</span>
                </button>

                <button
                  onClick={() => onToggleReview(word.id)}
                  className={`flex min-h-[38px] items-center justify-center gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                    isReview
                      ? 'border-amber-500 bg-amber-500 text-white'
                      : darkMode
                      ? 'border-slate-700 bg-slate-800/70 text-slate-300 hover:border-amber-500/60'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-amber-400 hover:text-amber-700'
                  }`}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{isReview ? 'রিভিশনে' : 'রিভিশন'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Right Content Column */}
          <div className="min-w-0 flex-1 p-3.5 sm:p-5">
            {/* Word Header & Meanings */}
            <div className="flex flex-wrap items-start justify-between gap-2.5 sm:gap-3">
              <div className="min-w-0 max-w-full">
                <h3 lang="de" className="break-words text-lg sm:text-2xl font-extrabold tracking-tight">
                  {word.article ? (
                    <>
                      <span className={badge.accent}>{word.article}</span>{' '}
                      <span>{word.bare}</span>
                    </>
                  ) : (
                    <span>{word.word}</span>
                  )}
                </h3>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                  {word.plural && (
                    <span className={darkMode ? 'text-slate-400' : 'text-slate-500'}>
                      Plural: <strong className={darkMode ? 'text-slate-200' : 'text-slate-700'}>{word.plural}</strong>
                    </span>
                  )}
                  {word.conj && (
                    <span className={`font-mono-code ${darkMode ? 'text-violet-300' : 'text-violet-700'}`}>
                      ({word.conj})
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setShowTips((p) => !p)}
                  className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                    showTips
                      ? darkMode
                        ? 'bg-amber-500/15 text-amber-300'
                        : 'bg-amber-50 text-amber-700'
                      : darkMode
                      ? 'bg-slate-800 text-slate-400'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  <span>কখন ব্যবহার</span>
                </button>
                <button
                  onClick={handleAiDialogue}
                  disabled={aiLoading}
                  title={geminiKey ? 'Generate Live Conversation Dialogue' : 'Connect free Gemini API Key for live dialogues'}
                  className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                    darkMode
                      ? 'bg-indigo-500/15 text-indigo-300 hover:bg-indigo-500/25'
                      : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{aiLoading ? 'তৈরি হচ্ছে...' : 'AI ডায়ালগ'}</span>
                </button>
              </div>
            </div>

            {/* Meaning Box */}
            <div
              className={`mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl px-3.5 py-2.5 ${
                darkMode ? 'bg-slate-800/70' : 'bg-indigo-50/60'
              }`}
            >
              <span className="font-bn text-base sm:text-lg font-bold text-indigo-600 dark:text-indigo-300">
                {word.bn}
              </span>
              <span className="text-slate-400">•</span>
              <span className={`text-sm font-medium ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                {word.en}
              </span>
            </div>

            {/* Real-Life Usage & Memory Tips */}
            {showTips && (
              <div
                className={`mt-3 grid gap-2 sm:grid-cols-2 rounded-xl border p-3 text-xs ${
                  darkMode
                    ? 'border-amber-500/20 bg-amber-950/20 text-slate-300'
                    : 'border-amber-200/80 bg-amber-50/60 text-slate-700'
                }`}
              >
                <div className="flex gap-2">
                  <Compass className="h-4 w-4 shrink-0 text-amber-500 mt-0.5" />
                  <div>
                    <span className="font-bold text-amber-600 dark:text-amber-400">
                      রিয়েল-লাইফ ব্যবহার:{' '}
                    </span>
                    <span className="font-bn leading-relaxed">{word.usage.situationBn}</span>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Lightbulb className="h-4 w-4 shrink-0 text-emerald-500 mt-0.5" />
                  <div>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">
                      মনে রাখার কৌশল:{' '}
                    </span>
                    <span className="font-bn leading-relaxed">{word.usage.memoryTipBn}</span>
                  </div>
                </div>
              </div>
            )}

            {/* Multi-Level Sentences (A1 / A2 / B1 / B2) */}
            <div className="mt-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className={`text-xs font-bold uppercase tracking-wider ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  লেভেল অনুযায়ী বাক্য (A1 • A2 • B2)
                </span>
                <div className="flex flex-wrap gap-1">
                  {(['ALL', 'A1', 'A2', 'B1', 'B2'] as const).map((lvl) => {
                    if (lvl !== 'ALL' && !word.sentences.some((s) => s.level === lvl)) return null;
                    const active = sentFilter === lvl;
                    return (
                      <button
                        key={lvl}
                        onClick={() => setSentFilter(lvl)}
                        className={`rounded-lg px-2 py-0.5 text-[11px] font-bold transition cursor-pointer ${
                          active
                            ? 'bg-indigo-600 text-white'
                            : darkMode
                            ? 'bg-slate-800 text-slate-400 hover:text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {lvl === 'ALL' ? 'সবগুলো' : lvl}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                {visibleSentences.map((s, idx) => (
                  <div
                    key={`${s.level}-${idx}`}
                    className={`rounded-xl border p-3 transition ${
                      darkMode ? 'border-slate-800 bg-slate-950/50' : 'border-slate-200/80 bg-slate-50/70'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-extrabold ${
                            SENTENCE_COLORS[s.level]
                          }`}
                        >
                          {s.level} {s.source === 'pdf' ? '• PDF' : ''}
                        </span>
                        <p className="text-sm font-semibold leading-snug">{s.de}</p>
                      </div>
                      <button
                        onClick={() => speakGerman(s.de, { rate: 0.92 })}
                        title="Listen to sentence"
                        className={`shrink-0 rounded-lg p-1.5 transition cursor-pointer ${
                          darkMode
                            ? 'bg-slate-800 text-indigo-300 hover:bg-indigo-600 hover:text-white'
                            : 'bg-white text-indigo-600 shadow-2xs hover:bg-indigo-600 hover:text-white'
                        }`}
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="font-bn mt-1.5 text-xs sm:text-sm font-medium text-emerald-600 dark:text-emerald-400">
                      বাংলা: {s.bn}
                    </p>
                    {s.en && (
                      <p className={`mt-0.5 text-[11px] ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                        EN: {s.en}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Optional AI Live Dialogue Output */}
            {aiError && (
              <p className="mt-2 text-xs text-rose-500">AI Tutor Error: {aiError}</p>
            )}
            {aiDialogue && (
              <div
                className={`mt-3 rounded-xl border p-3 ${
                  darkMode ? 'border-indigo-500/30 bg-indigo-950/30' : 'border-indigo-200 bg-indigo-50/70'
                }`}
              >
                <div className="mb-2 flex items-center justify-between text-xs font-bold text-indigo-500">
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5" /> রিয়েল-লাইফ কনভার্সেশন (AI Tutor)
                  </span>
                  <button
                    onClick={() =>
                      speakGerman(aiDialogue.dialogue.map((d) => d.de).join(' '))
                    }
                    className="flex items-center gap-1 rounded-md bg-indigo-600 px-2 py-0.5 text-[11px] text-white cursor-pointer"
                  >
                    <Mic className="h-3 w-3" /> সব শুনুন
                  </button>
                </div>
                <div className="space-y-1.5 text-xs">
                  {aiDialogue.dialogue.map((line, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <span className="font-bold text-indigo-500">{line.speaker}:</span>
                      <div>
                        <p className="font-semibold">{line.de}</p>
                        <p className="font-bn text-slate-500 dark:text-slate-400">{line.bn}</p>
                      </div>
                    </div>
                  ))}
                  <p className="font-bn mt-2 border-t border-indigo-500/20 pt-1.5 text-amber-600 dark:text-amber-300">
                    💡 {aiDialogue.usageNuanceBn}
                  </p>
                </div>
              </div>
            )}

            {/* Personal Memory Note */}
            <div className="mt-3 flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
              {editingNote ? (
                <div className="flex w-full items-center gap-2">
                  <input
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    placeholder="আপনার নিজের মনে রাখার নোট লিখুন..."
                    className={`w-full rounded-lg border px-2.5 py-1 text-xs outline-none ${
                      darkMode ? 'border-slate-700 bg-slate-800 text-white' : 'border-slate-200 bg-white'
                    }`}
                  />
                  <button
                    onClick={() => {
                      onSaveNote(word.id, noteDraft);
                      setEditingNote(false);
                    }}
                    className="rounded-lg bg-indigo-600 px-3 py-1 text-xs font-bold text-white cursor-pointer"
                  >
                    সেভ
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => {
                    setNoteDraft(note);
                    setEditingNote(true);
                  }}
                  className={`flex items-center gap-1.5 text-xs ${
                    note
                      ? 'font-medium text-indigo-500'
                      : darkMode
                      ? 'text-slate-500 hover:text-slate-300'
                      : 'text-slate-400 hover:text-slate-600'
                  } cursor-pointer`}
                >
                  <StickyNote className="h-3.5 w-3.5" />
                  <span>{note ? `নোট: ${note}` : 'নিজের নোট যোগ করুন...'}</span>
                </button>
              )}

              <button
                onClick={() => speakGerman(word.usage.speakingPrompt, { rate: 0.85 })}
                className={`flex items-center gap-1 text-xs font-semibold ${
                  darkMode ? 'text-slate-400 hover:text-indigo-400' : 'text-slate-500 hover:text-indigo-600'
                } cursor-pointer`}
              >
                <Mic className="h-3.5 w-3.5" />
                <span>বলার প্র্যাকটিস</span>
              </button>
            </div>
          </div>
        </div>
      </article>

      {/* Lightbox Image Zoom */}
      {zoomed && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          onClick={() => setZoomed(false)}
        >
          <div
            className={`relative max-w-lg w-full overflow-hidden rounded-2xl border p-4 shadow-2xl ${
              darkMode ? 'border-slate-700 bg-slate-900' : 'border-slate-200 bg-white'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h4 className="text-lg font-extrabold">{word.word}</h4>
                <p className="font-bn text-sm text-indigo-500">{word.bn}</p>
              </div>
              <button
                onClick={() => setZoomed(false)}
                className="rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="aspect-[4/3] w-full overflow-hidden rounded-xl bg-white">
              <VocabVisual word={word} alt={word.word} className="h-full w-full object-contain" />
            </div>
          </div>
        </div>
      )}
    </>
  );
};
