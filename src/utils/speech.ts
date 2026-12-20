// German Text-to-Speech (de-DE) via browser Web Speech API

let cachedGermanVoice: SpeechSynthesisVoice | null = null;

function pickGermanVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  if (cachedGermanVoice && voices.some((v) => v.name === cachedGermanVoice?.name)) {
    return cachedGermanVoice;
  }
  const preferred =
    voices.find((v) => v.lang.toLowerCase() === 'de-de' && /google|microsoft|anna|katja|hedda|natural/i.test(v.name)) ||
    voices.find((v) => v.lang.toLowerCase() === 'de-de') ||
    voices.find((v) => v.lang.toLowerCase().startsWith('de')) ||
    null;
  cachedGermanVoice = preferred;
  return preferred;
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
  const cleanText = text.replace(/\|/g, '').trim();
  if (!cleanText) {
    options?.onEnd?.();
    return;
  }

  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(cleanText);
  utter.lang = 'de-DE';
  utter.rate = options?.rate ?? 0.95;
  utter.pitch = 1.0;

  const voice = pickGermanVoice();
  if (voice) utter.voice = voice;

  if (options?.onStart) utter.onstart = options.onStart;
  if (options?.onEnd) {
    utter.onend = options.onEnd;
    utter.onerror = options.onEnd;
  }
  window.speechSynthesis.speak(utter);
}

// Preload voices list in browsers where getVoices() is async
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  window.speechSynthesis.onvoiceschanged = () => {
    pickGermanVoice();
  };
}
