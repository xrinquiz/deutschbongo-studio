// Strict German Text-to-Speech (de-DE) via browser Web Speech API

let cachedGermanVoice: SpeechSynthesisVoice | null = null;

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
  return { available: false, name: 'de-DE (Default)' };
}

function normalizeGermanForSpeech(text: string): string {
  return text
    .replace(/\|/g, '')
    .replace(/\s*\([^)]*(?:Pl\.|Plural:|er |sie |es |hat |ist )[^)]*\)/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function speakGerman(
  text: string,
  options?: { rate?: number; onEnd?: () => void; onStart?: () => void }
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    options?.onEnd?.();
    return;
  }

  const cleanText = normalizeGermanForSpeech(text);
  if (!cleanText) {
    options?.onEnd?.();
    return;
  }

  const dispatchUtterance = () => {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(cleanText);
    utter.lang = 'de-DE';
    utter.rate = options?.rate ?? 0.94;
    utter.pitch = 1.0;

    // Strictly bind ONLY a German voice (never an English fallback voice)
    const voice = pickGermanVoice();
    if (voice) {
      utter.voice = voice;
      utter.lang = voice.lang || 'de-DE';
    }

    if (options?.onStart) utter.onstart = options.onStart;
    if (options?.onEnd) {
      utter.onend = options.onEnd;
      utter.onerror = options.onEnd;
    }
    window.speechSynthesis.speak(utter);
  };

  // If browser voices haven't populated yet, wait briefly for voiceschanged before speaking
  const voices = window.speechSynthesis.getVoices();
  if (voices.length === 0) {
    let fired = false;
    const finishWait = () => {
      if (fired) return;
      fired = true;
      dispatchUtterance();
    };
    const prevHandler = window.speechSynthesis.onvoiceschanged;
    window.speechSynthesis.onvoiceschanged = (ev) => {
      if (typeof prevHandler === 'function') prevHandler.call(window.speechSynthesis, ev);
      pickGermanVoice();
      finishWait();
    };
    window.setTimeout(finishWait, 220);
    return;
  }

  dispatchUtterance();
}

// Preload voices list in browsers where getVoices() is async
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  pickGermanVoice();
  window.speechSynthesis.onvoiceschanged = () => {
    pickGermanVoice();
  };
}
