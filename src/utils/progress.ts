import { UserProgress } from '../types/vocab';

const PROGRESS_KEY = 'deutschbongo_progress_v1';
const THEME_KEY = 'deutschbongo_theme_v1';
const GEMINI_KEY = 'deutschbongo_gemini_key_v1';

const DEFAULT_PROGRESS: UserProgress = {
  mastered: {},
  review: {},
  notes: {},
  streakDays: 1,
  lastStudyDate: new Date().toISOString().slice(0, 10),
};

export function loadProgress(): UserProgress {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS };
    const parsed = JSON.parse(raw) as Partial<UserProgress>;
    const today = new Date().toISOString().slice(0, 10);
    let streak = parsed.streakDays || 1;
    const last = parsed.lastStudyDate || today;
    if (last !== today) {
      const diffMs = new Date(today).getTime() - new Date(last).getTime();
      const diffDays = Math.round(diffMs / 86400000);
      if (diffDays === 1) streak += 1;
      else if (diffDays > 1) streak = 1;
    }
    return {
      mastered: parsed.mastered || {},
      review: parsed.review || {},
      notes: parsed.notes || {},
      streakDays: streak,
      lastStudyDate: today,
    };
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

export function saveProgress(progress: UserProgress): void {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // ignore quota issues
  }
}

export function loadTheme(): 'light' | 'dark' {
  try {
    return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function saveTheme(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
}

export function loadGeminiKey(): string {
  try {
    return localStorage.getItem(GEMINI_KEY) || '';
  } catch {
    return '';
  }
}

export function saveGeminiKey(key: string): void {
  try {
    if (key.trim()) localStorage.setItem(GEMINI_KEY, key.trim());
    else localStorage.removeItem(GEMINI_KEY);
  } catch {
    // ignore
  }
}
