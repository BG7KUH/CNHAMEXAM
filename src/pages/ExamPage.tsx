import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Grid3X3,
  RotateCcw,
  Target,
  Timer,
  Trophy,
  XCircle
} from '../components/Icons';
import type { Bank, ExamResultSnapshot, ExamSession, Question } from '../types';
import {
  abandonExamSession,
  finishExamSession,
  setExamAnswer,
  setExamIndex,
  startExamSession,
  store,
  toggleExamFlag,
  toggleFavorite,
  toggleFlag,
  useStore
} from '../lib/store';
import { useQuestions } from '../lib/questions';
import { BANK_META, type BankMeta } from '../lib/meta';
import {
  clamp,
  cx,
  formatCountdown,
  formatElapsed,
  formatRelative,
  isBank,
  isCorrect,
  sampleExamRefs
} from '../lib/utils';
import { Modal } from '../components/Modal';
import { QuestionCard } from '../components/QuestionCard';

type SheetFilter = 'all' | 'unanswered' | 'flagged';
type ReviewFilter = 'all' | 'wrong' | 'unanswered' | 'flagged';

function scrollTop() {
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function useNow(intervalMs: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);
  return now;
}

function ExamAnswerCard({
  session,
  currentPos,
  filter,
  onFilterChange,
  onGoTo
}: {
  session: ExamSession;
  currentPos: number;
  filter: SheetFilter;
  onFilterChange: (filter: SheetFilter) => void;
  onGoTo: (position: number) => void;
}) {
  const total = session.refs.length;
  const answered = Object.keys(session.answers).length;
  const flagged = Object.values(session.flagged).filter(Boolean).length;
  const positions = Array.from({ length: total }, (_, index) => index).filter((position) => {
    if (filter === 'unanswered') return !(session.answers[position]?.length > 0);
    if (filter === 'flagged') return Boolean(session.flagged[position]);
    return true;
  });

  const filters: Array<{ key: SheetFilter; label: string; count: number }> = [
    { key: 'all', label: '全部', count: total },
    { key: 'unanswered', label: '未答', count: total - answered },
    { key: 'flagged', label: '标记', count: flagged }
  ];

  return (
    <div className="exam-sheet">
      <div className="side-top">
        <div>
          <div className="eyebrow">ANSWER SHEET</div>
          <h3>答题卡</h3>
        </div>
        <span className="side-count">
          <b>{answered}</b>/{total}
        </span>
      </div>

      <div className="sheet-filters sheet-filters--exam" role="tablist" aria-label="答题卡筛选">
        {filters.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={filter === item.key}
            className={cx(filter === item.key && 'is-active')}
            onClick={() => onFilterChange(item.key)}
          >
            {item.label}
            <small>{item.count}</small>
          </button>
        ))}
      </div>

      <div className="sheet-grid sheet-grid--exam">
        {positions.map((position) => {
          const hasAnswer = (session.answers[position]?.length ?? 0) > 0;
          const isFlagged = Boolean(session.flagged[position]);
          return (
            <button
              key={position}
              type="button"
              className={cx(
                'sheet-cell',
                position === currentPos && 'is-current',
                hasAnswer && 'is-answered',
                isFlagged && 'is-flagged'
              )}
              onClick={() => onGoTo(position)}
              aria-label={`第 ${position + 1} 题${hasAnswer ? '，已作答' : '，未作答'}${isFlagged ? '，已标记' : ''}`}
              aria-current={position === currentPos ? 'true' : undefined}
            >
              <span>{position + 1}</span>
              {isFlagged && (
                <i className="cell-mark cell-mark--flag">
                  <Flag size={8} fill="currentColor" />
                </i>
              )}
            </button>
          );
        })}
      </div>
      {positions.length === 0 && (
        <div className="sheet-empty">{filter === 'flagged' ? '还没有标记题目' : '所有题目都已作答'}</div>
      )}

      <div className="sheet-legend">
        <span><i className="dot dot--answered" />已答</span>
        <span><i className="dot dot--empty" />未答</span>
        <span><i className="dot dot--flag" />标记</span>
        <span><i className="dot dot--current" />当前</span>
      </div>
    </div>
  );
}

function ExamResultView({
  snapshot,
  questions,
  meta,
  onRestart
}: {
  snapshot: ExamResultSnapshot;
  questions: Question[];
  meta: BankMeta;
  onRestart: () => void;
}) {
  const { data } = useStore();
  const { attempt } = snapshot;
  const [mode, setMode] = useState<'summary' | 'review'>('summary');
  const [filter, setFilter] = useState<ReviewFilter>('all');
  const [reviewIndex, setReviewIndex] = useState(0);

  const rows = snapshot.refs.map((ref, position) => {
    const question = questions[ref];
    const selected = snapshot.answers[position] ?? [];
    const hasAnswer = selected.length > 0;
    const correct = hasAnswer && isCorrect(question, selected);
    return { question, position, selected, hasAnswer, correct, flagged: Boolean(snapshot.flagged[position]) };
  });

  const accuracy = attempt.total > 0 ? Math.round((attempt.score / attempt.total) * 100) : 0;
  const flaggedCount = rows.filter((row) => row.flagged).length;
  const ring = 2 * Math.PI * 84;
  const passed = attempt.passed;

  const filters: Array<{ key: ReviewFilter; label: string; count: number }> = [
    { key: 'all', label: '全部', count: attempt.total },
    { key: 'wrong', label: '错题', count: attempt.wrong },
    { key: 'unanswered', label: '未答', count: attempt.unanswered },
    { key: 'flagged', label: '已标记', count: flaggedCount }
  ];

  const filtered = rows.filter((row) => {
    if (filter === 'wrong') return row.hasAnswer && !row.correct;
    if (filter === 'unanswered') return !row.hasAnswer;
    if (filter === 'flagged') return row.flagged;
    return true;
  });
  const safeReviewIndex = clamp(reviewIndex, 0, Math.max(0, filtered.length - 1));
  const currentRow = filtered[safeReviewIndex];

  const openReview = (nextFilter: ReviewFilter) => {
    setFilter(nextFilter);
    setReviewIndex(0);
    setMode('review');
    scrollTop();
  };

  const changeFilter = (nextFilter: ReviewFilter) => {
    setFilter(nextFilter);
    setReviewIndex(0);
  };

  const goReview = (delta: number) => {
    setReviewIndex((previous) => clamp(previous + delta, 0, Math.max(0, filtered.length - 1)));
    scrollTop();
  };

  const primaryReviewFilter: ReviewFilter =
    attempt.wrong > 0 ? 'wrong' : attempt.unanswered > 0 ? 'unanswered' : 'all';

  if (mode === 'review') {
    return (
      <div className="result-page container">
        <div className="result-review-head">
          <div>
            <div className="eyebrow">ANSWER REVIEW · {meta.en}</div>
            <h1>答卷解析<span className="title-dot">.</span></h1>
            <p>
              {meta.name}模拟考试 · 得分 <b>{attempt.score} / {attempt.total}</b> · {passed ? '合格' : '未合格'}
              {snapshot.autoSubmitted && ' · 超时自动交卷'}
            </p>
          </div>
          <div className="result-review-actions">
            <button type="button" className="btn btn--outline" onClick={() => setMode('summary')}>
              <ArrowLeft size={16} />
              返回成绩
            </button>
            <button type="button" className="btn btn--primary" onClick={onRestart}>
              <RotateCcw size={16} />
              再考一次
            </button>
          </div>
        </div>

        <div className="review-toolbar">
          <div className="review-filter-tabs" role="tablist" aria-label="筛选题目">
            {filters.map((item) => (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={filter === item.key}
                disabled={item.count === 0}
                className={cx(filter === item.key && 'is-active')}
                onClick={() => changeFilter(item.key)}
              >
                {item.label}
                <span>{item.count}</span>
              </button>
            ))}
          </div>
          <div className="review-pager">
            <button
              type="button"
              className="icon-btn icon-btn--bordered"
              disabled={safeReviewIndex <= 0}
              onClick={() => goReview(-1)}
              aria-label="上一题"
            >
              <ChevronLeft size={19} />
            </button>
            <span>
              <b>{filtered.length > 0 ? safeReviewIndex + 1 : 0}</b> / {filtered.length}
            </span>
            <button
              type="button"
              className="icon-btn icon-btn--bordered"
              disabled={safeReviewIndex >= filtered.length - 1}
              onClick={() => goReview(1)}
              aria-label="下一题"
            >
              <ChevronRight size={19} />
            </button>
          </div>
        </div>

        {currentRow ? (
          <div className="result-review-card">
            <QuestionCard
              key={`${currentRow.position}-${filter}`}
              question={currentRow.question}
              numberLabel={`第 ${currentRow.position + 1} / ${attempt.total} 题${currentRow.flagged ? ' · 已标记' : ''}`}
              mode="review"
              selected={currentRow.selected}
              favorite={Boolean(data.favorites[currentRow.question.qid])}
              flagged={Boolean(data.flags[currentRow.question.qid])}
              onToggleFavorite={() => toggleFavorite(currentRow.question.qid)}
              onToggleFlag={() => toggleFlag(currentRow.question.qid)}
              footerAction={
                <div className="review-card-nav">
                  <button
                    type="button"
                    className="btn btn--outline btn--sm"
                    disabled={safeReviewIndex <= 0}
                    onClick={() => goReview(-1)}
                  >
                    <ArrowLeft size={15} />
                    上一题
                  </button>
                  <button
                    type="button"
                    className="btn btn--primary btn--sm"
                    disabled={safeReviewIndex >= filtered.length - 1}
                    onClick={() => goReview(1)}
                  >
                    下一题
                    <ArrowRight size={15} />
                  </button>
                </div>
              }
            />
          </div>
        ) : (
          <div className="result-empty-filter">
            <p>这个筛选下没有题目。</p>
            <button type="button" className="btn btn--outline" onClick={() => changeFilter('all')}>
              查看全部题目
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="result-page container">
      <div className={cx('result-hero', passed ? 'is-pass' : 'is-fail')}>
        <div className="result-hero-main">
          <div className="eyebrow eyebrow--light">EXAM RESULT · {meta.en}</div>
          {snapshot.autoSubmitted && (
            <div className="auto-banner">
              <Clock size={15} />
              考试时间到，系统已自动交卷
            </div>
          )}
          <div className="result-verdict">
            <span className={cx('verdict-badge', passed ? 'is-pass' : 'is-fail')}>
              {passed ? '合格' : '未合格'}
            </span>
            <span className="result-bank-name">{meta.name} · 合格线 {attempt.passLine} / {attempt.total}</span>
          </div>
          <h1 className="result-title">{passed ? '合格，可以上场了。' : '差一点，再来一次。'}</h1>
          <p className="result-lead">
            {passed
              ? `本次模拟达到 ${meta.name}合格线，得分 ${attempt.score} / ${attempt.total}。保持手感，把错题再过一遍会更稳。`
              : `距离合格线还差 ${Math.max(0, attempt.passLine - attempt.score)} 分。${attempt.wrong > 0 ? '错题已经收进错题本，' : ''}弄懂它们，再来一局。`}
          </p>
          <div className="result-actions">
            <button type="button" className="btn btn--accent btn--lg" onClick={() => openReview(primaryReviewFilter)}>
              {attempt.wrong > 0 ? '查看错题解析' : '查看答卷解析'}
              <ArrowRight size={18} />
            </button>
            <button type="button" className="btn btn--outline-light btn--lg" onClick={onRestart}>
              <RotateCcw size={17} />
              再考一次
            </button>
          </div>
        </div>

        <div className="result-score">
          <div className="result-ring">
            <svg viewBox="0 0 200 200" aria-hidden="true">
              <circle cx="100" cy="100" r="84" className="result-ring-track" />
              <circle
                cx="100"
                cy="100"
                r="84"
                className="result-ring-fill"
                strokeDasharray={`${(Math.min(1, attempt.score / attempt.total) * ring)} ${ring}`}
                transform="rotate(-90 100 100)"
              />
            </svg>
            <div className="result-ring-center">
              <span className="result-score-num">{attempt.score}</span>
              <span className="result-score-total">/ {attempt.total} 分</span>
            </div>
          </div>
          <div className="result-ring-caption">
            <Trophy size={15} />
            {passed ? `高出合格线 ${attempt.score - attempt.passLine} 分` : `距合格线 ${attempt.passLine - attempt.score} 分`}
          </div>
        </div>
      </div>

      <div className="result-stats">
        <div className="result-stat">
          <span className="result-stat-icon is-pass"><CheckCircle2 size={19} /></span>
          <div><span>答对</span><b>{attempt.score}<small> 题</small></b></div>
        </div>
        <div className="result-stat">
          <span className="result-stat-icon is-red"><XCircle size={19} /></span>
          <div><span>答错</span><b>{attempt.wrong}<small> 题</small></b></div>
        </div>
        <div className="result-stat">
          <span className="result-stat-icon is-muted"><Clock size={19} /></span>
          <div><span>未作答</span><b>{attempt.unanswered}<small> 题</small></b></div>
        </div>
        <div className="result-stat">
          <span className="result-stat-icon is-orange"><Target size={19} /></span>
          <div><span>正确率</span><b>{accuracy}<small>%</small></b></div>
        </div>
        <div className="result-stat">
          <span className="result-stat-icon is-teal"><Timer size={19} /></span>
          <div><span>用时</span><b>{formatElapsed(attempt.durationSec)}</b></div>
        </div>
      </div>

      <div className="result-foot">
        <p>
          <BookOpen size={15} />
          {attempt.wrong > 0
            ? `${attempt.wrong} 道答错的题目已自动收入错题本${attempt.unanswered > 0 ? `，${attempt.unanswered} 道未作答题按错误计分但不计入错题本` : ''}。`
            : attempt.unanswered > 0
              ? `${attempt.unanswered} 道题未作答，按错误计分，不计入错题本。`
              : '全部题目均已作答，没有产生新的错题。'}
          模拟成绩仅供参考。
        </p>
        <div className="result-foot-links">
          <Link to="/exam" className="text-link">返回模拟考试 <ArrowRight size={14} /></Link>
          <Link to={`/review?tab=wrong&bank=${meta.code}`} className="text-link">打开错题本 <ArrowRight size={14} /></Link>
        </div>
      </div>
    </div>
  );
}

function ExamSessionView({ bank }: { bank: Bank }) {
  const { questions, loading, error } = useQuestions([bank]);
  const { data } = useStore();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const meta = BANK_META[bank];
  const session = data.examSessions[bank];
  const now = useNow(250);
  const stallNow = useNow(1000);

  const [phase, setPhase] = useState<'boot' | 'intro' | 'prompt' | 'active' | 'result'>('boot');
  const [result, setResult] = useState<ExamResultSnapshot | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetFilter, setSheetFilter] = useState<SheetFilter>('all');
  const bootRef = useRef(false);
  const autoRef = useRef(false);

  useEffect(() => {
    if (loading || error || questions.length === 0 || bootRef.current) return;
    bootRef.current = true;
    const currentState = store.getState();
    const current = currentState.data.examSessions[bank];
    const restart = searchParams.get('restart') === '1';
    const wantResume = searchParams.get('resume') === '1';

    if (restart) {
      autoRef.current = false;
      startExamSession(bank, sampleExamRefs(questions, meta.rule), meta.rule.minutes);
      navigate(`/exam/${bank}`, { replace: true });
      setPhase('active');
      return;
    }

    const valid =
      current &&
      current.refs.length > 0 &&
      current.refs.every((ref) => ref >= 0 && ref < questions.length);

    if (current && valid && !restart) {
      if (current.endAt <= Date.now()) {
        const snapshotBase = {
          bank,
          refs: current.refs,
          answers: current.answers,
          flagged: current.flagged,
          startedAt: current.startedAt,
          endAt: current.endAt
        };
        const attempt = finishExamSession(bank, questions);
        if (attempt) {
          setResult({ ...snapshotBase, finishedAt: attempt.finishedAt, autoSubmitted: true, attempt });
          setPhase('result');
          return;
        }
      } else if (wantResume) {
        navigate(`/exam/${bank}`, { replace: true });
        setPhase('active');
        return;
      } else {
        setPhase('prompt');
        return;
      }
    }

    if (current && !valid) abandonExamSession(bank);
    setPhase('intro');
  }, [bank, loading, error, questions, searchParams, navigate, meta.rule]);

  const activeSession = session;
  const total = activeSession?.refs.length ?? 0;
  const safeIndex = clamp(activeSession?.index ?? 0, 0, Math.max(0, total - 1));
  const questionRef = activeSession?.refs[safeIndex];
  const question = questionRef !== undefined ? questions[questionRef] : undefined;
  const selected = activeSession?.answers[safeIndex] ?? [];
  const flagged = Boolean(activeSession?.flagged[safeIndex]);
  const answeredCount = activeSession ? Object.keys(activeSession.answers).length : 0;
  const flaggedCount = activeSession ? Object.values(activeSession.flagged).filter(Boolean).length : 0;
  const remaining = activeSession ? Math.max(0, activeSession.endAt - now) : 0;
  const totalDuration = activeSession ? Math.max(1, activeSession.endAt - activeSession.startedAt) : 1;
  const urgent = remaining <= 5 * 60 * 1000;

  function submitExam(auto: boolean) {
    const current = store.getState().data.examSessions[bank];
    if (!current) return;
    const snapshotBase = {
      bank,
      refs: current.refs,
      answers: current.answers,
      flagged: current.flagged,
      startedAt: current.startedAt,
      endAt: current.endAt
    };
    const attempt = finishExamSession(bank, questions);
    if (!attempt) return;
    setConfirmOpen(false);
    setSheetOpen(false);
    setResult({ ...snapshotBase, finishedAt: attempt.finishedAt, autoSubmitted: auto, attempt });
    setPhase('result');
    scrollTop();
  }

  function beginExam() {
    autoRef.current = false;
    startExamSession(bank, sampleExamRefs(questions, meta.rule), meta.rule.minutes);
    setConfirmOpen(false);
    setSheetOpen(false);
    setSheetFilter('all');
    setResult(null);
    setPhase('active');
    scrollTop();
  }

  // Auto-submit exactly once when the countdown reaches zero.
  useEffect(() => {
    if ((phase !== 'active' && phase !== 'prompt') || !session) return;
    if (session.endAt - Date.now() > 0) return;
    if (autoRef.current) return;
    autoRef.current = true;
    submitExam(true);
  });

  const goTo = (position: number) => {
    if (!activeSession) return;
    setExamIndex(bank, clamp(position, 0, total - 1));
    scrollTop();
  };
  const goPrev = () => {
    if (safeIndex > 0) goTo(safeIndex - 1);
  };
  const goNext = () => {
    if (safeIndex < total - 1) goTo(safeIndex + 1);
  };

  const handleSelect = (key: string) => {
    if (phase !== 'active' || !question || !activeSession) return;
    const current = activeSession.answers[safeIndex] ?? [];
    if (question.type === 'single') {
      setExamAnswer(bank, safeIndex, [key]);
    } else {
      const next = current.includes(key) ? current.filter((item) => item !== key) : [...current, key];
      setExamAnswer(bank, safeIndex, next);
    }
  };

  // Keyboard shortcuts for exam mode (no Enter-to-submit to avoid accidents).
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) return;
      }
      if (document.querySelector('[data-modal-root]')) return;
      if (phase !== 'active' || !question || !activeSession) return;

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
      if (event.key === 'f' || event.key === 'F') {
        toggleFavorite(question.qid);
        return;
      }
      if (event.key === 'g' || event.key === 'G') {
        toggleExamFlag(bank, safeIndex);
        return;
      }
      let optionKey: string | undefined;
      if (/^[1-9]$/.test(event.key)) {
        optionKey = question.options[Number(event.key) - 1]?.key;
      } else if (/^[a-dA-D]$/.test(event.key)) {
        const upper = event.key.toUpperCase();
        optionKey = question.options.find((option) => option.key === upper)?.key;
      }
      if (optionKey) {
        event.preventDefault();
        handleSelect(optionKey);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  });

  if (loading || phase === 'boot') {
    return (
      <div className="quiz-page">
        <div className="container loading-panel">
          <div className="skeleton skeleton--title" />
          <div className="skeleton skeleton--card" />
          <p>正在准备 {meta.name} 模拟考场…</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container page-shell">
        <div className="error-panel">
          <h2>题库没能加载出来</h2>
          <p>{error}</p>
          <button type="button" className="btn btn--primary" onClick={() => window.location.reload()}>
            重新加载
          </button>
        </div>
      </div>
    );
  }

  if (phase === 'result' && result) {
    return <ExamResultView snapshot={result} questions={questions} meta={meta} onRestart={beginExam} />;
  }

  if (phase === 'active' && (!activeSession || !question)) {
    return <Navigate to="/exam" replace />;
  }

  if (phase !== 'active') {
    const promptSession = session;
    const promptRemaining = promptSession ? Math.max(0, promptSession.endAt - stallNow) : 0;
    const promptAnswered = promptSession ? Object.keys(promptSession.answers).length : 0;
    const promptFlagged = promptSession ? Object.values(promptSession.flagged).filter(Boolean).length : 0;

    return (
      <div className="exam-intro-page">
        <div className="container">
          <Link to="/exam" className="back-link">
            <ArrowLeft size={16} />
            返回模拟考试
          </Link>

          <div className="exam-intro-card">
            <div className="exam-intro-main">
              <div className="eyebrow">EXAM BRIEFING · {meta.en}</div>
              <div className="exam-intro-title">
                <div className="bank-tile bank-tile--lg">
                  <span className="bank-letter">{bank}</span>
                  <span className="bank-en">{meta.en}</span>
                </div>
                <div>
                  <h1>{meta.name}模拟考试</h1>
                  <p>{meta.description}</p>
                </div>
              </div>

              <div className="exam-intro-stats">
                <div>
                  <span>总题数</span>
                  <b>{meta.rule.total}<small> 题</small></b>
                </div>
                <div>
                  <span>考试时长</span>
                  <b>{meta.rule.minutes}<small> 分钟</small></b>
                </div>
                <div>
                  <span>合格线</span>
                  <b>{meta.rule.pass}<small> 分</small></b>
                </div>
                <div>
                  <span>题型</span>
                  <b>{meta.rule.singles} 单选 + {meta.rule.multiples} 多选</b>
                </div>
              </div>

              <ul className="exam-intro-list">
                <li>
                  <span><CheckCircle2 size={17} /></span>
                  系统从 {meta.questionCount} 道{meta.name}题库中随机抽取 {meta.rule.total} 题，每次组卷都不同。
                </li>
                <li>
                  <span><CheckCircle2 size={17} /></span>
                  点击「开始考试」后计时立即启动，中途离开页面也不会暂停。
                </li>
                <li>
                  <span><CheckCircle2 size={17} /></span>
                  多选题必须与标准答案完全一致才得分，少选、多选、错选均不得分。
                </li>
                <li>
                  <span><CheckCircle2 size={17} /></span>
                  时间到会自动交卷；答题卡里可以标记存疑题，交卷前集中回看。
                </li>
                <li>
                  <span><CheckCircle2 size={17} /></span>
                  答错的题自动进入错题本；未作答按错误计分，但不计入错题本。
                </li>
              </ul>

              <div className="exam-intro-actions">
                <button type="button" className="btn btn--accent btn--lg" onClick={beginExam}>
                  <Timer size={19} />
                  开始考试
                </button>
                <Link to={`/practice/${bank}?mode=sequential`} className="btn btn--outline btn--lg">
                  <BookOpen size={17} />
                  先去练几题
                </Link>
              </div>
            </div>

            <aside className="exam-intro-aside">
              <div className="eyebrow eyebrow--light">CHECKLIST</div>
              <h3>开考前 30 秒</h3>
              <ul className="checklist">
                <li><CheckCircle2 size={16} /> 留出一段不被打断的 {meta.rule.minutes} 分钟</li>
                <li><CheckCircle2 size={16} /> 准备好纸笔，记下不确定的题号</li>
                <li><CheckCircle2 size={16} /> 单选题点选即定，多选题逐项确认</li>
                <li><CheckCircle2 size={16} /> 拿不准的题先标记，别在一个点上卡太久</li>
              </ul>
              <div className="exam-aside-best">
                <span>历史最佳</span>
                {(() => {
                  const best = data.examHistory
                    .filter((item) => item.bank === bank)
                    .reduce<number | null>((max, item) => (max === null || item.score > max ? item.score : max), null);
                  return best === null ? (
                    <b>尚未模考</b>
                  ) : (
                    <b>{best} <small>/ {meta.rule.total} 分</small></b>
                  );
                })()}
                <small>{data.examHistory.filter((item) => item.bank === bank).length} 次模考记录 · 仅保存在本机</small>
              </div>
            </aside>
          </div>
        </div>

        <Modal
          open={phase === 'prompt' && Boolean(promptSession)}
          onClose={() => navigate('/exam')}
          eyebrow={`${meta.name} · 模拟考试`}
          title="检测到进行中的考试"
          size="sm"
        >
          <div className="resume-modal">
            <div className="resume-summary">
              <div>
                <span>剩余时间</span>
                <b>{formatCountdown(promptRemaining)}</b>
              </div>
              <div>
                <span>已答</span>
                <b>{promptAnswered}</b>
              </div>
              <div>
                <span>已标记</span>
                <b>{promptFlagged}</b>
              </div>
            </div>
            <p className="modal-copy">
              上一场 {meta.name}模拟考试还没有交卷，计时仍在继续。继续完成试卷，或者放弃当前答卷重新开始。
            </p>
            <div className="modal-actions modal-actions--stack">
              <button
                type="button"
                className="btn btn--accent btn--block"
                onClick={() => {
                  navigate(`/exam/${bank}`, { replace: true });
                  setPhase('active');
                  scrollTop();
                }}
              >
                继续考试
                <ArrowRight size={17} />
              </button>
              <button
                type="button"
                className="btn btn--outline btn--block"
                onClick={() => {
                  beginExam();
                  navigate(`/exam/${bank}`, { replace: true });
                }}
              >
                <RotateCcw size={15} />
                放弃并重新开始
              </button>
            </div>
            <p className="modal-fineprint">放弃后当前试卷与作答不会保留，之前已出分的模考记录不受影响。</p>
          </div>
        </Modal>
      </div>
    );
  }

  if (!activeSession || !question) return <Navigate to="/exam" replace />;

  const isLast = safeIndex >= total - 1;
  const durationMs = meta.rule.minutes * 60 * 1000;
  const timePct = Math.max(0, Math.min(100, (remaining / durationMs) * 100));

  return (
    <div className="quiz-page exam-page">
      <div className="quiz-topbar exam-topbar">
        <div className="container quiz-topbar-inner">
          <Link to="/exam" className="icon-btn icon-btn--bordered" aria-label="暂时离开考场">
            <ArrowLeft size={19} />
          </Link>
          <div className="quiz-title-group">
            <div className="quiz-title">
              <span className={`bank-mark bank-mark--${bank}`}>{bank}</span>
              <span>{meta.name}模拟考试</span>
            </div>
            <div className="quiz-sub">
              共 {total} 题 · {meta.rule.minutes} 分钟 · {meta.rule.pass} 分合格
            </div>
          </div>
          <div className={cx('exam-topbar-timer', urgent && 'is-urgent')}>
            <Timer size={16} />
            <b>{formatCountdown(remaining)}</b>
            <span>剩余</span>
          </div>
          <div className="quiz-top-actions">
            <button type="button" className="btn btn--accent btn--sm" onClick={() => setConfirmOpen(true)}>
              <CheckCircle2 size={16} />
              交卷
            </button>
          </div>
        </div>
        <div className="quiz-progress-bar" aria-hidden="true">
          <span style={{ width: `${total > 0 ? (answeredCount / total) * 100 : 0}%` }} />
        </div>
      </div>

      <div className="container study-layout exam-layout">
        <div className="study-main">
          <QuestionCard
            question={question}
            numberLabel={`第 ${safeIndex + 1} / ${total} 题`}
            mode="exam"
            selected={selected}
            onSelect={handleSelect}
            favorite={Boolean(data.favorites[question.qid])}
            flagged={flagged}
            onToggleFavorite={() => toggleFavorite(question.qid)}
            onToggleFlag={() => toggleExamFlag(bank, safeIndex)}
          />

          <div className="quiz-nav">
            <button type="button" className="btn btn--outline" disabled={safeIndex === 0} onClick={goPrev}>
              <ArrowLeft size={17} />
              上一题
            </button>
            <span className="quiz-nav-mid">
              <b>{safeIndex + 1}</b> / {total}
            </span>
            {isLast ? (
              <button type="button" className="btn btn--accent" onClick={() => setConfirmOpen(true)}>
                <CheckCircle2 size={17} />
                交卷
              </button>
            ) : (
              <button type="button" className="btn btn--primary" onClick={goNext}>
                下一题
                <ArrowRight size={17} />
              </button>
            )}
          </div>
        </div>

        <aside className="study-side exam-side">
          <div className={cx('exam-timer-card', urgent && 'is-urgent')}>
            <div className="exam-timer-label">
              <span className="pulse-dot pulse-dot--light" />
              剩余时间
            </div>
            <div className="exam-timer-digits">{formatCountdown(remaining)}</div>
            <div className="exam-timer-bar">
              <span style={{ width: `${timePct}%` }} />
            </div>
            <div className="exam-timer-meta">
              <span>时间到将自动交卷</span>
              <span>限时 {meta.rule.minutes} 分钟</span>
            </div>
          </div>

          <div className="side-card">
            <ExamAnswerCard
              session={activeSession}
              currentPos={safeIndex}
              filter={sheetFilter}
              onFilterChange={setSheetFilter}
              onGoTo={goTo}
            />
          </div>

          <button type="button" className="btn btn--accent btn--block btn--lg" onClick={() => setConfirmOpen(true)}>
            <CheckCircle2 size={18} />
            交卷并查看成绩
          </button>

          <div className="side-card keys-card">
            <div className="keys-title">
              <BookOpen size={15} />
              快捷键
            </div>
            <div className="keys-list">
              <span><kbd>1</kbd>–<kbd>4</kbd> 选择选项</span>
              <span><kbd>←</kbd> <kbd>→</kbd> 切换题目</span>
              <span><kbd>F</kbd> 收藏</span>
              <span><kbd>G</kbd> 标记</span>
            </div>
          </div>
        </aside>
      </div>

      <nav className={cx('quiz-dock', 'quiz-dock--exam')} aria-label="考试操作">
        <div className="quiz-dock-status">
          <div className="quiz-dock-line">
            <span className="quiz-dock-pos">
              第 <b>{safeIndex + 1}</b> / {total} 题
            </span>
            <span className="quiz-dock-meta">已答 {answeredCount}</span>
            <span className={cx('quiz-dock-timer', urgent && 'is-urgent')}>
              <Timer size={14} />
              <b>{formatCountdown(remaining)}</b>
            </span>
          </div>
          <div className="quiz-dock-progress" aria-hidden="true">
            <span style={{ width: `${total > 0 ? (answeredCount / total) * 100 : 0}%` }} />
          </div>
        </div>
        <div className="quiz-dock-actions">
          <Link to="/exam" className="dock-item" aria-label="暂时离开考场">
            <span className="dock-ico"><ArrowLeft size={19} /></span>
            <span>返回</span>
          </Link>
          <button type="button" className="dock-item" onClick={() => setSheetOpen(true)}>
            <span className="dock-ico"><Grid3X3 size={19} /></span>
            <span>答题卡</span>
          </button>
          <button type="button" className="dock-item" disabled={safeIndex === 0} onClick={goPrev}>
            <span className="dock-ico"><ChevronLeft size={20} /></span>
            <span>上一题</span>
          </button>
          <button type="button" className="dock-item" disabled={isLast} onClick={goNext}>
            <span className="dock-ico"><ChevronRight size={20} /></span>
            <span>下一题</span>
          </button>
          <button type="button" className="dock-item is-primary" onClick={() => setConfirmOpen(true)}>
            <span className="dock-ico"><CheckCircle2 size={19} /></span>
            <span>交卷</span>
          </button>
        </div>
      </nav>

      <Modal
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        eyebrow={`${meta.name}模拟考试`}
        title="答题卡"
        size="md"
        className="sheet-modal"
      >
        <ExamAnswerCard
          session={activeSession}
          currentPos={safeIndex}
          filter={sheetFilter}
          onFilterChange={setSheetFilter}
          onGoTo={(position) => {
            setSheetOpen(false);
            goTo(position);
          }}
        />
      </Modal>

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        eyebrow={`${meta.name} · 交卷确认`}
        title="确定现在交卷吗？"
        size="sm"
      >
        <div className="confirm-sheet">
          {total - answeredCount > 0 && (
            <div className="confirm-warning">
              <Clock size={17} />
              还有 <b>{total - answeredCount}</b> 题未作答，未作答将按错误计分。
            </div>
          )}
          <div className="resume-summary">
            <div>
              <span>已答</span>
              <b>{answeredCount}</b>
            </div>
            <div>
              <span>未答</span>
              <b>{total - answeredCount}</b>
            </div>
            <div>
              <span>已标记</span>
              <b>{flaggedCount}</b>
            </div>
          </div>
          <p className="modal-copy">
            交卷后立即判分并生成答卷解析，本场考试不能再次修改。当前剩余时间 {formatCountdown(remaining)}。
          </p>
          <div className="modal-actions modal-actions--stack">
            <button type="button" className="btn btn--accent btn--block" onClick={() => submitExam(false)}>
              <CheckCircle2 size={17} />
              确认交卷
            </button>
            <button type="button" className="btn btn--outline btn--block" onClick={() => setConfirmOpen(false)}>
              继续答题
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export function ExamPage() {
  const params = useParams();
  if (!isBank(params.bank)) return <Navigate to="/exam" replace />;
  return <ExamSessionView key={params.bank} bank={params.bank} />;
}
