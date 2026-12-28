import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flag,
  RotateCcw,
  Star
} from '../components/Icons';
import type { Bank, Question, ReviewKind } from '../types';
import {
  recordStudyAnswer,
  store,
  toggleFavorite,
  toggleFlag,
  useStore
} from '../lib/store';
import { indexByQid, useQuestions } from '../lib/questions';
import { BANK_ORDER } from '../lib/meta';
import {
  clamp,
  cx,
  formatDurationCn,
  isCorrect
} from '../lib/utils';
import { EmptyState } from '../components/EmptyState';
import { QuestionCard } from '../components/QuestionCard';

interface AttemptState {
  selected: string[];
  submitted: boolean;
  correct: boolean;
}

const KIND_META: Record<ReviewKind, { title: string; eyebrow: string; emptyTitle: string; emptyDesc: string; doneTitle: string }> = {
  wrong: {
    title: '错题重练',
    eyebrow: 'WRONG BOOK DRILL',
    emptyTitle: '没有待巩固的错题',
    emptyDesc: '当前范围内没有需要重练的错题。答错的题会自动收录，连续答对 2 次后归入「已掌握」。',
    doneTitle: '本轮错题重练完成'
  },
  favorites: {
    title: '收藏练习',
    eyebrow: 'FAVORITES DRILL',
    emptyTitle: '没有可练习的收藏题',
    emptyDesc: '先去题库里收藏一些重点题，它们会自动出现在这里。',
    doneTitle: '本轮收藏练习完成'
  },
  flagged: {
    title: '标记练习',
    eyebrow: 'FLAGGED DRILL',
    emptyTitle: '没有可练习的标记题',
    emptyDesc: '做题时点一下「标记」，拿不准的题就会收进这里，方便集中攻克。',
    doneTitle: '本轮标记练习完成'
  }
};

function scrollTop() {
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function ReviewStudyView({ kind }: { kind: ReviewKind }) {
  const [searchParams] = useSearchParams();
  const bankParam = searchParams.get('bank');
  const bankFilter: 'all' | Bank = bankParam === 'A' || bankParam === 'B' || bankParam === 'C' ? bankParam : 'all';
  const banks: Bank[] = bankFilter === 'all' ? BANK_ORDER : [bankFilter];
  const { questions, loading } = useQuestions(banks);
  const { data } = useStore();
  const qMap = useMemo(() => indexByQid(questions), [questions]);

  const [queue, setQueue] = useState<Question[] | null>(null);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, AttemptState>>({});
  const [picked, setPicked] = useState<string[]>([]);
  const [finished, setFinished] = useState(false);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const builtRef = useRef(false);

  useEffect(() => {
    if (loading || builtRef.current || queue !== null) return;
    builtRef.current = true;
    const source = store.getState().data;
    let qids: string[] = [];
    if (kind === 'wrong') {
      qids = Object.entries(source.wrong)
        .filter(([, entry]) => !entry.mastered)
        .sort((a, b) => b[1].lastAt - a[1].lastAt)
        .map(([qid]) => qid);
    } else if (kind === 'favorites') {
      qids = Object.entries(source.favorites)
        .sort((a, b) => b[1] - a[1])
        .map(([qid]) => qid);
    } else {
      qids = Object.entries(source.flags)
        .sort((a, b) => b[1] - a[1])
        .map(([qid]) => qid);
    }
    const list = qids
      .map((qid) => qMap.get(qid))
      .filter((question): question is Question => Boolean(question));

    setQueue(list);
    setIndex(0);
    setAnswers({});
    setPicked([]);
    setFinished(false);
    setStartedAt(Date.now());
  }, [loading, kind, qMap, queue]);

  const current = queue && queue.length > 0 ? queue[clamp(index, 0, queue.length - 1)] : undefined;
  const answer = current ? answers[current.qid] : undefined;
  const submitted = Boolean(answer?.submitted);
  const selected = submitted ? (answer?.selected ?? []) : picked;
  const total = queue?.length ?? 0;
  const answeredCount = Object.keys(answers).length;
  const correctCount = Object.values(answers).filter((item) => item.correct).length;
  const bankLabel = bankFilter === 'all' ? '全部类别' : `${bankFilter} 类`;
  const backTo = `/review?tab=${kind}${bankFilter !== 'all' ? `&bank=${bankFilter}` : ''}`;
  const meta = KIND_META[kind];

  useEffect(() => {
    setPicked([]);
  }, [current?.qid]);

  const goTo = (next: number) => {
    if (total === 0) return;
    setPicked([]);
    setIndex(clamp(next, 0, total - 1));
    scrollTop();
  };

  const goNext = () => {
    if (total === 0) return;
    if (index >= total - 1) {
      setFinished(true);
      scrollTop();
      return;
    }
    goTo(index + 1);
  };

  const goPrev = () => {
    if (index > 0) goTo(index - 1);
  };

  const submitAnswer = (question: Question, chosen: string[]) => {
    const correct = isCorrect(question, chosen);
    setAnswers((previous) => ({
      ...previous,
      [question.qid]: { selected: [...chosen], submitted: true, correct }
    }));
    setPicked([]);
    recordStudyAnswer(question, correct);
  };

  const handleSelect = (key: string) => {
    if (!current || submitted) return;
    if (current.type === 'single') {
      submitAnswer(current, [key]);
      return;
    }
    setPicked((previous) =>
      previous.includes(key) ? previous.filter((item) => item !== key) : [...previous, key]
    );
  };

  const handleSubmit = () => {
    if (!current || submitted) return;
    if (current.type !== 'multiple' || picked.length === 0) return;
    submitAnswer(current, picked);
  };

  const restartRound = () => {
    builtRef.current = false;
    setQueue(null);
    setFinished(false);
  };

  // Keyboard shortcuts.
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) return;
      }
      if (document.querySelector('[data-modal-root]')) return;
      if (finished || !current || !queue) return;

      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goPrev();
        return;
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        goNext();
        return;
      }
      if (event.key === 'Enter') {
        event.preventDefault();
        if (submitted) goNext();
        else if (current.type === 'multiple' && picked.length > 0) handleSubmit();
        return;
      }
      if (event.key === 'f' || event.key === 'F') {
        toggleFavorite(current.qid);
        return;
      }
      if (event.key === 'g' || event.key === 'G') {
        toggleFlag(current.qid);
        return;
      }
      if (submitted) return;
      let optionKey: string | undefined;
      if (/^[1-9]$/.test(event.key)) {
        optionKey = current.options[Number(event.key) - 1]?.key;
      } else if (/^[a-dA-D]$/.test(event.key)) {
        const upper = event.key.toUpperCase();
        optionKey = current.options.find((option) => option.key === upper)?.key;
      }
      if (optionKey) {
        event.preventDefault();
        handleSelect(optionKey);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  });

  if (loading || queue === null) {
    return (
      <div className="quiz-page">
        <div className="container loading-panel">
          <div className="skeleton skeleton--title" />
          <div className="skeleton skeleton--card" />
          <p>正在整理本轮题目…</p>
        </div>
      </div>
    );
  }

  if (queue.length === 0) {
    return (
      <div className="page-shell">
        <div className="container review-study-empty">
          <EmptyState
            icon={kind === 'wrong' ? <RotateCcw size={28} /> : kind === 'favorites' ? <Star size={28} /> : <Flag size={28} />}
            title={meta.emptyTitle}
            description={meta.emptyDesc}
            action={
              <>
                <Link to={backTo} className="btn btn--outline">返回题本</Link>
                <Link to="/practice" className="btn btn--primary">去练习 <ArrowRight size={16} /></Link>
              </>
            }
          />
        </div>
      </div>
    );
  }

  const accuracy = answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;

  if (finished) {
    const wrongNow = answeredCount - correctCount;
    const masteredInRound = queue.filter((question) => data.wrong[question.qid]?.mastered).length;
    return (
      <div className="page-shell review-complete-page">
        <div className="container review-complete">
          <div className="eyebrow">{meta.eyebrow} · COMPLETE</div>
          <div className="complete-badge">
            <CheckCircle2 size={30} />
          </div>
          <h1>{meta.doneTitle}</h1>
          <p className="review-complete-lead">
            本轮共 {total} 道题，已作答 {answeredCount} 道。
            {kind === 'wrong'
              ? ` 目前有 ${masteredInRound} 道题已进入「已掌握」。`
              : ' 收藏与标记会继续保留，方便你随时回来复习。'}
          </p>
          <div className="review-complete-stats">
            <div><span>已作答</span><b>{answeredCount}<small> / {total}</small></b></div>
            <div><span>答对</span><b className="is-pass">{correctCount}</b></div>
            <div><span>答错</span><b className="is-red">{wrongNow}</b></div>
            <div><span>正确率</span><b>{answeredCount > 0 ? `${accuracy}%` : '—'}</b></div>
            <div><span>用时</span><b>{formatDurationCn((Date.now() - startedAt) / 1000)}</b></div>
          </div>
          <div className="review-complete-actions">
            <button type="button" className="btn btn--primary btn--lg" onClick={restartRound}>
              <RotateCcw size={17} />
              再练一遍
            </button>
            <Link to={backTo} className="btn btn--outline btn--lg">返回题本</Link>
          </div>
          <p className="modal-fineprint">
            {kind === 'wrong' ? '再练一遍会重新载入当前仍处于「待巩固」的错题。' : '再练一遍会按最新列表重新出题。'}
          </p>
        </div>
      </div>
    );
  }

  if (!current) return <Navigate to={backTo} replace />;
  const isLast = index >= total - 1;
  const wrongEntry = kind === 'wrong' ? data.wrong[current.qid] : undefined;

  return (
    <div className="quiz-page review-study-page">
      <div className="quiz-topbar">
        <div className="container quiz-topbar-inner">
          <Link to={backTo} className="icon-btn icon-btn--bordered" aria-label="返回题本">
            <ArrowLeft size={19} />
          </Link>
          <div className="quiz-title-group">
            <div className="quiz-title">
              <span className={`bank-mark ${bankFilter === 'all' ? 'bank-mark--all' : `bank-mark--${bankFilter}`}`}>
                {bankFilter === 'all' ? 'ABC' : bankFilter}
              </span>
              <span>{meta.title}</span>
            </div>
            <div className="quiz-sub">{bankLabel} · 共 {total} 题</div>
          </div>
          <div className="quiz-top-actions">
            <span className="quiz-progress-text">
              已答 <b>{answeredCount}</b> / {total}
            </span>
          </div>
        </div>
        <div className="quiz-progress-bar" aria-hidden="true">
          <span style={{ width: `${total > 0 ? (answeredCount / total) * 100 : 0}%` }} />
        </div>
      </div>

      <div className="container review-study-layout">
        <div className="queue-strip" aria-label="本轮题目">
          {queue.map((question, position) => {
            const item = answers[question.qid];
            return (
              <button
                key={question.qid}
                type="button"
                className={cx(
                  'queue-cell',
                  position === index && 'is-current',
                  item && (item.correct ? 'is-correct' : 'is-wrong')
                )}
                onClick={() => goTo(position)}
                aria-label={`第 ${position + 1} 题${item ? (item.correct ? '，已答对' : '，已答错') : '，未作答'}`}
                aria-current={position === index ? 'true' : undefined}
              >
                {position + 1}
              </button>
            );
          })}
        </div>

        {kind === 'wrong' && wrongEntry && (
          <div className={cx('mastery-bar', wrongEntry.mastered && 'is-mastered')}>
            <span className="mastery-label">错题状态</span>
            <b>{wrongEntry.mastered ? '已掌握' : '待巩固'}</b>
            <span className="mastery-streak">
              连续答对
              <i className={wrongEntry.streak >= 1 ? 'is-on' : ''} />
              <i className={wrongEntry.streak >= 2 ? 'is-on' : ''} />
              {wrongEntry.streak}/2
            </span>
            <span className="mastery-tip">
              {wrongEntry.mastered ? '已自动移入「已掌握」，如果再次答错会回到「待巩固」。' : '连续答对 2 次自动归入「已掌握」。'}
            </span>
          </div>
        )}

        <QuestionCard
          question={current}
          numberLabel={`第 ${index + 1} / ${total} 题`}
          mode="study"
          selected={selected}
          submitted={submitted}
          onSelect={handleSelect}
          onSubmit={handleSubmit}
          favorite={Boolean(data.favorites[current.qid])}
          flagged={Boolean(data.flags[current.qid])}
          onToggleFavorite={() => toggleFavorite(current.qid)}
          onToggleFlag={() => toggleFlag(current.qid)}
        />

        <div className="quiz-nav">
          <button type="button" className="btn btn--outline" disabled={index === 0} onClick={goPrev}>
            <ArrowLeft size={17} />
            上一题
          </button>
          <span className="quiz-nav-mid">
            <b>{index + 1}</b> / {total}
          </span>
          <button
            type="button"
            className={cx('btn', isLast && submitted ? 'btn--accent' : 'btn--primary')}
            onClick={goNext}
          >
            {isLast ? '完成本轮' : '下一题'}
            <ArrowRight size={17} />
          </button>
        </div>
      </div>

      <nav className="quiz-dock" aria-label="重练操作">
        <div className="quiz-dock-status">
          <div className="quiz-dock-line">
            <span className="quiz-dock-pos">
              第 <b>{index + 1}</b> / {total} 题
            </span>
            <span className="quiz-dock-meta">
              已答 {answeredCount} · 答对 {correctCount}
            </span>
          </div>
          <div className="quiz-dock-progress" aria-hidden="true">
            <span style={{ width: `${total > 0 ? (answeredCount / total) * 100 : 0}%` }} />
          </div>
        </div>
        <div className="quiz-dock-actions">
          <Link to={backTo} className="dock-item" aria-label="返回题本">
            <span className="dock-ico"><ArrowLeft size={19} /></span>
            <span>题本</span>
          </Link>
          <button type="button" className="dock-item" disabled={index === 0} onClick={goPrev}>
            <span className="dock-ico"><ChevronLeft size={20} /></span>
            <span>上一题</span>
          </button>
          <button type="button" className="dock-item is-primary" onClick={goNext}>
            <span className="dock-ico"><ChevronRight size={20} /></span>
            <span>{isLast ? '完成' : '下一题'}</span>
          </button>
          <button
            type="button"
            className={cx('dock-item', Boolean(data.favorites[current.qid]) && 'is-on')}
            onClick={() => toggleFavorite(current.qid)}
            aria-pressed={Boolean(data.favorites[current.qid])}
          >
            <span className="dock-ico"><Star size={19} /></span>
            <span>收藏</span>
          </button>
          <button
            type="button"
            className={cx('dock-item', Boolean(data.flags[current.qid]) && 'is-on')}
            onClick={() => toggleFlag(current.qid)}
            aria-pressed={Boolean(data.flags[current.qid])}
          >
            <span className="dock-ico"><Flag size={19} /></span>
            <span>标记</span>
          </button>
        </div>
      </nav>
    </div>
  );
}

export function ReviewStudyPage() {
  const params = useParams();
  const [searchParams] = useSearchParams();
  const kind = params.kind;
  if (kind !== 'wrong' && kind !== 'favorites' && kind !== 'flagged') {
    return <Navigate to="/review" replace />;
  }
  // Remount when the bank scope changes so a fresh queue is built.
  return <ReviewStudyView key={`${kind}-${searchParams.get('bank') ?? 'all'}`} kind={kind} />;
}
