import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  ChevronRight,
  Flag,
  History,
  RotateCcw,
  Shuffle,
  Star,
  Timer
} from '../components/Icons';
import { useStore } from '../lib/store';
import { getBankStats } from '../lib/selectors';
import { BANK_LIST, BANK_META } from '../lib/meta';
import { cx, formatCountdown, formatRelative } from '../lib/utils';
import type { Bank } from '../types';

function isBank(value: string | null): value is Bank {
  return value === 'A' || value === 'B' || value === 'C';
}

export function HomePage() {
  const { data } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawBank = searchParams.get('bank');
  const bank: Bank = isBank(rawBank) ? rawBank : 'A';
  const meta = BANK_META[bank];
  const stats = getBankStats(data, bank);
  const now = Date.now();

  const practice = data.practiceSessions[bank];
  const seqSession = practice?.mode === 'sequential' ? practice : null;
  const randomSession = practice?.mode === 'random' ? practice : null;
  const exam = data.examSessions[bank];
  const examRemaining = exam ? exam.endAt - now : 0;
  const examActive = Boolean(exam && examRemaining > 0);
  const examExpired = Boolean(exam && examRemaining <= 0);

  const sessionDetail = (session: NonNullable<typeof practice>) =>
    `上次练到第 ${Math.min(session.index + 1, session.order.length)} 题 · 已答 ${Object.keys(session.answers).length} 题 · ${formatRelative(session.updatedAt, now)}`;

  const seqLink = seqSession ? `/practice/${bank}?mode=sequential&resume=1` : `/practice/${bank}?mode=sequential`;
  const randomLink = randomSession ? `/practice/${bank}?mode=random&resume=1` : `/practice/${bank}?mode=random`;
  const examLink = examActive ? `/exam/${bank}?resume=1` : `/exam/${bank}`;

  const examTitle = examActive ? '继续模拟考试' : examExpired ? '结算上一场考试' : '模拟考试';
  const examSub = examActive
    ? `进行中 · 已答 ${Object.keys(exam?.answers ?? {}).length} / ${exam?.refs.length ?? meta.rule.total} 题 · 剩余 ${formatCountdown(examRemaining)}`
    : examExpired
      ? '上一场考试已超时，点击结算成绩'
      : `随机抽取 ${meta.rule.total} 题（单选 ${meta.rule.singles} + 多选 ${meta.rule.multiples}）· ${meta.rule.minutes} 分钟 · ${meta.rule.pass} 分合格`;

  const selectBank = (next: Bank) => {
    if (next === bank) return;
    setSearchParams(next === 'A' ? {} : { bank: next }, { replace: true });
  };

  const reviewTiles: Array<{
    key: string;
    to: string;
    icon: typeof Star;
    label: string;
    count: number | null;
    tone: 'red' | 'amber' | 'orange' | 'teal';
  }> = [
    {
      key: 'wrong',
      to: `/review?tab=wrong&bank=${bank}`,
      icon: RotateCcw,
      label: '我的错题',
      count: stats.wrongActive,
      tone: 'red'
    },
    {
      key: 'favorites',
      to: `/review?tab=favorites&bank=${bank}`,
      icon: Star,
      label: '我的收藏',
      count: stats.favorites,
      tone: 'amber'
    },
    {
      key: 'flagged',
      to: `/review?tab=flagged&bank=${bank}`,
      icon: Flag,
      label: '标记题',
      count: stats.flags,
      tone: 'orange'
    },
    {
      key: 'exams',
      to: '/me',
      icon: History,
      label: '模考记录',
      count: data.examHistory.filter((attempt) => attempt.bank === bank).length,
      tone: 'teal'
    }
  ];

  return (
    <div className="home-simple">
      <section className="home-intro">
        <div className="container">
          <div className="eyebrow">CN HAM EXAM · 2025 QUESTION BANK</div>
          <h1 className="home-intro-title">
            选好类别，直接开始<span className="title-dot">.</span>
          </h1>
          <p className="home-intro-lead">
            中国业余无线电台 A / B / C 类操作技术能力验证。顺序练、随机练、限时模考，
            错题自动进本，所有记录只留在这台设备。
          </p>
        </div>
      </section>

      <section className="container home-stage">
        <div className="bank-tabs" role="tablist" aria-label="选择考试类别">
          {BANK_LIST.map((item) => {
            const active = item.code === bank;
            return (
              <button
                key={item.code}
                type="button"
                role="tab"
                id={`bank-tab-${item.code}`}
                aria-selected={active}
                aria-controls="bank-panel"
                className={cx('bank-tab', `bank-tab--${item.code}`, active && 'is-active')}
                onClick={() => selectBank(item.code)}
              >
                <span className="bank-tab-code">{item.code}</span>
                <span className="bank-tab-text">
                  <b>
                    <span className="bank-tab-long">{item.name}</span>
                    <span className="bank-tab-short">{item.code} 类</span>
                  </b>
                  <small>
                    {item.questionCount} 题
                    <span className="bank-tab-stage"> · {item.stage}</span>
                  </small>
                </span>
              </button>
            );
          })}
        </div>

        <div
          className="bank-panel"
          id="bank-panel"
          role="tabpanel"
          aria-labelledby={`bank-tab-${bank}`}
        >
          <header className="bank-panel-head">
            <span className={`bank-badge bank-badge--${bank}`} aria-hidden="true">
              {bank}
            </span>
            <div className="bank-panel-copy">
              <div className="eyebrow eyebrow--muted">
                {meta.en} · {meta.stage}
              </div>
              <h2>{meta.name}</h2>
              <p>{meta.description}</p>
            </div>
            <dl className="bank-panel-rule">
              <div>
                <dt>模考题数</dt>
                <dd>
                  {meta.rule.total}
                  <small> 题</small>
                </dd>
              </div>
              <div>
                <dt>考试时长</dt>
                <dd>
                  {meta.rule.minutes}
                  <small> 分钟</small>
                </dd>
              </div>
              <div>
                <dt>合格线</dt>
                <dd>
                  {meta.rule.pass}
                  <small> 分</small>
                </dd>
              </div>
            </dl>
          </header>

          <div className="bank-panel-body">
            <section className="home-group" aria-label="练习">
              <div className="home-group-head">
                <h3>练习</h3>
                <span>共 {meta.questionCount} 题</span>
              </div>
              <div className="home-rows">
                <Link to={seqLink} className="home-row">
                  <span className="home-row-icon home-row-icon--ink">
                    <BookOpen size={20} />
                  </span>
                  <span className="home-row-text">
                    <b>{seqSession ? '继续顺序练习' : '顺序练习'}</b>
                    <small>{seqSession ? sessionDetail(seqSession) : '从第一题开始，按题库顺序逐题练习'}</small>
                  </span>
                  <ChevronRight size={18} className="home-row-arrow" />
                </Link>

                <Link to={randomLink} className="home-row">
                  <span className="home-row-icon">
                    <Shuffle size={20} />
                  </span>
                  <span className="home-row-text">
                    <b>{randomSession ? '继续随机练习' : '随机练习'}</b>
                    <small>{randomSession ? sessionDetail(randomSession) : '打乱顺序抽着练，每次顺序都不一样'}</small>
                  </span>
                  <ChevronRight size={18} className="home-row-arrow" />
                </Link>

                <Link to={examLink} className="home-row home-row--exam">
                  <span className="home-row-icon home-row-icon--orange">
                    <Timer size={20} />
                  </span>
                  <span className="home-row-text">
                    <b>{examTitle}</b>
                    <small>{examSub}</small>
                  </span>
                  <span className="home-row-cta">
                    {examActive ? '继续' : examExpired ? '去结算' : '进考场'}
                    <ArrowRight size={15} />
                  </span>
                </Link>
              </div>
            </section>

            <section className="home-group" aria-label="复习">
              <div className="home-group-head">
                <h3>复习</h3>
                <Link to={`/review?bank=${bank}`} className="home-group-link">
                  全部题本
                  <ArrowRight size={13} />
                </Link>
              </div>
              <div className="home-tiles">
                {reviewTiles.map((tile) => {
                  const Icon = tile.icon;
                  return (
                    <Link to={tile.to} key={tile.key} className="home-tile">
                      <span className={`home-tile-icon home-tile-icon--${tile.tone}`}>
                        <Icon size={20} />
                        {tile.count !== null && tile.count > 0 && (
                          <i className="home-tile-badge">{tile.count > 99 ? '99+' : tile.count}</i>
                        )}
                      </span>
                      <span className="home-tile-label">{tile.label}</span>
                    </Link>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      </section>
    </div>
  );
}
