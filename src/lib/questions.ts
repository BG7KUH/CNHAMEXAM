import { useEffect, useState } from 'react';
import type { Bank, Question, RawQuestion } from '../types';
import { BANK_ORDER } from './meta';

type BankModule = { default: unknown };

async function loadBankJson(bank: Bank): Promise<BankModule> {
  switch (bank) {
    case 'A':
      return import('../data/A.json');
    case 'B':
      return import('../data/B.json');
    default:
      return import('../data/C.json');
  }
}

const cache: Partial<Record<Bank, Question[]>> = {};
const pending: Partial<Record<Bank, Promise<Question[]>>> = {};

function hydrate(raw: RawQuestion, bank: Bank): Question {
  return { ...raw, bank, qid: `${bank}:${raw.id}` };
}

export function loadBank(bank: Bank): Promise<Question[]> {
  const cached = cache[bank];
  if (cached) return Promise.resolve(cached);
  const inFlight = pending[bank];
  if (inFlight) return inFlight;
  const request = loadBankJson(bank)
    .then((module) => {
      const raw = (Array.isArray(module.default) ? module.default : []) as RawQuestion[];
      const list = raw.map((item) => hydrate(item, bank));
      cache[bank] = list;
      return list;
    })
    .finally(() => {
      delete pending[bank];
    });
  pending[bank] = request;
  return request;
}

export function loadBanks(banks: Bank[]): Promise<Question[]> {
  const ordered = BANK_ORDER.filter((bank) => banks.includes(bank));
  return Promise.all(ordered.map(loadBank)).then((lists) => lists.flat());
}

export function getCachedBank(bank: Bank): Question[] | undefined {
  return cache[bank];
}

export interface QuestionsState {
  questions: Question[];
  loading: boolean;
  error: string | null;
}

/** Loads one or more banks (cached in memory after the first load). */
export function useQuestions(banks: Bank[]): QuestionsState {
  const key = BANK_ORDER.filter((bank) => banks.includes(bank)).join(',');
  const [state, setState] = useState<QuestionsState>(() => {
    const wanted = key ? (key.split(',') as Bank[]) : [];
    const ready = wanted.length > 0 && wanted.every((bank) => cache[bank]);
    return {
      questions: ready ? wanted.flatMap((bank) => cache[bank] ?? []) : [],
      loading: !ready,
      error: null
    };
  });

  useEffect(() => {
    if (!key) {
      setState({ questions: [], loading: false, error: null });
      return;
    }
    const wanted = key.split(',') as Bank[];
    if (wanted.every((bank) => cache[bank])) {
      setState({
        questions: wanted.flatMap((bank) => cache[bank] ?? []),
        loading: false,
        error: null
      });
      return;
    }
    let alive = true;
    setState((previous) => ({ ...previous, loading: true, error: null }));
    loadBanks(wanted)
      .then((questions) => {
        if (alive) setState({ questions, loading: false, error: null });
      })
      .catch(() => {
        if (alive) {
          setState({ questions: [], loading: false, error: '题库加载失败，请刷新页面重试。' });
        }
      });
    return () => {
      alive = false;
    };
  }, [key]);

  return state;
}

export function imageSrc(question: Question): string {
  if (!question.image) return '';
  const base = import.meta.env.BASE_URL || './';
  return `${base.replace(/\/?$/, '/')}questions/images/${question.image}`;
}

/** Build a lookup map from qid to question. */
export function indexByQid(questions: Question[]): Map<string, Question> {
  const map = new Map<string, Question>();
  for (const question of questions) map.set(question.qid, question);
  return map;
}

/** Extract bank code from a qid like "A:A-1". */
export function bankOfQid(qid: string): Bank | null {
  const bank = qid.slice(0, 1);
  return bank === 'A' || bank === 'B' || bank === 'C' ? bank : null;
}
