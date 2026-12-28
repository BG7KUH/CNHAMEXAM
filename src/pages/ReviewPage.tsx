import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  Flag,
  RotateCcw,
  Star,
  Trash2
} from '../components/Icons';
import type { Bank, BankFilter, Question, ReviewKind, WrongEntry } from '../types';
import { useStore, removeWrong, setWrongMastered, toggleFavorite, toggleFlag } from '../lib/store';
import { indexByQid, useQuestions } from '../lib/questions';
import { BANK_LIST, BANK_ORDER, topicName } from '../lib/meta';
import { getOverallStats } from '../lib/selectors';
import { cx, formatRelative } from '../lib/utils';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';
import { QuestionCard } from '../components/QuestionCard';

const TAB_META: Record<ReviewKind, { label: string; sub: string; icon: typeof RotateCcw; emptyTitle: string; emptyDesc: string }> = {
  wrong: {
    label: '错题本',
    sub: '答错自动收录 · 连对两次掌握',
    icon: RotateCcw,
    emptyTitle: '还没有错题',
    emptyDesc: '练习或模考中答错的题会自动出现在这里。先去练几道，错题本会自己长出来。'
  },
  favorites: {
    label: '收藏夹',
    sub: '随手收藏的重点题',
    icon: Star,
    emptyTitle: '收藏夹还是空的',
    emptyDesc: '做题时点击题目右上角的星标，或在键盘上按 F，就能把重点题收进这里。'
  },
  flagged: {
    label: '标记题',
    sub: '做题时插下的路标',
    icon: Flag,
    emptyTitle: '还没有标记题目',
    emptyDesc: '遇到拿不准或想回头再看一眼的题，点一下「标记」或按 G，它们就会出现在这里。'
  }
};

interface ReviewRow {
  qid: string;
  question: Question;
  ts: number;
  wrong?: WrongEntry;
}

function StreakDots({ streak }: { streak: number }) {
  return (
    <span className="streak-dots" aria-label={`连续答对 ${streak} 次，共需 2 次`}>
      <i className={streak >= 1 ? 'is-on' : ''} />
      <i className={streak >= 2 ? 'is-on' : ''} />
      <em>{streak}/2</em>
    </span>
  );
}

export function ReviewPage() {
  const { data } = useStore();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { questions, loading } = useQuestions(BANK_ORDER);

  const tabParam = searchParams.get('tab');
  const tab: ReviewKind = tabParam === 'favorites' || tabParam === 'flagged' ? tabParam : 'wrong';
  const bankParam = searchParams.get('bank');
  const bank: BankFilter = bankParam === 'A' || bankParam === 'B' || bankParam === 'C' ? bankParam : 'all';

  const [wrongView, setWrongView] = useState<'active' | 'mastered'>('active');
  const [limit, setLimit] = useState(40);
  const [preview, setPreview] = useState<Question | null>(null);

  const qMap = useMemo(() => indexByQid(questions), [questions]);
  const overall = getOverallStats(data);

  useEffect(() => {
    setLimit(40);
  }, [tab, bank, wrongView]);

  const setQuery = (nextTab: ReviewKind, nextBank: BankFilter) => {
    const params: Record<string, string> = { tab: nextTab };
    if (nextBank !== 'all') params.bank = nextBank;
    setSearchParams(params);
  };

  const switchTab = (next: ReviewKind) => {
    if (next === 'wrong') setWrongView('active');
    setQuery(next, bank);
  };

  // Bank-agnostic counts for the book switcher and wrong-book tabs.
  const allWrong: ReviewRow[] = [];
  const allWrongMastered: ReviewRow[] = [];
  Object.entries(data.wrong).forEach(([qid, entry]) => {
    const question = qMap.get(qid);
    if (!question) return;
    const row: ReviewRow = { qid, question, ts: entry.lastAt, wrong: entry };
    if (entry.mastered) allWrongMastered.push(row);
    else allWrong.push(row);
  });
  allWrong.sort((a, b) => b.ts - a.ts);
  allWrongMastered.sort((a, b) => b.ts - a.ts);

  const matchesBank = (question: Question) => bank === 'all' || question.bank === bank;
  const wrongActive = allWrong.filter((row) => matchesBank(row.question));
  const wrongMastered = allWrongMastered.filter((row) => matchesBank(row.question));

  const favorites: ReviewRow[] = Object.entries(data.favorites)
    .map(([qid, ts]) => {
      const question = qMap.get(qid);
      return question ? { qid, question, ts } : null;
    })
    .filter((row): row is ReviewRow => row !== null && matchesBank(row.question))
    .sort((a, b) => b.ts - a.ts);

  const flagged: ReviewRow[] = Object.entries(data.flags)
    .map(([qid, ts]) => {
      const question = qMap.get(qid);
      return question ? { qid, question, ts } : null;
    })
    .filter((row): row is ReviewRow => row !== null && matchesBank(row.question))
    .sort((a, b) => b.ts - a.ts);

  const visibleRows = tab === 'wrong' ? (wrongView === 'active' ? wrongActive : wrongMastered) : tab === 'favorites' ? favorites : flagged;
  const startCount = tab === 'wrong' ? allWrong.filter((row) => matchesBank(row.question)).length : visibleRows.length;
  const startLabel =
    tab === 'wrong'
      ? `重练待巩固（${startCount}）`
      : tab === 'favorites'
        ? `练习收藏（${startCount}）`
        : `练习标记（${startCount}）`;

  const startSession = () => {
    if (startCount === 0) return;
    navigate(`/review/study/${tab}?bank=${bank}`);
  };

  const resetBank = () => setQuery(tab, 'all');

  const renderEmpty = () => {
    const meta = TAB_META[tab];
    if (tab === 'wrong') {
      if (wrongView === 'active') {
        const hasMastered = allWrongMastered.length > 0;
        const hasOtherBank = bank !== 'all' && allWrong.length > 0;
        return (
          <EmptyState
            icon={<CheckCircle2 size={28} />}
            title={hasOtherBank ? '当前类别下没有待巩固的错题' : hasMastered ? '待巩固的错题已经清零' : meta.emptyTitle}
            description={
              hasOtherBank
                ? '换一个类别看看，或者去做一组新的练习。'
                : hasMastered
                  ? `已经有 ${allWrongMastered.length} 道错题被你连续答对两次，收进了「已掌握」。`
                  : meta.emptyDesc
            }
            action={
              <>
                {hasOtherBank && (
                  <button type="button" className="btn btn--outline" onClick={resetBank}>查看全部类别</button>
                )}
                {!hasOtherBank && hasMastered && (
                  <button type="button" className="btn btn--outline" onClick={() => setWrongView('mastered')}>查看已掌握</button>
                )}
                <button type="button" className="btn btn--primary" onClick={() => navigate('/practice')}>
                  去练习
                  <ArrowRight size={16} />
                </button>
              </>
            }
          />
        );
      }
      return (
        <EmptyState
          icon={<RotateCcw size={28} />}
          title={bank !== 'all' && allWrongMastered.length > 0 ? '当前类别下没有已掌握的错题' : '还没有已掌握的错题'}
          description="错题重练时连续答对 2 次，会自动从「待巩固」移到这里。之后如果又答错，它会回到待巩固。"
          action={
            <>
              {bank !== 'all' && allWrongMastered.length > 0 && (
                <button type="button" className="btn btn--outline" onClick={resetBank}>查看全部类别</button>
              )}
              <button type="button" className="btn btn--primary" onClick={() => setWrongView('active')}>
                查看待巩固
                <ArrowRight size={16} />
              </button>
            </>
          }
        />
      );
    }
    const otherBankExists = bank !== 'all' && (tab === 'favorites' ? Object.keys(data.favorites).length > 0 : Object.keys(data.flags).length > 0);
    return (
      <EmptyState
        icon={tab === 'favorites' ? <Star size={28} /> : <Flag size={28} />}
        title={otherBankExists ? `当前类别下没有${tab === 'favorites' ? '收藏' : '标记'}的题目` : meta.emptyTitle}
        description={otherBankExists ? '换一个类别看看，或者去做几道新题。' : meta.emptyDesc}
        action={
          <>
            {otherBankExists && (
              <button type="button" className="btn btn--outline" onClick={resetBank}>查看全部类别</button>
            )}
            <button type="button" className="btn btn--primary" onClick={() => navigate('/practice')}>
              去练习
              <ArrowRight size={16} />
            </button>
          </>
        }
      />
    );
  };

  return (
    <div className="page-shell">
      <section className="container page-head">
        <div className="page-head-main">
          <div className="eyebrow">QUESTION BOOKS</div>
          <h1 className="page-title">
            题本<span className="title-dot">.</span>
          </h1>
          <p className="page-desc">
            做错的题、收藏的重点和标记的疑问，都收在这里。错题重练连续答对 2 次自动归入「已掌握」，再答错会回到「待巩固」。
          </p>
        </div>
        <div className="review-head-total">
          <span>共收录</span>
          <b>{overall.wrongActive + overall.wrongMastered + overall.favorites + overall.flags}</b>
          <span>条题目记录</span>
        </div>
      </section>

      <section className="container review-body">
        <div className="review-tabs" role="tablist" aria-label="题本分类">
          {(Object.keys(TAB_META) as ReviewKind[]).map((key) => {
            const item = TAB_META[key];
            const Icon = item.icon;
            const primaryCount =
              key === 'wrong' ? allWrong.length : key === 'favorites' ? Object.keys(data.favorites).length : Object.keys(data.flags).length;
            const sub =
              key === 'wrong'
                ? `待巩固 ${allWrong.length} · 已掌握 ${allWrongMastered.length}`
                : key === 'favorites'
                  ? `共收藏 ${Object.keys(data.favorites).length} 道`
                  : `共标记 ${Object.keys(data.flags).length} 道`;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                className={cx('review-tab', tab === key && 'is-active', `review-tab--${key}`)}
                onClick={() => switchTab(key)}
              >
                <span className="review-tab-icon"><Icon size={19} /></span>
                <span className="review-tab-text">
                  <b>{item.label}</b>
                  <small>{sub}</small>
                </span>
                <span className="review-tab-count">{primaryCount}</span>
              </button>
            );
          })}
        </div>

        <div className="review-toolbar review-toolbar--top">
          <div className="bank-filter" role="group" aria-label="按考试类别筛选">
            <span className="bank-filter-label">类别</span>
            <button
              type="button"
              className={cx('filter-chip', bank === 'all' && 'is-active')}
              onClick={() => setQuery(tab, 'all')}
            >
              全部
            </button>
            {BANK_LIST.map((item) => (
              <button
                key={item.code}
                type="button"
                className={cx('filter-chip', bank === item.code && 'is-active')}
                onClick={() => setQuery(tab, item.code as Bank)}
              >
                {item.code} 类
              </button>
            ))}
          </div>
          <button type="button" className="btn btn--primary" disabled={startCount === 0} onClick={startSession}>
            {startLabel}
            <ArrowRight size={17} />
          </button>
        </div>

        {tab === 'wrong' && (
          <div className="wrong-subtabs">
            <div className="wrong-subtab-buttons" role="tablist" aria-label="错题状态">
              <button
                type="button"
                role="tab"
                aria-selected={wrongView === 'active'}
                className={cx(wrongView === 'active' && 'is-active')}
                onClick={() => setWrongView('active')}
              >
                待巩固 <span>{wrongActive.length}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={wrongView === 'mastered'}
                className={cx(wrongView === 'mastered' && 'is-active')}
                onClick={() => setWrongView('mastered')}
              >
                已掌握 <span>{wrongMastered.length}</span>
              </button>
            </div>
            <span className="wrong-subtab-hint">连续答对 2 次自动掌握</span>
          </div>
        )}

        {loading ? (
          <div className="review-loading">
            <div className="skeleton skeleton--row" />
            <div className="skeleton skeleton--row" />
            <div className="skeleton skeleton--row" />
          </div>
        ) : visibleRows.length === 0 ? (
          renderEmpty()
        ) : (
          <>
            <div className="review-list">
              {visibleRows.slice(0, limit).map((row) => {
                const { question, wrong } = row;
                const isWrongTab = tab === 'wrong';
                const mastered = Boolean(wrong?.mastered);
                return (
                  <article className="review-item" key={row.qid}>
                    <div className="review-item-main">
                      <div className="review-item-meta">
                        <span className={`bank-mark bank-mark--${question.bank}`}>{question.bank}</span>
                        <span className="review-code">J · {question.j || '—'}</span>
                        <span className={cx('chip', question.type === 'multiple' ? 'chip--multi' : 'chip--single')}>
                          {question.type === 'multiple' ? '多选' : '单选'}
                        </span>
                        <span className="review-topic">{topicName(question.topic)}</span>
                        {isWrongTab && (
                          <span className={cx('status-pill', mastered ? 'status-pill--mastered' : 'status-pill--active')}>
                            {mastered ? '已掌握' : '待巩固'}
                          </span>
                        )}
                      </div>
                      <h3 className="review-item-q">{question.question}</h3>
                      <div className="review-item-info">
                        {isWrongTab && wrong && (
                          <>
                            <span className="info-strong">答错 {wrong.count} 次</span>
                            <StreakDots streak={wrong.streak} />
                            <span>{mastered ? `掌握于 ${formatRelative(wrong.masteredAt ?? wrong.lastAt)}` : `最近答错 ${formatRelative(wrong.lastAt)}`}</span>
                          </>
                        )}
                        {tab === 'favorites' && (
                          <>
                            <span className="info-star"><Star size={13} fill="currentColor" /> 收藏</span>
                            <span>收藏于 {formatRelative(row.ts)}</span>
                          </>
                        )}
                        {tab === 'flagged' && (
                          <>
                            <span className="info-flag"><Flag size={13} fill="currentColor" /> 标记</span>
                            <span>标记于 {formatRelative(row.ts)}</span>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="review-item-actions">
                      <button type="button" className="btn btn--outline btn--sm" onClick={() => setPreview(question)}>
                        <Eye size={15} />
                        查看解析
                      </button>
                      {isWrongTab && wrong && (
                        mastered ? (
                          <button type="button" className="btn btn--ghost btn--sm" onClick={() => setWrongMastered(row.qid, false)}>
                            <RotateCcw size={14} />
                            重新巩固
                          </button>
                        ) : (
                          <button type="button" className="btn btn--ghost btn--sm" onClick={() => removeWrong(row.qid)}>
                            <Trash2 size={14} />
                            移出
                          </button>
                        )
                      )}
                      {tab === 'favorites' && (
                        <button type="button" className="btn btn--ghost btn--sm" onClick={() => toggleFavorite(row.qid)}>
                          <Trash2 size={14} />
                          取消收藏
                        </button>
                      )}
                      {tab === 'flagged' && (
                        <button type="button" className="btn btn--ghost btn--sm" onClick={() => toggleFlag(row.qid)}>
                          <Trash2 size={14} />
                          取消标记
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
            {visibleRows.length > limit && (
              <div className="load-more">
                <button type="button" className="btn btn--outline" onClick={() => setLimit((value) => value + 40)}>
                  加载更多（还有 {visibleRows.length - limit} 道）
                </button>
              </div>
            )}
          </>
        )}
      </section>

      <Modal
        open={Boolean(preview)}
        onClose={() => setPreview(null)}
        eyebrow={preview ? `${preview.bank} 类 · ${preview.type === 'multiple' ? '多选题' : '单选题'} · J ${preview.j}` : undefined}
        title="题目解析"
        size="md"
        className="preview-modal"
      >
        {preview && (
          <QuestionCard
            question={preview}
            numberLabel={`第 ${preview.id.split('-').pop()} 题`}
            mode="review"
            selected={[]}
            showFeedback={false}
            favorite={Boolean(data.favorites[preview.qid])}
            flagged={Boolean(data.flags[preview.qid])}
            onToggleFavorite={() => toggleFavorite(preview.qid)}
            onToggleFlag={() => toggleFlag(preview.qid)}
          />
        )}
      </Modal>
    </div>
  );
}
