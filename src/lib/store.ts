import { useSyncExternalStore } from 'react';
import type {
  Bank,
  ExamAttempt,
  ExamSession,
  PracticeAnswer,
  PracticeMode,
  PracticeSession,
  Profile,
  Question,
  StoreState,
  UserData
} from '../types';
import { BANK_META } from './meta';
import {
  emptyData,
  loadData,
  loadProfile,
  saveData,
  saveProfile
} from './storage';
import { dateKey, isCorrect, shuffle } from './utils';

function createInitialState(): StoreState {
  const profile = loadProfile();
  return { profile, data: loadData(profile.id) };
}

let state: StoreState = createInitialState();
const listeners = new Set<() => void>();

function emit(): void {
  listeners.forEach((listener) => listener());
}

function persist(next: StoreState): void {
  saveProfile(next.profile);
  saveData(next.profile.id, next.data);
}

function commit(updater: (previous: StoreState) => StoreState): void {
  const next = updater(state);
  if (next === state) return;
  state = next;
  persist(next);
  emit();
}

export const store = {
  getState: (): StoreState => state,
  subscribe: (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }
};

export function useStore(): StoreState {
  return useSyncExternalStore(store.subscribe, store.getState, store.getState);
}

/**
 * Record one submitted answer: question statistics, daily activity and the
 * wrong-question book. Two consecutive correct answers mark a wrong question
 * as mastered; a later wrong answer moves it back to "to review".
 */
function applyAttempt(data: UserData, qid: string, correct: boolean, now: number): UserData {
  const previous = data.records[qid];
  const record = {
    attempts: (previous?.attempts ?? 0) + 1,
    correct: (previous?.correct ?? 0) + (correct ? 1 : 0),
    lastCorrect: correct,
    lastAt: now
  };
  const records = { ...data.records, [qid]: record };

  const day = dateKey(now);
  const dayBefore = data.daily[day];
  const daily = {
    ...data.daily,
    [day]: {
      total: (dayBefore?.total ?? 0) + 1,
      correct: (dayBefore?.correct ?? 0) + (correct ? 1 : 0)
    }
  };

  let wrong = data.wrong;
  const existing = data.wrong[qid];
  if (!correct) {
    wrong = {
      ...data.wrong,
      [qid]: {
        count: (existing?.count ?? 0) + 1,
        streak: 0,
        mastered: false,
        addedAt: existing?.addedAt ?? now,
        lastAt: now
      }
    };
  } else if (existing && !existing.mastered) {
    const streak = existing.streak + 1;
    wrong = {
      ...data.wrong,
      [qid]:
        streak >= 2
          ? { ...existing, streak: 2, mastered: true, masteredAt: now, lastAt: now }
          : { ...existing, streak, lastAt: now }
    };
  }

  return { ...data, records, daily, wrong };
}

// ---------------------------------------------------------------------------
// Practice sessions
// ---------------------------------------------------------------------------

export function startPracticeSession(bank: Bank, mode: PracticeMode, total: number): void {
  const now = Date.now();
  const sequential = Array.from({ length: total }, (_, index) => index);
  const order = mode === 'random' ? shuffle(sequential) : sequential;
  const session: PracticeSession = {
    bank,
    mode,
    order,
    index: 0,
    answers: {},
    startedAt: now,
    updatedAt: now
  };
  commit((previous) => ({
    ...previous,
    data: {
      ...previous.data,
      practiceSessions: { ...previous.data.practiceSessions, [bank]: session }
    }
  }));
}

export function submitPracticeAnswer(bank: Bank, question: Question, selected: string[], correct: boolean): void {
  const now = Date.now();
  commit((previous) => {
    const session = previous.data.practiceSessions[bank];
    if (!session) return previous;
    const position = session.index;
    if (session.answers[position]?.submitted) return previous;
    const answer: PracticeAnswer = { selected: [...selected], submitted: true, correct };
    const nextSession: PracticeSession = {
      ...session,
      answers: { ...session.answers, [position]: answer },
      updatedAt: now
    };
    return {
      ...previous,
      data: applyAttempt(
        {
          ...previous.data,
          practiceSessions: { ...previous.data.practiceSessions, [bank]: nextSession }
        },
        question.qid,
        correct,
        now
      )
    };
  });
}

export function setPracticeIndex(bank: Bank, index: number): void {
  commit((previous) => {
    const session = previous.data.practiceSessions[bank];
    if (!session) return previous;
    const nextIndex = Math.min(session.order.length - 1, Math.max(0, index));
    if (nextIndex === session.index) return previous;
    return {
      ...previous,
      data: {
        ...previous.data,
        practiceSessions: {
          ...previous.data.practiceSessions,
          [bank]: { ...session, index: nextIndex, updatedAt: Date.now() }
        }
      }
    };
  });
}

export function clearPracticeSession(bank: Bank): void {
  commit((previous) => {
    if (!previous.data.practiceSessions[bank]) return previous;
    const practiceSessions = { ...previous.data.practiceSessions };
    delete practiceSessions[bank];
    return { ...previous, data: { ...previous.data, practiceSessions } };
  });
}

// ---------------------------------------------------------------------------
// Exam sessions
// ---------------------------------------------------------------------------

export function startExamSession(bank: Bank, refs: number[], minutes: number): void {
  const now = Date.now();
  const session: ExamSession = {
    bank,
    refs,
    index: 0,
    answers: {},
    flagged: {},
    startedAt: now,
    endAt: now + minutes * 60 * 1000,
    updatedAt: now
  };
  commit((previous) => ({
    ...previous,
    data: {
      ...previous.data,
      examSessions: { ...previous.data.examSessions, [bank]: session }
    }
  }));
}

export function setExamIndex(bank: Bank, index: number): void {
  commit((previous) => {
    const session = previous.data.examSessions[bank];
    if (!session) return previous;
    const nextIndex = Math.min(session.refs.length - 1, Math.max(0, index));
    if (nextIndex === session.index) return previous;
    return {
      ...previous,
      data: {
        ...previous.data,
        examSessions: {
          ...previous.data.examSessions,
          [bank]: { ...session, index: nextIndex, updatedAt: Date.now() }
        }
      }
    };
  });
}

export function setExamAnswer(bank: Bank, position: number, selected: string[] | null): void {
  commit((previous) => {
    const session = previous.data.examSessions[bank];
    if (!session) return previous;
    const answers = { ...session.answers };
    if (!selected || selected.length === 0) delete answers[position];
    else answers[position] = [...selected];
    return {
      ...previous,
      data: {
        ...previous.data,
        examSessions: {
          ...previous.data.examSessions,
          [bank]: { ...session, answers, updatedAt: Date.now() }
        }
      }
    };
  });
}

export function toggleExamFlag(bank: Bank, position: number): void {
  commit((previous) => {
    const session = previous.data.examSessions[bank];
    if (!session) return previous;
    const flagged = { ...session.flagged };
    if (flagged[position]) delete flagged[position];
    else flagged[position] = true;
    return {
      ...previous,
      data: {
        ...previous.data,
        examSessions: {
          ...previous.data.examSessions,
          [bank]: { ...session, flagged, updatedAt: Date.now() }
        }
      }
    };
  });
}

export function abandonExamSession(bank: Bank): void {
  commit((previous) => {
    if (!previous.data.examSessions[bank]) return previous;
    const examSessions = { ...previous.data.examSessions };
    delete examSessions[bank];
    return { ...previous, data: { ...previous.data, examSessions } };
  });
}

/**
 * Grade and close the current exam session for a bank. Idempotent: calling it
 * without an active session returns null. Unanswered questions score zero but
 * are not added to the wrong-question book.
 */
export function finishExamSession(bank: Bank, questions: Question[]): ExamAttempt | null {
  const current = state;
  const session = current.data.examSessions[bank];
  if (!session) return null;

  const now = Date.now();
  const rule = BANK_META[bank].rule;
  let data = current.data;
  let correctCount = 0;
  let wrongCount = 0;
  let unansweredCount = 0;

  session.refs.forEach((ref, position) => {
    const question = questions[ref];
    if (!question) return;
    const selected = session.answers[position] ?? [];
    if (selected.length === 0) {
      unansweredCount += 1;
      return;
    }
    const correct = isCorrect(question, selected);
    if (correct) correctCount += 1;
    else wrongCount += 1;
    data = applyAttempt(data, question.qid, correct, now);
  });

  const total = session.refs.length;
  const durationSec = Math.max(0, Math.round((Math.min(now, session.endAt) - session.startedAt) / 1000));
  const attempt: ExamAttempt = {
    id: `EX-${now.toString(36).toUpperCase()}-${bank}${Math.floor(Math.random() * 1296).toString(36).toUpperCase()}`,
    bank,
    score: correctCount,
    total,
    passLine: rule.pass,
    passed: correctCount >= rule.pass,
    correct: correctCount,
    wrong: wrongCount,
    unanswered: unansweredCount,
    durationSec,
    startedAt: session.startedAt,
    finishedAt: now
  };

  // Questions flagged during the exam become part of the persistent "marked" book.
  const flags = { ...data.flags };
  session.refs.forEach((ref, position) => {
    if (!session.flagged[position]) return;
    const question = questions[ref];
    if (question && !flags[question.qid]) flags[question.qid] = now;
  });
  data = { ...data, flags };

  const examSessions = { ...data.examSessions };
  delete examSessions[bank];
  data = {
    ...data,
    examSessions,
    examHistory: [attempt, ...data.examHistory].slice(0, 50)
  };

  const next: StoreState = { profile: current.profile, data };
  state = next;
  persist(next);
  emit();
  return attempt;
}

// ---------------------------------------------------------------------------
// Review / books
// ---------------------------------------------------------------------------

/** Record an answer made in a review session (wrong book / favorites / flagged). */
export function recordStudyAnswer(question: Question, correct: boolean): void {
  const now = Date.now();
  commit((previous) => ({
    ...previous,
    data: applyAttempt(previous.data, question.qid, correct, now)
  }));
}

export function toggleFavorite(qid: string): void {
  commit((previous) => {
    const favorites = { ...previous.data.favorites };
    if (favorites[qid]) delete favorites[qid];
    else favorites[qid] = Date.now();
    return { ...previous, data: { ...previous.data, favorites } };
  });
}

export function toggleFlag(qid: string): void {
  commit((previous) => {
    const flags = { ...previous.data.flags };
    if (flags[qid]) delete flags[qid];
    else flags[qid] = Date.now();
    return { ...previous, data: { ...previous.data, flags } };
  });
}

export function removeWrong(qid: string): void {
  commit((previous) => {
    if (!previous.data.wrong[qid]) return previous;
    const wrong = { ...previous.data.wrong };
    delete wrong[qid];
    return { ...previous, data: { ...previous.data, wrong } };
  });
}

export function setWrongMastered(qid: string, mastered: boolean): void {
  commit((previous) => {
    const entry = previous.data.wrong[qid];
    if (!entry) return previous;
    const now = Date.now();
    const nextEntry = mastered
      ? { ...entry, mastered: true, streak: 2, masteredAt: now, lastAt: now }
      : { ...entry, mastered: false, streak: 0, masteredAt: undefined, lastAt: now };
    return {
      ...previous,
      data: {
        ...previous.data,
        wrong: { ...previous.data.wrong, [qid]: nextEntry }
      }
    };
  });
}

// ---------------------------------------------------------------------------
// Profile / settings / backup
// ---------------------------------------------------------------------------

export function updateNickname(nickname: string): void {
  commit((previous) => {
    const trimmed = nickname.replace(/\s+/g, ' ').trim().slice(0, 16);
    if (!trimmed || trimmed === previous.profile.nickname) return previous;
    const profile: Profile = { ...previous.profile, nickname: trimmed };
    return { ...previous, profile };
  });
}

export function setAutoNext(value: boolean): void {
  commit((previous) => {
    if (previous.data.settings.autoNext === value) return previous;
    return {
      ...previous,
      data: { ...previous.data, settings: { ...previous.data.settings, autoNext: value } }
    };
  });
}

export function resetLearningData(): void {
  commit((previous) => ({ ...previous, data: emptyData() }));
}

export function importBackup(profile: Profile, data: UserData): void {
  commit(() => ({ profile, data }));
}
