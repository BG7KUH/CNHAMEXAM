export type Bank = 'A' | 'B' | 'C';

export type QuestionType = 'single' | 'multiple';

export interface QuestionOption {
  key: string;
  text: string;
}

/** Normalized question stored in src/data/{A,B,C}.json */
export interface RawQuestion {
  id: string;
  j: string;
  p: string;
  topic: number;
  type: QuestionType;
  question: string;
  options: QuestionOption[];
  answers: string[];
  image: string | null;
  explanation: string;
  mnemonic: string;
}

/** Question hydrated with its bank and globally unique id (`bank:sourceId`). */
export interface Question extends RawQuestion {
  bank: Bank;
  qid: string;
}

export type PracticeMode = 'sequential' | 'random';
export type ReviewKind = 'wrong' | 'favorites' | 'flagged';
export type BankFilter = 'all' | Bank;

export interface Profile {
  id: string;
  nickname: string;
  createdAt: number;
}

export interface QuestionStat {
  attempts: number;
  correct: number;
  lastCorrect: boolean | null;
  lastAt: number;
}

export interface WrongEntry {
  count: number;
  streak: number;
  mastered: boolean;
  addedAt: number;
  lastAt: number;
  masteredAt?: number;
}

export interface DailyStat {
  total: number;
  correct: number;
}

export interface ExamAttempt {
  id: string;
  bank: Bank;
  score: number;
  total: number;
  passLine: number;
  passed: boolean;
  correct: number;
  wrong: number;
  unanswered: number;
  durationSec: number;
  startedAt: number;
  finishedAt: number;
}

export interface PracticeAnswer {
  selected: string[];
  submitted: boolean;
  correct: boolean;
}

export interface PracticeSession {
  bank: Bank;
  mode: PracticeMode;
  /** Indices into the bank's question array, in the order shown to the user. */
  order: number[];
  index: number;
  /** Keyed by position in `order`. */
  answers: Record<number, PracticeAnswer>;
  startedAt: number;
  updatedAt: number;
}

export interface ExamSession {
  bank: Bank;
  /** Indices into the bank's question array — the sampled exam paper. */
  refs: number[];
  index: number;
  /** Keyed by position in `refs`. */
  answers: Record<number, string[]>;
  /** Keyed by position in `refs`. */
  flagged: Record<number, boolean>;
  startedAt: number;
  endAt: number;
  updatedAt: number;
}

export interface UserSettings {
  autoNext: boolean;
}

export interface UserData {
  version: number;
  records: Record<string, QuestionStat>;
  wrong: Record<string, WrongEntry>;
  favorites: Record<string, number>;
  flags: Record<string, number>;
  daily: Record<string, DailyStat>;
  examHistory: ExamAttempt[];
  practiceSessions: Partial<Record<Bank, PracticeSession>>;
  examSessions: Partial<Record<Bank, ExamSession>>;
  settings: UserSettings;
}

export interface StoreState {
  profile: Profile;
  data: UserData;
}

/** Immutable snapshot of a finished exam, used for the result / review screen. */
export interface ExamResultSnapshot {
  bank: Bank;
  /** Indices into the bank's question array. */
  refs: number[];
  answers: Record<number, string[]>;
  flagged: Record<number, boolean>;
  startedAt: number;
  endAt: number;
  finishedAt: number;
  autoSubmitted: boolean;
  attempt: ExamAttempt;
}

export interface BackupFile {
  app: 'huotui-shangan';
  version: number;
  exportedAt: string;
  profile: Profile;
  data: UserData;
}
