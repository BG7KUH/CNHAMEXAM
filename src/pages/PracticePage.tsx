import { useEffect, useRef, useState } from 'react';
import { Navigate, Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flag,
  Grid3X3,
  RotateCcw,
  Search,
  Star
} from '../components/Icons';
import type { Bank, PracticeMode, PracticeSession, Question } from '../types';
import {
  clearPracticeSession,
  setAutoNext,
  setPracticeIndex,
  startPracticeSession,
  store,
  submitPracticeAnswer,
  toggleFavorite,
  toggleFlag,
  useStore
} from '../lib/store';
import { useQuestions } from '../lib/questions';
import { BANK_META } from '../lib/meta';
import {
  clamp,
  cx,
  formatDurationCn,
  isBank,
  isCorrect
} from '../lib/utils';
import { Modal } from '../components/Modal';
import { Switch } from '../components/Switch';
import { QuestionCard } from '../components/QuestionCard';

type SheetFilter = 'all' | 'unanswered' | 'wrong' | 'favorite' | 'flagged';

const FILTER_LABELS: Array<{ key: SheetFilter; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'unanswered', label: '未答' },
  { key: 'wrong', label: '错题' },
  { key: 'favorite', label: '收藏' },
  { key: 'flagged', label: '标记' }
];

function scrollTopSmooth() {
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
}

interface StudySheetProps {
  bank: Bank;
  session: PracticeSession;
  questions: Question[];
  currentPos: number;
  filter: SheetFilter;
  onFilterChange: (filter: SheetFilter) => void;
  onGoTo: (position: number) => void;
}

function StudySheet({ bank, session, questions, currentPos, filter, onFilterChange, onGoTo }: StudySheetProps) {
  const { data } = useStore();
  const [jumpQuery, setJumpQuery] = useState('');
  const [jumpError, setJumpError] = useState('');
  const total = session.order.length;
  const answeredCount = Object.keys(session.answers).length;
  const correctCount = Object.values(session.answers).filter((item) => item.correct).length;

  const positions = session.order.map((_, position) => position);
  const filtered = positions.filter((position) => {
    const answer = session.answers[position];
    const question = questions[session.order[position]];
    if (!question) return false;
    switch (filter) {
      case 'unanswered':
        return !answer;
      case 'wrong':
        return Boolean(answer && !answer.correct);
      case 'favorite':
        return Boolean(data.favorites[question.qid]);
      case 'flagged':
        return Boolean(data.flags[question.qid]);
      default:
        return true;
    }
  });

  const handleJump = (event: React.FormEvent) => {
    event.preventDefault();
    const raw = jumpQuery.trim();
    if (!raw) return;
    let target = -1;
    if (/^\d+$/.test(raw)) {
      const n = Number(raw);
      if (n >= 1 && n <= total) target = n - 1;
    } else {
      const code = raw.toUpperCase();
      target = session.order.findIndex((ref) => (questions[ref]?.j ?? '').toUpperCase() === code);
    }
    if (target < 0) {
      setJumpError('没有找到对应题目，请输入 1–' + total + ' 的题号或 J 码。');
      return;
    }
    setJumpError('');
    setJumpQuery('');
    onGoTo(target);
  };

  return (
    <div className="study-sheet">
      <div className="side-top">
        <div>
          <div className="eyebrow">ANSWER SHEET</div>
          <h3>答题卡</h3>
        </div>
        <span className="side-count">
          <b>{answeredCount}</b>/{total}
        </span>
      </div>

      <div className="side-stats">
        <div>
          <span>正确</span>
          <b className="is-pass">{correctCount}</b>
        </div>
        <div>
          <span>错误</span>
          <b className="is-red">{answeredCount - correctCount}</b>
        </div>
        <div>
          <span>正确率</span>
          <b>{answeredCount > 0 ? `${Math.round((correctCount / answeredCount) * 100)}%` : '—'}</b>
        </div>
      </div>

      <div className="sheet-filters" role="tablist" aria-label="答题卡筛选">
        {FILTER_LABELS.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={filter === item.key}
            className={cx(filter === item.key && 'is-active')}
            onClick={() => onFilterChange(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="sheet-grid sheet-grid--study">
        {filtered.map((position) => {
          const answer = session.answers[position];
          const question = questions[session.order[position]];
          const isFavorite = Boolean(data.favorites[question.qid]);
          const isFlagged = Boolean(data.flags[question.qid]);
          return (
            <button
              key={position}
              type="button"
              className={cx(
                'sheet-cell',
                position === currentPos && 'is-current',
                answer && (answer.correct ? 'is-correct' : 'is-wrong')
              )}
              onClick={() => onGoTo(position)}
              aria-label={`第 ${position + 1} 题${answer ? (answer.correct ? '，已答对' : '，已答错') : '，未作答'}`}
              aria-current={position === currentPos ? 'true' : undefined}
            >
              <span>{position + 1}</span>
              {isFavorite && (
                <i className="cell-mark cell-mark--star">
                  <Star size={8} fill="currentColor" />
                </i>
              )}
              {isFlagged && (
                <i className="cell-mark cell-mark--flag">
                  <Flag size={8} fill="currentColor" />
                </i>
              )}
            </button>
          );
        })}
      </div>
      {filtered.length === 0 && <div className="sheet-empty">这个筛选下暂时没有题目</div>}

      <div className="sheet-legend">
        <span><i className="dot dot--correct" />答对</span>
        <span><i className="dot dot--wrong" />答错</span>
        <span><i className="dot dot--empty" />未答</span>
        <span><i className="dot dot--current" />当前</span>
      </div>

      <form className="jump-form" onSubmit={handleJump}>
        <Search size={15} />
        <input
          value={jumpQuery}
          onChange={(event) => {
            setJumpQuery(event.target.value);
            if (jumpError) setJumpError('');
          }}
          placeholder={`题号 1–${total} 或 J 码`}
          aria-label="跳转到题号或 J 码"
          inputMode="text"
        />
        <button type="submit">定位</button>
      </form>
      {jumpError && <p className="jump-error">{jumpError}</p>}
    </div>
  );
}

interface PracticeSessionViewProps {
  bank: Bank;
}

function PracticeSessionView({ bank }: PracticeSessionViewProps) {
  const { questions, loading, error } = useQuestions([bank]);
  const { data } = useStore();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const session = data.practiceSessions[bank];
  const meta = BANK_META[bank];

  const [phase, setPhase] = useState<'boot' | 'prompt' | 'active'>('boot');
  const [picked, setPicked] = useState<string[]>([]);
  const [sheetFilter, setSheetFilter] = useState<SheetFilter>('all');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const bootRef = useRef(false);

  const urlMode: PracticeMode = searchParams.get('mode') === 'random' ? 'random' : 'sequential';
  const resume = searchParams.get('resume') === '1';
  const restart = searchParams.get('restart') === '1';

  useEffect(() => {
    if (loading || error || questions.length === 0 || bootRef.current) return;
    bootRef.current = true;
    const current = store.getState().data.practiceSessions[bank];
    const valid =
      current &&
      current.order.length === questions.length &&
      current.index >= 0 &&
      current.index < current.order.length &&
      current.order.every((ref) => ref >= 0 && ref < questions.length);

    if (current && !valid) {
      clearPracticeSession(bank);
    }

    if (current && valid && !restart) {
      setPhase(resume ? 'active' : 'prompt');
      return;
    }

    startPracticeSession(bank, urlMode, questions.length);
    if (restart || resume) {
      navigate(`/practice/${bank}?mode=${urlMode}`, { replace: true });
    }
    setPhase('active');
  }, [bank, loading, error, questions, urlMode, resume, restart, navigate]);

  const order = session?.order ?? [];
  const total = order.length;
  const safeIndex = clamp(session?.index ?? 0, 0, Math.max(0, total - 1));
  const questionIndex = order[safeIndex];
  const question = questionIndex !== undefined ? questions[questionIndex] : undefined;
  const answer = session?.answers[safeIndex];
  const submitted = Boolean(answer?.submitted);
  const selected = submitted ? (answer?.selected ?? []) : picked;
  const answeredCount = session ? Object.keys(session.answers).length : 0;
  const correctCount = session ? Object.values(session.answers).filter((item) => item.correct).length : 0;
  const modeLabel = session?.mode === 'random' ? '随机练习' : '顺序练习';
  const active = phase === 'active';

  const currentKey = `${bank}:${safeIndex}:${question?.qid ?? ''}`;
  useEffect(() => {
    setPicked([]);
  }, [currentKey]);

  const goTo = (position: number) => {
    if (total === 0) return;
    const next = clamp(position, 0, total - 1);
    setPicked([]);
    setPracticeIndex(bank, next);
    scrollTopSmooth();
  };

  const openSummary = () => {
    if (!session) return;
    setSummaryOpen(true);
  };

  const goNext = () => {
    if (!active || !question) return;
    if (safeIndex >= total - 1) {
      openSummary();
      return;
    }
    goTo(safeIndex + 1);
  };

  const goPrev = () => {
    if (!active) return;
    if (safeIndex <= 0) return;
    goTo(safeIndex - 1);
  };

  const handleSelect = (key: string) => {
    if (!active || !question || submitted) return;
    if (question.type === 'single') {
      const chosen = [key];
      setPicked([]);
      submitPracticeAnswer(bank, question, chosen, isCorrect(question, chosen));
      return;
    }
    setPicked((previous) =>
      previous.includes(key) ? previous.filter((item) => item !== key) : [...previous, key]
    );
  };

  const handleSubmit = () => {
    if (!active || !question || submitted) return;
    if (question.type !== 'multiple' || picked.length === 0) return;
    submitPracticeAnswer(bank, question, picked, isCorrect(question, picked));
  };

  // Auto advance after a correct answer (optional, never after a wrong answer).
  useEffect(() => {
    if (
      !active ||
      !data.settings.autoNext ||
      !submitted ||
      !answer?.correct ||
      summaryOpen ||
      safeIndex >= total - 1
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      setPicked([]);
      setPracticeIndex(bank, safeIndex + 1);
    }, 950);
    return () => window.clearTimeout(timer);
  }, [active, data.settings.autoNext, submitted, answer?.correct, summaryOpen, safeIndex, total, bank]);

  // Keyboard shortcuts — re-bound after every render so closures stay fresh.
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) return;
      }
      if (document.querySelector('[data-modal-root]')) return;
      if (!active || !question || summaryOpen) return;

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
        else if (question.type === 'multiple' && picked.length > 0) handleSubmit();
        return;
      }
      if (event.key === 'f' || event.key === 'F') {
        toggleFavorite(question.qid);
        return;
      }
      if (event.key === 'g' || event.key === 'G') {
        toggleFlag(question.qid);
        return;
      }
      if (submitted) return;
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
          <p>正在打开 {meta.name} 题库…</p>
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

  if (!session || !question) {
    return <Navigate to="/practice" replace />;
  }

  const isLast = safeIndex >= total - 1;
  const accuracy = answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;
  const summaryRing = 2 * Math.PI * 42;

  const finishAndExit = () => {
    clearPracticeSession(bank);
    navigate('/practice');
  };
  const finishAndReview = () => {
    clearPracticeSession(bank);
    navigate(`/review?tab=wrong&bank=${bank}`);
  };
  const confirmRestart = () => {
    startPracticeSession(bank, urlMode, questions.length);
    navigate(`/practice/${bank}?mode=${urlMode}`, { replace: true });
    setPicked([]);
    setSheetFilter('all');
    setPhase('active');
  };
  const confirmResume = () => {
    if (!session) return;
    navigate(`/practice/${bank}?mode=${session.mode}`, { replace: true });
    setPhase('active');
  };

  return (
    <div className="quiz-page">
      <div className="quiz-topbar">
        <div className="container quiz-topbar-inner">
          <Link to="/practice" className="icon-btn icon-btn--bordered" aria-label="返回练习列表">
            <ArrowLeft size={19} />
          </Link>
          <div className="quiz-title-group">
            <div className="quiz-title">
              <span className={`bank-mark bank-mark--${bank}`}>{bank}</span>
              <span>{meta.name} · {modeLabel}</span>
            </div>
            <div className="quiz-sub">2025 新题库 · 共 {total} 题</div>
          </div>
          <div className="quiz-top-actions">
            <span className="quiz-progress-text">
              已答 <b>{answeredCount}</b> / {total}
            </span>
            <button type="button" className="btn btn--outline btn--sm" onClick={openSummary}>
              结束练习
            </button>
          </div>
        </div>
        <div className="quiz-progress-bar" aria-hidden="true">
          <span style={{ width: `${total > 0 ? (answeredCount / total) * 100 : 0}%` }} />
        </div>
      </div>

      <div className="container study-layout">
        <div className="study-main">
          <QuestionCard
            question={question}
            numberLabel={`第 ${safeIndex + 1} / ${total} 题`}
            mode="study"
            selected={selected}
            submitted={submitted}
            onSelect={handleSelect}
            onSubmit={handleSubmit}
            favorite={Boolean(data.favorites[question.qid])}
            flagged={Boolean(data.flags[question.qid])}
            onToggleFavorite={() => toggleFavorite(question.qid)}
            onToggleFlag={() => toggleFlag(question.qid)}
          />

          <div className="quiz-nav">
            <button type="button" className="btn btn--outline" disabled={safeIndex === 0} onClick={goPrev}>
              <ArrowLeft size={17} />
              上一题
            </button>
            <span className="quiz-nav-mid">
              <b>{safeIndex + 1}</b> / {total}
            </span>
            <button
              type="button"
              className={cx('btn', isLast && submitted ? 'btn--accent' : 'btn--primary')}
              onClick={goNext}
            >
              {isLast ? '完成练习' : '下一题'}
              <ArrowRight size={17} />
            </button>
          </div>
        </div>

        <aside className="study-side">
          <div className="side-card">
            <StudySheet
              bank={bank}
              session={session}
              questions={questions}
              currentPos={safeIndex}
              filter={sheetFilter}
              onFilterChange={setSheetFilter}
              onGoTo={goTo}
            />
          </div>

          <div className="side-card side-card--row">
            <div>
              <b className="side-card-title">答对后自动下一题</b>
              <small className="side-card-sub">答错时停留，方便看完解析</small>
            </div>
            <Switch
              checked={data.settings.autoNext}
              onChange={setAutoNext}
              label="答对后自动下一题"
            />
          </div>

          <div className="side-card keys-card">
            <div className="keys-title">
              <BookOpen size={15} />
              快捷键
            </div>
            <div className="keys-list">
              <span><kbd>1</kbd>–<kbd>4</kbd> 选择</span>
              <span><kbd>Enter</kbd> 提交 / 下一题</span>
              <span><kbd>F</kbd> 收藏</span>
              <span><kbd>G</kbd> 标记</span>
            </div>
          </div>
        </aside>
      </div>

      <nav className="quiz-dock" aria-label="练习操作">
        <div className="quiz-dock-status">
          <div className="quiz-dock-line">
            <span className="quiz-dock-pos">
              第 <b>{safeIndex + 1}</b> / {total} 题
            </span>
            <span className="quiz-dock-meta">
              已答 {answeredCount} · 正确 {correctCount}
            </span>
          </div>
          <div className="quiz-dock-progress" aria-hidden="true">
            <span style={{ width: `${total > 0 ? (answeredCount / total) * 100 : 0}%` }} />
          </div>
        </div>
        <div className="quiz-dock-actions">
          <Link to="/practice" className="dock-item" aria-label="返回练习列表">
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
          <button type="button" className="dock-item is-primary" onClick={goNext}>
            <span className="dock-ico"><ChevronRight size={20} /></span>
            <span>{isLast ? '完成' : '下一题'}</span>
          </button>
          <button type="button" className="dock-item" onClick={openSummary}>
            <span className="dock-ico"><CheckCircle2 size={19} /></span>
            <span>结束</span>
          </button>
        </div>
      </nav>

      <Modal
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        eyebrow={`${meta.name} · ${modeLabel}`}
        title="答题卡"
        size="md"
        className="sheet-modal"
      >
        <StudySheet
          bank={bank}
          session={session}
          questions={questions}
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
        open={phase === 'prompt'}
        onClose={() => navigate('/practice')}
        eyebrow={`${meta.name} · ${modeLabel}`}
        title="继续上次的练习？"
        size="sm"
      >
        <div className="resume-modal">
          <div className="resume-summary">
            <div>
              <span>上次停在第</span>
              <b>{safeIndex + 1}</b>
            </div>
            <div>
              <span>已答</span>
              <b>{answeredCount}</b>
            </div>
            <div>
              <span>正确率</span>
              <b>{answeredCount > 0 ? `${accuracy}%` : '—'}</b>
            </div>
          </div>
          <p className="modal-copy">
            检测到一场未完成的{modeLabel}，你的答案都已保存在本机。继续上次进度，或者按当前选择重新开始。
          </p>
          <div className="modal-actions modal-actions--stack">
            <button type="button" className="btn btn--primary btn--block" onClick={confirmResume}>
              继续上次练习
              <ArrowRight size={17} />
            </button>
            <button type="button" className="btn btn--outline btn--block" onClick={confirmRestart}>
              <RotateCcw size={15} />
              重新开始{urlMode === 'random' ? '随机练习' : '顺序练习'}
            </button>
          </div>
          <p className="modal-fineprint">重新开始不会清空已累计的答题统计、错题本与收藏。</p>
        </div>
      </Modal>

      <Modal
        open={summaryOpen}
        onClose={() => setSummaryOpen(false)}
        eyebrow={`${meta.en} · ${modeLabel}`}
        title={answeredCount >= total ? '全部题目已完成' : '本次练习小结'}
        size="sm"
      >
        <div className="summary-modal">
          <div className="summary-top">
            <div className="summary-ring">
              <svg viewBox="0 0 100 100" aria-hidden="true">
                <circle cx="50" cy="50" r="42" className="ring-track" />
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  className="ring-fill"
                  strokeDasharray={`${(accuracy / 100) * summaryRing} ${summaryRing}`}
                  transform="rotate(-90 50 50)"
                />
              </svg>
              <div className="summary-ring-center">
                <b>{accuracy}%</b>
                <span>正确率</span>
              </div>
            </div>
            <div className="summary-grid">
              <div><span>已答</span><b>{answeredCount}<small> / {total}</small></b></div>
              <div><span>答对</span><b className="is-pass">{correctCount}</b></div>
              <div><span>答错</span><b className="is-red">{answeredCount - correctCount}</b></div>
              <div><span>用时</span><b>{formatDurationCn((Date.now() - session.startedAt) / 1000)}</b></div>
            </div>
          </div>
          <p className="modal-copy">
            {answeredCount >= total
              ? '这一轮题目已经全部作答。错题已自动收进错题本，可以趁热回顾解析。'
              : '进度已自动保存。你可以继续作答，或先结束本轮，之后从练习列表重新开始。'}
          </p>
          <div className="modal-actions modal-actions--stack">
            <button type="button" className="btn btn--primary btn--block" onClick={() => setSummaryOpen(false)}>
              继续练习
              <ArrowRight size={17} />
            </button>
            <div className="summary-two">
              <button type="button" className="btn btn--outline" onClick={finishAndExit}>
                <CheckCircle2 size={15} />
                完成并返回
              </button>
              <button type="button" className="btn btn--ghost" onClick={finishAndReview}>
                去错题本
              </button>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export function PracticePage() {
  const params = useParams();
  if (!isBank(params.bank)) return <Navigate to="/practice" replace />;
  return <PracticeSessionView key={params.bank} bank={params.bank} />;
}
