import type { ExamRule } from './meta';
import type { Bank, DailyStat, Question } from '../types';

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

export function isBank(value: string | null | undefined): value is Bank {
  return value === 'A' || value === 'B' || value === 'C';
}

function randomInt(max: number): number {
  if (max <= 0) return 0;
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint32Array(1);
    const limit = Math.floor(0xffffffff / max) * max;
    let value = 0;
    do {
      crypto.getRandomValues(arr);
      value = arr[0];
    } while (value >= limit);
    return value % max;
  }
  return Math.floor(Math.random() * max);
}

/** Fisher–Yates shuffle; returns a new array. */
export function shuffle<T>(items: readonly T[]): T[] {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function sortedKeys(keys: readonly string[]): string[] {
  return keys.slice().sort();
}

/** Multiple-choice questions require an exact match with the answer key. */
export function isCorrect(question: Question, selected: readonly string[]): boolean {
  if (selected.length !== question.answers.length) return false;
  const a = sortedKeys(selected);
  const b = sortedKeys(question.answers);
  return a.every((key, index) => key === b[index]);
}

/**
 * Draw a mock exam paper: exact counts of single-choice and multiple-choice
 * questions sampled without replacement, then shuffled together.
 */
export function sampleExamRefs(questions: Question[], rule: ExamRule): number[] {
  const singles: number[] = [];
  const multiples: number[] = [];
  questions.forEach((q, index) => {
    if (q.type === 'single') singles.push(index);
    else multiples.push(index);
  });

  const pickedSingles = shuffle(singles).slice(0, rule.singles);
  const pickedMultiples = shuffle(multiples).slice(0, rule.multiples);

  // Defensive fallback in case a future bank has fewer questions than the rule asks for.
  if (pickedSingles.length < rule.singles) {
    const used = new Set(pickedSingles);
    for (const idx of shuffle(singles)) {
      if (pickedSingles.length >= rule.singles) break;
      if (!used.has(idx)) {
        pickedSingles.push(idx);
        used.add(idx);
      }
    }
  }
  if (pickedMultiples.length < rule.multiples) {
    const used = new Set(pickedMultiples);
    for (const idx of shuffle(multiples)) {
      if (pickedMultiples.length >= rule.multiples) break;
      if (!used.has(idx)) {
        pickedMultiples.push(idx);
        used.add(idx);
      }
    }
  }

  return shuffle([...pickedSingles, ...pickedMultiples]);
}

/** Format a countdown in ms as MM:SS (minutes may exceed 59). */
export function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/** Format elapsed seconds as M:SS or H:MM:SS. */
export function formatElapsed(totalSeconds: number): string {
  const sec = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatDurationCn(totalSeconds: number): string {
  const sec = Math.max(0, Math.round(totalSeconds));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (m <= 0) return `${s} 秒`;
  return `${m} 分 ${String(s).padStart(2, '0')} 秒`;
}

export function formatPercent(part: number, total: number): string {
  if (!total) return '—';
  return `${Math.round((part / total) * 100)}%`;
}

export function dateKey(ts: number = Date.now()): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function shiftDateKey(ts: number, offsetDays: number): string {
  const d = new Date(ts);
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays);
  return dateKey(d.getTime());
}

export function formatDate(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

export function formatDateShort(ts: number): string {
  const d = new Date(ts);
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

/** Human friendly timestamp: 今天 14:05 / 昨天 09:12 / 12月20日 / 2025年12月20日 */
export function formatRelative(ts: number, now: number = Date.now()): string {
  if (!ts) return '—';
  const target = new Date(ts);
  const nowDate = new Date(now);
  const time = `${String(target.getHours()).padStart(2, '0')}:${String(target.getMinutes()).padStart(2, '0')}`;
  if (dateKey(ts) === dateKey(now)) return `今天 ${time}`;
  if (dateKey(ts) === shiftDateKey(now, -1)) return `昨天 ${time}`;
  if (target.getFullYear() === nowDate.getFullYear()) return `${target.getMonth() + 1}月${target.getDate()}日`;
  return `${target.getFullYear()}年${target.getMonth() + 1}月${target.getDate()}日`;
}

export function weekdayShort(ts: number): string {
  return ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][new Date(ts).getDay()];
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function greeting(now: number = Date.now()): string {
  const hour = new Date(now).getHours();
  if (hour < 5) return '夜深了';
  if (hour < 11) return '早上好';
  if (hour < 13) return '中午好';
  if (hour < 18) return '下午好';
  return '晚上好';
}

export interface DayBucket {
  key: string;
  ts: number;
  weekday: string;
  label: string;
  total: number;
  correct: number;
  isToday: boolean;
}

/** Last `days` calendar days, oldest first. */
export function lastNDays(daily: Record<string, DailyStat>, days: number, now: number = Date.now()): DayBucket[] {
  const buckets: DayBucket[] = [];
  const today = dateKey(now);
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const ts = new Date(now);
    ts.setHours(12, 0, 0, 0);
    ts.setDate(ts.getDate() - offset);
    const key = dateKey(ts.getTime());
    const stat = daily[key];
    buckets.push({
      key,
      ts: ts.getTime(),
      weekday: weekdayShort(ts.getTime()),
      label: offset === 0 ? '今天' : offset === 1 ? '昨天' : weekdayShort(ts.getTime()),
      total: stat?.total ?? 0,
      correct: stat?.correct ?? 0,
      isToday: key === today
    });
  }
  return buckets;
}

/** Consecutive active days ending today (or yesterday if today has no activity yet). */
export function calcStreak(daily: Record<string, DailyStat>, now: number = Date.now()): number {
  let offset = daily[dateKey(now)]?.total ? 0 : -1;
  let streak = 0;
  while (streak < 3660) {
    const stat = daily[shiftDateKey(now, offset)];
    if (!stat || stat.total <= 0) break;
    streak += 1;
    offset -= 1;
  }
  return streak;
}
