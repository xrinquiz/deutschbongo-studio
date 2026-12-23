// Strict German Text-to-Speech (de-DE)
// Uses native browser de-DE voice when present; otherwise streams genuine de-DE audio via /api/tts
// so it NEVER falls back to an English voice on Windows/Linux/mobile devices.

let cachedGermanVoice: SpeechSynthesisVoice | null = null;
let currentAudio: HTMLAudioElement | null = null;
let playbackToken = 0;

function pickGermanVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  if (
    cachedGermanVoice &&
    voices.some((v) => v.name === cachedGermanVoice?.name && v.lang.toLowerCase().startsWith('de'))
  ) {
    return cachedGermanVoice;
  }

  const deVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('de'));
  if (!deVoices.length) {
    cachedGermanVoice = null;
    return null;
  }

  const preferred =
    deVoices.find(
      (v) =>
        v.lang.toLowerCase() === 'de-de' &&
        /google|microsoft|katja|conrad|hedda|stefan|anna|natural|online/i.test(v.name)
    ) ||
    deVoices.find((v) => v.lang.toLowerCase() === 'de-de') ||
    deVoices[0];

  cachedGermanVoice = preferred;
  return preferred;
}

export function getGermanVoiceInfo(): { available: boolean; name: string } {
  const voice = pickGermanVoice();
  if (voice) return { available: true, name: `${voice.name} (${voice.lang})` };
  return { available: true, name: 'Deutsch Cloud (de-DE)' };
}

export function normalizeGermanForSpeech(text: string): string {
  let s = text
    // Remove separable verb bar: rauf|fahren -> rauffahren
    .replace(/\|/g, '')
    // Remove grammar/conjugation parentheticals: (er fährt rauf...), (von + D.), (Pl.), (ugs.)
    .replace(/\s*\([^)]*(?:Pl\.|Sg\.|Plural:|ugs\.|Akkusativ|Dativ|Genitiv|\+\s*[ADG]\.|er |sie |es |hat |ist )[^)]*\)/gi, '')
    // Expand common German dictionary abbreviations
    .replace(/\bjmdn\./gi, 'jemanden')
    .replace(/\bjmdm\./gi, 'jemandem')
    .replace(/\betw\./gi, 'etwas')
    // Natural German reading for dual-article / slash forms
    .replace(/\b(der|die|das)\/(der|die|das)\b/gi, (_, a, b) => `${a} oder ${b}`)
    .replace(/-\//g, ' oder ')
    .replace(/\s*\/\s*/g, ', ')
    .replace(/\.\.\./g, ', ')
    .replace(/\s+/g, ' ')
    .trim();

  // If a full entry is ALL CAPS (safety guard), convert words cleanly
  if (s.length > 3 && s === s.toUpperCase() && /[A-ZÄÖÜ]/.test(s)) {
    s = s.toLowerCase();
  }
  return s;
}

export function stopSpeaking(): void {
  playbackToken += 1;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  if (currentAudio) {
    try {
      currentAudio.pause();
      currentAudio.currentTime = 0;
    } catch {
      // ignore
    }
    currentAudio = null;
  }
}

function playViaCloudGermanTts(
  cleanText: string,
  rate: number,
  token: number,
  options?: { onStart?: () => void; onEnd?: () => void }
): void {
  try {
    if (playbackToken !== token) return;
    const url = `/api/tts?text=${encodeURIComponent(cleanText)}`;
    const audio = new Audio(url);
    audio.playbackRate = Math.max(0.65, Math.min(1.25, rate));
    currentAudio = audio;

    audio.onplay = () => {
      if (playbackToken === token) options?.onStart?.();
    };
    audio.onended = () => {
      if (currentAudio === audio) currentAudio = null;
      if (playbackToken === token) options?.onEnd?.();
    };
    audio.onerror = () => {
      if (currentAudio === audio) currentAudio = null;
      if (playbackToken === token) options?.onEnd?.();
    };

    const p = audio.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        if (currentAudio === audio) currentAudio = null;
        if (playbackToken === token) options?.onEnd?.();
      });
    }
  } catch {
    if (playbackToken === token) options?.onEnd?.();
  }
}

export function speakGerman(
  text: string,
  options?: { rate?: number; onEnd?: () => void; onStart?: () => void }
): void {
  if (typeof window === 'undefined') {
    options?.onEnd?.();
    return;
  }

  const cleanText = normalizeGermanForSpeech(text);
  if (!cleanText) {
    options?.onEnd?.();
    return;
  }

  stopSpeaking();
  const token = playbackToken;
  const rate = options?.rate ?? 0.94;

  const dispatch = () => {
    if (playbackToken !== token) return;
    const deVoice = pickGermanVoice();
    if (deVoice && 'speechSynthesis' in window) {
      const utter = new SpeechSynthesisUtterance(cleanText);
      utter.voice = deVoice;
      utter.lang = deVoice.lang || 'de-DE';
      utter.rate = rate;
      utter.pitch = 1.0;

      if (options?.onStart) {
        utter.onstart = () => {
          if (playbackToken === token) options.onStart?.();
        };
      }
      if (options?.onEnd) {
        utter.onend = () => {
          if (playbackToken === token) options.onEnd?.();
        };
        utter.onerror = () => {
          if (playbackToken === token) options.onEnd?.();
        };
      }
      window.speechSynthesis.speak(utter);
      return;
    }

    // No native German voice installed on this OS/browser -> use authentic de-DE MP3 stream!
    playViaCloudGermanTts(cleanText, rate, token, options);
  };

  if ('speechSynthesis' in window && window.speechSynthesis.getVoices().length === 0) {
    let settled = false;
    const finishWait = () => {
      if (settled) return;
      settled = true;
      dispatch();
    };
    const prevHandler = window.speechSynthesis.onvoiceschanged;
    window.speechSynthesis.onvoiceschanged = (ev) => {
      if (typeof prevHandler === 'function') prevHandler.call(window.speechSynthesis, ev);
      pickGermanVoice();
      finishWait();
    };
    window.setTimeout(finishWait, 200);
    return;
  }

  dispatch();
}

// Preload voices list in browsers where getVoices() is async
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  pickGermanVoice();
  window.speechSynthesis.onvoiceschanged = () => {
    pickGermanVoice();
  };
}
