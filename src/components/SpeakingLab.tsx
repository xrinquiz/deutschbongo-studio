import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Volume2,
  Play,
  Square,
  CheckCircle2,
  XCircle,
  Sparkles,
  ArrowRight,
  Mic,
  Puzzle,
} from 'lucide-react';
import { VocabWord, SentenceLevel } from '../types/vocab';
import { speakGerman, stopSpeaking } from '../utils/speech';
import { checkStudentSentence } from '../utils/geminiTutor';
import { VocabVisual } from './VocabVisual';

interface SpeakingLabProps {
  words: VocabWord[];
  darkMode: boolean;
  geminiKey: string;
  onOpenSettings: () => void;
}

export const SpeakingLab: React.FC<SpeakingLabProps> = ({
  words,
  darkMode,
  geminiKey,
  onOpenSettings,
}) => {
  const [subTab, setSubTab] = useState<'quiz' | 'shadow' | 'write'>('quiz');
  const [targetLevel, setTargetLevel] = useState<'ALL' | SentenceLevel>('ALL');

  // Quiz state
  const [quizIdx, setQuizIdx] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [score, setScore] = useState({ right: 0, total: 0 });

  // Shadowing state
  const [shadowRunning, setShadowRunning] = useState(false);
  const [shadowIdx, setShadowIdx] = useState(0);
  const [shadowPhase, setShadowPhase] = useState<'LISTEN' | 'REPEAT'>('LISTEN');
  const shadowTimerRef = useRef<number | null>(null);

  // Free writing / AI sentence check state
  const [writeIdx, setWriteIdx] = useState(0);
  const [studentInput, setStudentInput] = useState('');
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<{
    isCorrect: boolean;
    correctedDe: string;
    feedbackBn: string;
  } | null>(null);

  // Build sentence quiz questions for the current day
  const quizItems = useMemo(() => {
    const items: {
      word: VocabWord;
      sentenceLevel: SentenceLevel;
      maskedDe: string;
      fullDe: string;
      bn: string;
      answer: string;
      choices: string[];
    }[] = [];

    for (const w of words) {
      const candidates = w.sentences.filter(
        (s) => targetLevel === 'ALL' || s.level === targetLevel
      );
      const picked = candidates[0] || w.sentences[0];
      if (!picked) continue;

      // Try masking the bare word (case-insensitive) inside the sentence
      const bareClean = w.bare.replace(/\|/g, '').trim();
      const firstToken = bareClean.split(/\s+/)[0];
      if (!firstToken || firstToken.length < 3) continue;

      const re = new RegExp(`\\b(${firstToken.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[a-zäöüß]*)\\b`, 'i');
      const m = picked.de.match(re);
      if (!m) continue;

      const answer = m[1];
      const maskedDe = picked.de.replace(re, '______');

      // Pick 3 distractors from other words in the day
      const distractors: string[] = [];
      for (const other of words) {
        if (other.id === w.id) continue;
        const cand = other.bare.replace(/\|/g, '').split(/\s+/)[0];
        if (cand && cand.toLowerCase() !== answer.toLowerCase() && !distractors.includes(cand)) {
          distractors.push(cand);
        }
        if (distractors.length >= 3) break;
      }
      if (distractors.length < 3) continue;

      const choices = [answer, ...distractors].sort((a, b) => a.localeCompare(b));
      items.push({
        word: w,
        sentenceLevel: picked.level,
        maskedDe,
        fullDe: picked.de,
        bn: picked.bn,
        answer,
        choices,
      });
    }
    return items;
  }, [words, targetLevel]);

  useEffect(() => {
    setQuizIdx(0);
    setSelectedChoice(null);
    setScore({ right: 0, total: 0 });
  }, [words, targetLevel]);

  // Stop shadowing on unmount or tab switch
  useEffect(() => {
    return () => {
      stopSpeaking();
      if (shadowTimerRef.current) window.clearTimeout(shadowTimerRef.current);
    };
  }, []);

  const stopShadowing = () => {
    setShadowRunning(false);
    stopSpeaking();
    if (shadowTimerRef.current) {
      window.clearTimeout(shadowTimerRef.current);
      shadowTimerRef.current = null;
    }
  };

  const runShadowStep = (idx: number) => {
    if (idx >= words.length) {
      setShadowRunning(false);
      return;
    }
    const w = words[idx];
    const sent = w.sentences.find((s) => s.level === targetLevel) || w.sentences[0];
    setShadowIdx(idx);
    setShadowPhase('LISTEN');

    speakGerman(`${w.word}. ${sent?.de || ''}`, {
      rate: 0.85,
      onEnd: () => {
        setShadowPhase('REPEAT');
        shadowTimerRef.current = window.setTimeout(() => {
          runShadowStep(idx + 1);
        }, 3200);
      },
    });
  };

  const startShadowing = () => {
    setShadowRunning(true);
    runShadowStep(shadowIdx < words.length ? shadowIdx : 0);
  };

  const qItem = quizItems[quizIdx];
  const writeWord = words[writeIdx];

  const handleCheckStudentSentence = async () => {
    if (!geminiKey) {
      onOpenSettings();
      return;
    }
    if (!writeWord || !studentInput.trim()) return;
    setChecking(true);
    setCheckResult(null);
    try {
      const res = await checkStudentSentence(geminiKey, writeWord, studentInput.trim());
      setCheckResult(res);
    } catch {
      setCheckResult({
        isCorrect: false,
        correctedDe: writeWord.sentences[0]?.de || '',
        feedbackBn: 'AI যাচাইকরণে সমস্যা হয়েছে। Settings থেকে আপনার Gemini API Key পরীক্ষা করুন।',
      });
    } finally {
      setChecking(false);
    }
  };

  const surface = darkMode
    ? 'border-slate-800 bg-slate-900 text-white'
    : 'border-slate-200 bg-white text-slate-900 shadow-xs';

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {/* Sub-navigation */}
      <div className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 ${surface}`}>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => {
              stopShadowing();
              setSubTab('quiz');
            }}
            className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold transition cursor-pointer ${
              subTab === 'quiz'
                ? 'bg-indigo-600 text-white'
                : darkMode
                ? 'bg-slate-800 text-slate-300'
                : 'bg-slate-100 text-slate-700'
            }`}
          >
            <Puzzle className="h-4 w-4" />
            <span>বাক্য তৈরি কুইজ (Cloze)</span>
          </button>
          <button
            onClick={() => setSubTab('shadow')}
            className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold transition cursor-pointer ${
              subTab === 'shadow'
                ? 'bg-indigo-600 text-white'
                : darkMode
                ? 'bg-slate-800 text-slate-300'
                : 'bg-slate-100 text-slate-700'
            }`}
          >
            <Mic className="h-4 w-4" />
            <span>স্পিকিং ড্রিল (Shadowing)</span>
          </button>
          <button
            onClick={() => {
              stopShadowing();
              setSubTab('write');
            }}
            className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold transition cursor-pointer ${
              subTab === 'write'
                ? 'bg-indigo-600 text-white'
                : darkMode
                ? 'bg-slate-800 text-slate-300'
                : 'bg-slate-100 text-slate-700'
            }`}
          >
            <Sparkles className="h-4 w-4" />
            <span>নিজে বাক্য লিখুন</span>
          </button>
        </div>

        {/* Sentence Level Selector */}
        <div className="flex items-center gap-1.5 text-xs">
          <span className={darkMode ? 'text-slate-400' : 'text-slate-500'}>বাক্য লেভেল:</span>
          {(['ALL', 'A1', 'A2', 'B1', 'B2'] as const).map((lvl) => (
            <button
              key={lvl}
              onClick={() => setTargetLevel(lvl)}
              className={`rounded-lg px-2 py-1 font-bold transition cursor-pointer ${
                targetLevel === lvl
                  ? 'bg-amber-500 text-white'
                  : darkMode
                  ? 'bg-slate-800 text-slate-400'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {lvl === 'ALL' ? 'Mix' : lvl}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: Sentence Building Quiz */}
      {subTab === 'quiz' && (
        <div className={`rounded-3xl border p-4 sm:p-8 ${surface}`}>
          {!qItem ? (
            <p className="py-8 text-center text-sm text-slate-400">
              এই লেভেল ফিল্টারে পর্যাপ্ত কুইজ বাক্য নেই — অন্য লেভেল বা Mix নির্বাচন করুন।
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                <span className="rounded-full bg-indigo-500/15 px-3 py-1 text-indigo-500">
                  প্রশ্ন {quizIdx + 1} / {quizItems.length} • লেভেল {qItem.sentenceLevel}
                </span>
                <span className="text-emerald-500">
                  সঠিক: {score.right} / {score.total}
                </span>
              </div>

              <div className="my-5 sm:my-6 flex flex-col sm:flex-row items-center gap-4 sm:gap-5">
                <div className="h-36 w-full max-w-[240px] sm:h-32 sm:w-44 shrink-0 overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700 bg-white">
                  <VocabVisual
                    word={qItem.word}
                    alt="hint"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1 text-center sm:text-left">
                  <p className="font-bn text-sm font-semibold text-emerald-500">
                    বাংলা অর্থ: {qItem.bn}
                  </p>
                  <h3 className="break-words mt-2 text-lg sm:text-2xl font-extrabold leading-relaxed">
                    {selectedChoice ? qItem.fullDe : qItem.maskedDe}
                  </h3>
                  <p className="mt-2 text-xs text-slate-400">
                    শূন্যস্থানে সঠিক জার্মান শব্দটি বেছে নিন:
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {qItem.choices.map((ch) => {
                  const isPicked = selectedChoice === ch;
                  const isRight = ch.toLowerCase() === qItem.answer.toLowerCase();
                  let btnStyle = darkMode
                    ? 'border-slate-700 bg-slate-800 hover:border-indigo-500'
                    : 'border-slate-200 bg-slate-50 hover:border-indigo-400';
                  if (selectedChoice) {
                    if (isRight) {
                      btnStyle = 'border-emerald-500 bg-emerald-500/15 text-emerald-500';
                    } else if (isPicked) {
                      btnStyle = 'border-rose-500 bg-rose-500/15 text-rose-500';
                    }
                  }
                  return (
                    <button
                      key={ch}
                      disabled={Boolean(selectedChoice)}
                      onClick={() => {
                        setSelectedChoice(ch);
                        const ok = ch.toLowerCase() === qItem.answer.toLowerCase();
                        setScore((s) => ({
                          right: s.right + (ok ? 1 : 0),
                          total: s.total + 1,
                        }));
                        speakGerman(qItem.fullDe, { rate: 0.9 });
                      }}
                      className={`flex items-center justify-between rounded-2xl border-2 px-4 py-3 text-left text-sm font-bold transition cursor-pointer ${btnStyle}`}
                    >
                      <span>{ch}</span>
                      {selectedChoice && isRight && <CheckCircle2 className="h-5 w-5 text-emerald-500" />}
                      {selectedChoice && isPicked && !isRight && <XCircle className="h-5 w-5 text-rose-500" />}
                    </button>
                  );
                })}
              </div>

              {selectedChoice && (
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                  <button
                    onClick={() => speakGerman(qItem.fullDe, { rate: 0.85 })}
                    className="flex items-center gap-2 rounded-xl bg-indigo-500/15 px-4 py-2 text-xs font-bold text-indigo-500 cursor-pointer"
                  >
                    <Volume2 className="h-4 w-4" />
                    <span>আবার শুনুন ও জোরে বলুন</span>
                  </button>
                  <button
                    onClick={() => {
                      setSelectedChoice(null);
                      setQuizIdx((i) => (i + 1) % quizItems.length);
                    }}
                    className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-500 cursor-pointer"
                  >
                    <span>পরবর্তী প্রশ্ন</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB 2: Solo Shadowing Speaking Coach */}
      {subTab === 'shadow' && words[shadowIdx] && (
        <div className={`rounded-3xl border p-6 sm:p-8 text-center ${surface}`}>
          <span className="rounded-full bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-500">
            🗣️ বন্ধু ছাড়াই একা একা স্পিকিং প্র্যাকটিস (Shadowing Mode)
          </span>
          <p className={`mt-2 text-xs font-bn ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
            প্রথমে জার্মান উচ্চারণ মন দিয়ে শুনুন, তারপর ৩ সেকেন্ড বিরতিতে ঠিক একইভাবে জোরে বলুন!
          </p>

          <div className="my-6 flex flex-col items-center">
            <div className="h-40 w-56 overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700 bg-white shadow-sm">
              <VocabVisual
                word={words[shadowIdx]}
                alt={words[shadowIdx].word}
                className="h-full w-full object-cover"
              />
            </div>
            <h3 className="mt-4 text-3xl font-extrabold">{words[shadowIdx].word}</h3>
            <p className="font-bn mt-1 text-base font-bold text-emerald-500">
              {words[shadowIdx].bn}
            </p>
            {(() => {
              const s =
                words[shadowIdx].sentences.find((x) => x.level === targetLevel) ||
                words[shadowIdx].sentences[0];
              return s ? (
                <div className="mt-4 max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
                  <p className="text-base font-bold">[{s.level}] {s.de}</p>
                  <p className="font-bn mt-1 text-sm text-slate-500 dark:text-slate-400">{s.bn}</p>
                </div>
              ) : null;
            })()}
          </div>

          {shadowRunning && (
            <div
              className={`mx-auto mb-5 max-w-xs rounded-xl px-4 py-2 text-sm font-extrabold ${
                shadowPhase === 'LISTEN'
                  ? 'bg-indigo-500/15 text-indigo-500'
                  : 'bg-emerald-500/15 text-emerald-500 animate-pulse'
              }`}
            >
              {shadowPhase === 'LISTEN' ? '👂 মনোযোগ দিয়ে শুনুন...' : '🗣️ এখন জোরে বলুন!'}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3">
            {!shadowRunning ? (
              <button
                onClick={startShadowing}
                className="flex items-center gap-2 rounded-2xl bg-indigo-600 px-6 py-3 text-sm font-extrabold text-white shadow-lg hover:bg-indigo-500 cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>অটো স্পিকিং ড্রিল শুরু করুন ({shadowIdx + 1}/{words.length})</span>
              </button>
            ) : (
              <button
                onClick={stopShadowing}
                className="flex items-center gap-2 rounded-2xl bg-rose-600 px-6 py-3 text-sm font-extrabold text-white cursor-pointer"
              >
                <Square className="h-4 w-4 fill-current" />
                <span>থামান</span>
              </button>
            )}
            <button
              onClick={() => {
                stopShadowing();
                setShadowIdx((i) => (i + 1) % words.length);
              }}
              className={`rounded-2xl border px-4 py-3 text-xs font-bold cursor-pointer ${
                darkMode ? 'border-slate-700 bg-slate-800' : 'border-slate-200 bg-slate-50'
              }`}
            >
              পরবর্তী শব্দ →
            </button>
          </div>
        </div>
      )}

      {/* TAB 3: Free Sentence Making Practice */}
      {subTab === 'write' && writeWord && (
        <div className={`rounded-3xl border p-6 sm:p-8 ${surface}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-lg font-extrabold">নিজে জার্মান বাক্য তৈরি করুন</h3>
              <p className="font-bn text-xs text-slate-400">
                নিচের শব্দটি ব্যবহার করে নিজে একটি A1, A2 বা B2 বাক্য লিখুন এবং নমুনার সাথে মিলিয়ে দেখুন!
              </p>
            </div>
            <button
              onClick={() => {
                setWriteIdx((i) => (i + 1) % words.length);
                setStudentInput('');
                setCheckResult(null);
              }}
              className="rounded-xl bg-indigo-500/15 px-3 py-1.5 text-xs font-bold text-indigo-500 cursor-pointer"
            >
              নতুন শব্দ →
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-4 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
            <div className="h-20 w-28 shrink-0 overflow-hidden rounded-xl bg-white">
              <VocabVisual
                word={writeWord}
                alt={writeWord.word}
                className="h-full w-full object-cover"
              />
            </div>
            <div>
              <div className="text-xl font-extrabold">{writeWord.word}</div>
              <div className="font-bn text-sm font-bold text-emerald-500">
                {writeWord.bn} ({writeWord.en})
              </div>
              <div className="font-bn mt-1 text-xs text-amber-500">{writeWord.usage.memoryTipBn}</div>
            </div>
          </div>

          <textarea
            value={studentInput}
            onChange={(e) => setStudentInput(e.target.value)}
            rows={3}
            placeholder={`"${writeWord.word}" দিয়ে একটি জার্মান বাক্য লিখুন...`}
            className={`mt-4 w-full rounded-2xl border p-4 text-sm outline-none focus:border-indigo-500 ${
              darkMode ? 'border-slate-700 bg-slate-950 text-white' : 'border-slate-200 bg-slate-50'
            }`}
          />

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              onClick={() => speakGerman(studentInput, { rate: 0.9 })}
              disabled={!studentInput.trim()}
              className={`flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold disabled:opacity-40 cursor-pointer ${
                darkMode ? 'border-slate-700 bg-slate-800' : 'border-slate-200 bg-white'
              }`}
            >
              <Volume2 className="h-4 w-4 text-indigo-500" />
              <span>আমার বাক্যটি শুনুন</span>
            </button>

            <button
              onClick={handleCheckStudentSentence}
              disabled={checking || !studentInput.trim()}
              className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-500 disabled:opacity-40 cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              <span>
                {checking
                  ? 'যাচাই হচ্ছে...'
                  : geminiKey
                  ? 'AI শিক্ষক দিয়ে গ্রামার যাচাই করুন'
                  : 'AI শিক্ষক চালু করুন (ঐচ্ছিক Key)'}
              </span>
            </button>
          </div>

          {checkResult && (
            <div
              className={`mt-4 rounded-2xl border p-4 text-xs ${
                checkResult.isCorrect
                  ? 'border-emerald-500/40 bg-emerald-500/10'
                  : 'border-amber-500/40 bg-amber-500/10'
              }`}
            >
              <p className="font-bold text-sm">
                {checkResult.isCorrect ? '✅ চমৎকার! সঠিক বাক্য!' : '📝 আরেকটু উন্নত করা যায়:'}
              </p>
              <p className="mt-1 font-semibold">সঠিক রূপ: {checkResult.correctedDe}</p>
              <p className="font-bn mt-1 text-slate-600 dark:text-slate-300">{checkResult.feedbackBn}</p>
            </div>
          )}

          {/* Reference A1 / A2 / B2 models */}
          <div className="mt-5 space-y-2">
            <p className="text-xs font-bold text-slate-400">মিলিয়ে দেখার জন্য নমুনা বাক্য:</p>
            {writeWord.sentences.map((s, idx) => (
              <div
                key={idx}
                className={`rounded-xl border p-3 text-xs ${
                  darkMode ? 'border-slate-800 bg-slate-950/40' : 'border-slate-200 bg-slate-50'
                }`}
              >
                <span className="font-bold text-indigo-500">[{s.level}]</span> {s.de}
                <p className="font-bn mt-0.5 text-emerald-500">{s.bn}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
