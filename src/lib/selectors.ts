import type { Bank, ExamAttempt, ExamSession, UserData } from '../types';
import { BANK_ORDER } from './meta';
import { calcStreak, dateKey, lastNDays, shiftDateKey, type DayBucket } from './utils';

export interface BankStats {
  practiced: number;
  attempts: number;
  correct: number;
  accuracy: number | null;
  wrongActive: number;
  wrongMastered: number;
  favorites: number;
  flags: number;
}

function belongsTo(qid: string, bank: Bank): boolean {
  return qid.startsWith(`${bank}:`);
}

export function getBankStats(data: UserData, bank: Bank): BankStats {
  let practiced = 0;
  let attempts = 0;
  let correct = 0;
  for (const [qid, stat] of Object.entries(data.records)) {
    if (!belongsTo(qid, bank)) continue;
    practiced += 1;
    attempts += stat.attempts;
    correct += stat.correct;
  }

  let wrongActive = 0;
  let wrongMastered = 0;
  for (const [qid, entry] of Object.entries(data.wrong)) {
    if (!belongsTo(qid, bank)) continue;
    if (entry.mastered) wrongMastered += 1;
    else wrongActive += 1;
  }

  let favorites = 0;
  for (const qid of Object.keys(data.favorites)) if (belongsTo(qid, bank)) favorites += 1;
  let flags = 0;
  for (const qid of Object.keys(data.flags)) if (belongsTo(qid, bank)) flags += 1;

  return {
    practiced,
    attempts,
    correct,
    accuracy: attempts > 0 ? correct / attempts : null,
    wrongActive,
    wrongMastered,
    favorites,
    flags
  };
}

export interface OverallStats {
  practiced: number;
  attempts: number;
  correct: number;
  accuracy: number | null;
  wrongActive: number;
  wrongMastered: number;
  favorites: number;
  flags: number;
  examCount: number;
  examPassed: number;
  streak: number;
}

export function getOverallStats(data: UserData, now: number = Date.now()): OverallStats {
  let attempts = 0;
  let correct = 0;
  for (const stat of Object.values(data.records)) {
    attempts += stat.attempts;
    correct += stat.correct;
  }
  let wrongActive = 0;
  let wrongMastered = 0;
  for (const entry of Object.values(data.wrong)) {
    if (entry.mastered) wrongMastered += 1;
    else wrongActive += 1;
  }
  return {
    practiced: Object.keys(data.records).length,
    attempts,
    correct,
    accuracy: attempts > 0 ? correct / attempts : null,
    wrongActive,
    wrongMastered,
    favorites: Object.keys(data.favorites).length,
    flags: Object.keys(data.flags).length,
    examCount: data.examHistory.length,
    examPassed: data.examHistory.filter((attempt) => attempt.passed).length,
    streak: calcStreak(data.daily, now)
  };
}

export interface BankExamStats {
  attempts: number;
  passed: number;
  best: ExamAttempt | null;
  bestPassed: boolean;
}

export function getBankExamStats(history: ExamAttempt[], bank: Bank): BankExamStats {
  const list = history.filter((attempt) => attempt.bank === bank);
  let best: ExamAttempt | null = null;
  for (const attempt of list) {
    if (!best || attempt.score > best.score) best = attempt;
  }
  return {
    attempts: list.length,
    passed: list.filter((attempt) => attempt.passed).length,
    best,
    bestPassed: list.some((attempt) => attempt.passed)
  };
}

export function getActiveExamSession(data: UserData, bank: Bank, now: number = Date.now()): ExamSession | null {
  const session = data.examSessions[bank];
  if (session && session.endAt > now) return session;
  return null;
}

export function getTodayStat(data: UserData, now: number = Date.now()): { total: number; correct: number } {
  return data.daily[dateKey(now)] ?? { total: 0, correct: 0 };
}

export function getWeek(data: UserData, now: number = Date.now()): DayBucket[] {
  return lastNDays(data.daily, 7, now);
}

export function getActiveWrongCount(data: UserData, bank: Bank | 'all' = 'all'): number {
  let count = 0;
  for (const [qid, entry] of Object.entries(data.wrong)) {
    if (entry.mastered) continue;
    if (bank === 'all' || belongsTo(qid, bank)) count += 1;
  }
  return count;
}

export { BANK_ORDER, shiftDateKey };
