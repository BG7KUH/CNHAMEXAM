import type {
  BackupFile,
  Bank,
  DailyStat,
  ExamAttempt,
  ExamSession,
  PracticeAnswer,
  PracticeSession,
  Profile,
  QuestionStat,
  UserData,
  UserSettings,
  WrongEntry
} from '../types';

const PROFILE_KEY = 'huotui:profile:v1';
const DATA_PREFIX = 'huotui:data:v1:';
const LEGACY_PROFILE_KEY = 'ham73:profile:v1';
const LEGACY_DATA_PREFIX = 'ham73:data:v1:';
const BACKUP_APP = 'huotui-shangan' as const;
const LEGACY_BACKUP_APP = '73Pass';
const DATA_VERSION = 1;
const ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomChars(count: number): string {
  let out = '';
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const buf = new Uint8Array(count);
    crypto.getRandomValues(buf);
    for (let i = 0; i < count; i += 1) out += ID_ALPHABET[buf[i] % ID_ALPHABET.length];
    return out;
  }
  for (let i = 0; i < count; i += 1) out += ID_ALPHABET[Math.floor(Math.random() * ID_ALPHABET.length)];
  return out;
}

export function isValidProfileId(value: unknown): value is string {
  return typeof value === 'string' && /^HAM-[A-Z0-9]{4,10}$/.test(value);
}

export function createProfile(): Profile {
  const id = `HAM-${randomChars(6)}`;
  return { id, nickname: `火腿_${id.slice(-4)}`, createdAt: Date.now() };
}

export function sanitizeNickname(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.replace(/\s+/g, ' ').trim().slice(0, 16);
  return trimmed || fallback;
}

export function emptyData(): UserData {
  return {
    version: DATA_VERSION,
    records: {},
    wrong: {},
    favorites: {},
    flags: {},
    daily: {},
    examHistory: [],
    practiceSessions: {},
    examSessions: {},
    settings: { autoNext: false }
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function num(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function isBankValue(value: unknown): value is Bank {
  return value === 'A' || value === 'B' || value === 'C';
}

function sanitizeStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((x): x is string => typeof x === 'string') : [];
}

function sanitizePracticeSession(value: unknown): PracticeSession | null {
  if (!isRecord(value) || !isBankValue(value.bank) || !Array.isArray(value.order)) return null;
  if (value.mode !== 'sequential' && value.mode !== 'random') return null;
  const order = value.order.filter((x): x is number => typeof x === 'number' && Number.isInteger(x) && x >= 0);
  if (order.length === 0 || order.length !== value.order.length) return null;
  const index = Math.min(order.length - 1, Math.max(0, Math.floor(num(value.index))));
  const answers: Record<number, PracticeAnswer> = {};
  if (isRecord(value.answers)) {
    for (const [key, raw] of Object.entries(value.answers)) {
      const pos = Number(key);
      if (!Number.isInteger(pos) || pos < 0 || pos >= order.length || !isRecord(raw)) continue;
      if (raw.submitted !== true) continue;
      answers[pos] = {
        selected: sanitizeStringArray(raw.selected),
        submitted: true,
        correct: raw.correct === true
      };
    }
  }
  return {
    bank: value.bank,
    mode: value.mode,
    order,
    index,
    answers,
    startedAt: num(value.startedAt, Date.now()),
    updatedAt: num(value.updatedAt, Date.now())
  };
}

function sanitizeExamSession(value: unknown): ExamSession | null {
  if (!isRecord(value) || !isBankValue(value.bank) || !Array.isArray(value.refs)) return null;
  const refs = value.refs.filter((x): x is number => typeof x === 'number' && Number.isInteger(x) && x >= 0);
  if (refs.length === 0 || refs.length !== value.refs.length) return null;
  const index = Math.min(refs.length - 1, Math.max(0, Math.floor(num(value.index))));
  const answers: Record<number, string[]> = {};
  if (isRecord(value.answers)) {
    for (const [key, raw] of Object.entries(value.answers)) {
      const pos = Number(key);
      if (!Number.isInteger(pos) || pos < 0 || pos >= refs.length) continue;
      const arr = sanitizeStringArray(raw);
      if (arr.length > 0) answers[pos] = arr;
    }
  }
  const flagged: Record<number, boolean> = {};
  if (isRecord(value.flagged)) {
    for (const [key, raw] of Object.entries(value.flagged)) {
      const pos = Number(key);
      if (Number.isInteger(pos) && pos >= 0 && pos < refs.length && raw === true) flagged[pos] = true;
    }
  }
  return {
    bank: value.bank,
    refs,
    index,
    answers,
    flagged,
    startedAt: num(value.startedAt, Date.now()),
    endAt: num(value.endAt, 0),
    updatedAt: num(value.updatedAt, Date.now())
  };
}

function sanitizeExamAttempt(value: unknown): ExamAttempt | null {
  if (!isRecord(value) || !isBankValue(value.bank)) return null;
  const total = Math.max(0, Math.floor(num(value.total)));
  if (total <= 0) return null;
  const score = Math.max(0, Math.min(total, Math.floor(num(value.score))));
  return {
    id: typeof value.id === 'string' && value.id ? value.id : `EX-${Math.floor(num(value.finishedAt))}-${value.bank}`,
    bank: value.bank,
    score,
    total,
    passLine: Math.max(0, Math.floor(num(value.passLine))),
    passed: value.passed === true,
    correct: Math.max(0, Math.floor(num(value.correct, score))),
    wrong: Math.max(0, Math.floor(num(value.wrong))),
    unanswered: Math.max(0, Math.floor(num(value.unanswered))),
    durationSec: Math.max(0, Math.floor(num(value.durationSec))),
    startedAt: num(value.startedAt),
    finishedAt: num(value.finishedAt)
  };
}

export function sanitizeData(input: unknown): UserData {
  const base = emptyData();
  if (!isRecord(input)) return base;

  const records: Record<string, QuestionStat> = {};
  if (isRecord(input.records)) {
    for (const [qid, raw] of Object.entries(input.records)) {
      if (!isRecord(raw)) continue;
      const attempts = Math.max(0, Math.floor(num(raw.attempts)));
      if (attempts <= 0) continue;
      records[qid] = {
        attempts,
        correct: Math.max(0, Math.min(attempts, Math.floor(num(raw.correct)))),
        lastCorrect: typeof raw.lastCorrect === 'boolean' ? raw.lastCorrect : null,
        lastAt: num(raw.lastAt)
      };
    }
  }

  const wrong: Record<string, WrongEntry> = {};
  if (isRecord(input.wrong)) {
    for (const [qid, raw] of Object.entries(input.wrong)) {
      if (!isRecord(raw)) continue;
      const count = Math.max(0, Math.floor(num(raw.count)));
      if (count <= 0) continue;
      const mastered = raw.mastered === true;
      wrong[qid] = {
        count,
        streak: Math.max(0, Math.min(2, Math.floor(num(raw.streak)))),
        mastered,
        addedAt: num(raw.addedAt, num(raw.lastAt)),
        lastAt: num(raw.lastAt, num(raw.addedAt)),
        ...(mastered ? { masteredAt: num(raw.masteredAt, num(raw.lastAt)) } : {})
      };
    }
  }

  const numberMap = (mapInput: unknown): Record<string, number> => {
    const out: Record<string, number> = {};
    if (isRecord(mapInput)) {
      for (const [qid, raw] of Object.entries(mapInput)) {
        if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) out[qid] = raw;
      }
    }
    return out;
  };

  const daily: Record<string, DailyStat> = {};
  if (isRecord(input.daily)) {
    for (const [key, raw] of Object.entries(input.daily)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || !isRecord(raw)) continue;
      const total = Math.max(0, Math.floor(num(raw.total)));
      if (total <= 0) continue;
      daily[key] = { total, correct: Math.max(0, Math.min(total, Math.floor(num(raw.correct)))) };
    }
  }

  const examHistory: ExamAttempt[] = [];
  if (Array.isArray(input.examHistory)) {
    for (const raw of input.examHistory) {
      const attempt = sanitizeExamAttempt(raw);
      if (attempt) examHistory.push(attempt);
      if (examHistory.length >= 50) break;
    }
  }

  const practiceSessions: Partial<Record<Bank, PracticeSession>> = {};
  if (isRecord(input.practiceSessions)) {
    for (const bank of ['A', 'B', 'C'] as Bank[]) {
      const session = sanitizePracticeSession(input.practiceSessions[bank]);
      if (session && session.bank === bank) practiceSessions[bank] = session;
    }
  }

  const examSessions: Partial<Record<Bank, ExamSession>> = {};
  if (isRecord(input.examSessions)) {
    for (const bank of ['A', 'B', 'C'] as Bank[]) {
      const session = sanitizeExamSession(input.examSessions[bank]);
      if (session && session.bank === bank) examSessions[bank] = session;
    }
  }

  const settings: UserSettings = {
    autoNext: isRecord(input.settings) && input.settings.autoNext === true
  };

  return {
    version: DATA_VERSION,
    records,
    wrong,
    favorites: numberMap(input.favorites),
    flags: numberMap(input.flags),
    daily,
    examHistory,
    practiceSessions,
    examSessions,
    settings
  };
}

function dataKey(profileId: string): string {
  return `${DATA_PREFIX}${profileId}`;
}

export function loadProfile(): Profile {
  try {
    const raw = window.localStorage.getItem(PROFILE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (isRecord(parsed) && isValidProfileId(parsed.id)) {
        return {
          id: parsed.id,
          nickname: sanitizeNickname(parsed.nickname, `火腿_${parsed.id.slice(-4)}`),
          createdAt: num(parsed.createdAt, Date.now())
        };
      }
    }
    // One-time migration from the previous storage namespace (ham73:*) so early test data survives the rename.
    const legacyRaw = window.localStorage.getItem(LEGACY_PROFILE_KEY);
    if (legacyRaw) {
      const legacy: unknown = JSON.parse(legacyRaw);
      if (isRecord(legacy) && isValidProfileId(legacy.id)) {
        const migrated: Profile = {
          id: legacy.id,
          nickname: sanitizeNickname(legacy.nickname, `火腿_${legacy.id.slice(-4)}`),
          createdAt: num(legacy.createdAt, Date.now())
        };
        const legacyData = window.localStorage.getItem(`${LEGACY_DATA_PREFIX}${migrated.id}`);
        if (legacyData) window.localStorage.setItem(dataKey(migrated.id), legacyData);
        saveProfile(migrated);
        return migrated;
      }
    }
  } catch {
    // Corrupted storage falls through to a fresh local profile.
  }
  const profile = createProfile();
  saveProfile(profile);
  return profile;
}

export function saveProfile(profile: Profile): void {
  try {
    window.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Storage may be unavailable (private mode / quota); the app keeps working in memory.
  }
}

export function loadData(profileId: string): UserData {
  try {
    const raw = window.localStorage.getItem(dataKey(profileId));
    if (raw) return sanitizeData(JSON.parse(raw) as unknown);
  } catch {
    // ignore and start clean
  }
  return emptyData();
}

export function saveData(profileId: string, data: UserData): void {
  try {
    window.localStorage.setItem(dataKey(profileId), JSON.stringify(data));
  } catch {
    // Quota or privacy-mode failures are non-fatal for the current session.
  }
}

export function buildBackup(profile: Profile, data: UserData): BackupFile {
  return {
    app: BACKUP_APP,
    version: DATA_VERSION,
    exportedAt: new Date().toISOString(),
    profile,
    data
  };
}

export interface ParsedBackup {
  profile: Profile;
  data: UserData;
  exportedAt: string;
}

/** Validate and sanitize an imported backup file. Throws an Error with a user-facing message. */
export function parseBackup(text: string): ParsedBackup {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('文件不是有效的 JSON 备份。');
  }
  if (
    !isRecord(parsed) ||
    (parsed.app !== BACKUP_APP && parsed.app !== LEGACY_BACKUP_APP) ||
    parsed.version !== DATA_VERSION
  ) {
    throw new Error('这不是火腿上岸的 v1 备份文件。');
  }
  const rawProfile = parsed.profile;
  if (!isRecord(rawProfile) || !isValidProfileId(rawProfile.id)) {
    throw new Error('备份中的本地档案编号无效。');
  }
  const profile: Profile = {
    id: rawProfile.id,
    nickname: sanitizeNickname(rawProfile.nickname, `火腿_${rawProfile.id.slice(-4)}`),
    createdAt: num(rawProfile.createdAt, Date.now())
  };
  return {
    profile,
    data: sanitizeData(parsed.data),
    exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : ''
  };
}
