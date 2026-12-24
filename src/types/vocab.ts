export type Level = 'A1' | 'A2' | 'B1';
export type SearchLevel = Level | 'OG' | 'EX';
export type SentenceLevel = 'A1' | 'A2' | 'B1' | 'B2';
export type StudyMode = 'study' | 'obst_gemuese' | 'extra_vocab' | 'flashcards' | 'speaking' | 'progress';

export interface SpriteInfo {
  url: string;
  col: number;
  row: number;
  cols: number;
  rows: number;
}

export interface VocabSentence {
  level: SentenceLevel;
  source: 'pdf' | 'study';
  de: string;
  en: string;
  bn: string;
}

export interface VocabUsage {
  situationBn: string;
  memoryTipBn: string;
  speakingPrompt: string;
}

export interface VocabWord {
  id: string;
  level: Level;
  day: number;
  num: number;
  word: string;
  bare: string;
  article: 'der' | 'die' | 'das' | '';
  pos: 'noun' | 'verb' | 'adj' | 'phrase';
  plural: string;
  conj: string;
  en: string;
  bn: string;
  image: string;
  sprite?: SpriteInfo;
  sentences: VocabSentence[];
  usage: VocabUsage;
  // Optional metadata for Obst & Gemüse cards
  section?: 'Obst' | 'Gemüse';
  category?: string;
  region?: string;
  emoji?: string;
}

export interface ObstGemueseData {
  title: string;
  count: number;
  obstCount: number;
  gemueseCount: number;
  categories: {
    Obst: string[];
    Gemüse: string[];
  };
  words: VocabWord[];
}

export interface DayData {
  level: Level;
  day: number;
  chapter: string;
  count: number;
  words: VocabWord[];
}

export interface DayMeta {
  day: number;
  chapter: string;
  count: number;
}

export interface ExtraIndexMeta {
  days: DayMeta[];
  totalWords: number;
}

export interface ExtraDayData {
  level: 'EX';
  day: number;
  chapter: string;
  count: number;
  words: VocabWord[];
}

export interface IndexMeta {
  levels: Record<Level, DayMeta[]>;
  totalWords: number;
}

export interface SearchEntry {
  id: string;
  l: SearchLevel;
  d: number;
  w: string;
  e: string;
  b: string;
}

export interface UserProgress {
  mastered: Record<string, boolean>;
  review: Record<string, boolean>;
  notes: Record<string, string>;
  streakDays: number;
  lastStudyDate: string;
}
