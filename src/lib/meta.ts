import type { Bank } from '../types';

export interface ExamRule {
  total: number;
  singles: number;
  multiples: number;
  minutes: number;
  pass: number;
}

export interface BankMeta {
  code: Bank;
  prefix: string;
  name: string;
  en: string;
  stage: string;
  description: string;
  questionCount: number;
  rule: ExamRule;
}

export const BANK_ORDER: Bank[] = ['A', 'B', 'C'];

export const BANK_META: Record<Bank, BankMeta> = {
  A: {
    code: 'A',
    prefix: 'A',
    name: 'A 类操作能力',
    en: 'CLASS A',
    stage: '入门起点',
    description: '从无线电法规、呼号分区到基础通联，搭建完整知识框架。',
    questionCount: 683,
    rule: { total: 40, singles: 32, multiples: 8, minutes: 40, pass: 30 }
  },
  B: {
    code: 'B',
    prefix: 'B',
    name: 'B 类操作能力',
    en: 'CLASS B',
    stage: '进阶提升',
    description: '加入更多短波通信、天线与电路内容，把零散知识连成体系。',
    questionCount: 1143,
    rule: { total: 60, singles: 45, multiples: 15, minutes: 60, pass: 45 }
  },
  C: {
    code: 'C',
    prefix: 'C',
    name: 'C 类操作能力',
    en: 'CLASS C',
    stage: '高阶挑战',
    description: '覆盖全部考纲与更深的技术细节，适合冲刺最高等级操作能力验证。',
    questionCount: 1282,
    rule: { total: 90, singles: 70, multiples: 20, minutes: 90, pass: 70 }
  }
};

export const BANK_LIST: BankMeta[] = BANK_ORDER.map((b) => BANK_META[b]);

export const TOTAL_QUESTIONS = BANK_LIST.reduce((sum, b) => sum + b.questionCount, 0);

export const TOPICS: Record<number, { name: string; short: string }> = {
  0: { name: '综合知识', short: '综合' },
  1: { name: '法规与电台管理', short: '法规管理' },
  2: { name: '频率、电波与通联', short: '频率通联' },
  3: { name: '收发信机与天线', short: '设备天线' },
  4: { name: '电路与测量', short: '电路测量' },
  5: { name: '电磁环境与安全', short: '环境安全' }
};

export function topicName(topic: number): string {
  return TOPICS[topic]?.name ?? TOPICS[0].name;
}

export const DAILY_GOAL = 20;

export const SOURCE_LINKS = {
  official: 'https://www.crac.org.cn/',
  upstream: 'https://github.com/AlliotTech/ham-exam-web',
  dataset: 'https://github.com/xiedada05/crac-amateur-radio-exam-questions-2025-csv'
};
