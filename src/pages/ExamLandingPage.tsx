import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  RotateCcw,
  Shuffle,
  Timer,
  Trophy
} from '../components/Icons';
import { useStore } from '../lib/store';
import { getBankExamStats } from '../lib/selectors';
import { BANK_LIST } from '../lib/meta';
import { formatCountdown, formatRelative } from '../lib/utils';

export function ExamLandingPage() {
  const { data } = useStore();
  const now = Date.now();

  return (
    <div className="page-shell">
      <section className="container page-head">
        <div className="page-head-main">
          <div className="eyebrow">MOCK EXAM ROOM</div>
          <h1 className="page-title">
            模拟考试<span className="title-dot">.</span>
          </h1>
          <p className="page-desc">
            严格按参考规则随机组卷：单选题与多选题分别抽取，限时作答，时间到自动交卷。
            交卷后立即出分，并可逐题查看解析与错题。
          </p>
        </div>
        <div className="exam-head-badge">
          <span className="pulse-dot" />
          <div>
            <b>真实规则组卷</b>
            <small>单选 + 多选 · 限时 · 自动判分</small>
          </div>
        </div>
      </section>

      <section className="container exam-grid">
        {BANK_LIST.map((meta) => {
          const rule = meta.rule;
          const history = getBankExamStats(data.examHistory, meta.code);
          const session = data.examSessions[meta.code];
          const remaining = session ? session.endAt - now : 0;
          const inProgress = Boolean(session && remaining > 0);
          const expired = Boolean(session && remaining <= 0);

          return (
            <article key={meta.code} className={`exam-card exam-card--${meta.code}`}>
              <div className="exam-card-head">
                <div className="bank-tile">
                  <span className="bank-letter">{meta.code}</span>
                  <span className="bank-en">{meta.en}</span>
                </div>
                <span className="exam-stage">{meta.stage}</span>
              </div>

              <h2>{meta.name}模拟考试</h2>
              <p className="exam-card-desc">{meta.description}</p>

              <div className="exam-rule-grid">
                <div>
                  <span>总题数</span>
                  <b>{rule.total}<small> 题</small></b>
                </div>
                <div>
                  <span>考试时长</span>
                  <b>{rule.minutes}<small> 分钟</small></b>
                </div>
                <div>
                  <span>合格线</span>
                  <b>{rule.pass}<small> / {rule.total} 分</small></b>
                </div>
                <div>
                  <span>题型分布</span>
                  <b className="exam-rule-types">单选 {rule.singles} <i /> 多选 {rule.multiples}</b>
                </div>
              </div>

              <div className="exam-history-box">
                <div className="exam-history-icon">
                  <Trophy size={19} />
                </div>
                {history.best ? (
                  <div className="exam-history-text">
                    <b>
                      历史最佳 {history.best.score} / {history.best.total}
                      <span className={history.bestPassed ? 'tag-pass' : 'tag-fail'}>
                        {history.bestPassed ? '已合格' : '未合格'}
                      </span>
                    </b>
                    <small>已模考 {history.attempts} 次 · 通过 {history.passed} 次 · 最近 {formatRelative(history.best.finishedAt, now)}</small>
                  </div>
                ) : (
                  <div className="exam-history-text">
                    <b>还没有模考记录</b>
                    <small>第一次交卷后，这里会记录你的最佳成绩</small>
                  </div>
                )}
              </div>

              {inProgress && session && (
                <div className="exam-live">
                  <span className="exam-live-dot" />
                  <div>
                    <b>考试进行中 · 剩余 {formatCountdown(remaining)}</b>
                    <small>已答 {Object.keys(session.answers).length} / {session.refs.length} 题，计时不会暂停</small>
                  </div>
                </div>
              )}
              {expired && (
                <div className="exam-live exam-live--expired">
                  <AlertTriangle size={18} />
                  <div>
                    <b>上一场考试已超时</b>
                    <small>点击下方按钮结算成绩，或放弃后重新开始</small>
                  </div>
                </div>
              )}

              <div className="exam-card-actions">
                {inProgress ? (
                  <>
                    <Link to={`/exam/${meta.code}?resume=1`} className="btn btn--accent">
                      继续考试
                      <ArrowRight size={17} />
                    </Link>
                    <Link to={`/exam/${meta.code}?restart=1`} className="btn btn--outline">
                      <RotateCcw size={15} />
                      重新开始
                    </Link>
                  </>
                ) : expired ? (
                  <>
                    <Link to={`/exam/${meta.code}`} className="btn btn--primary">
                      去结算成绩
                      <ArrowRight size={17} />
                    </Link>
                    <Link to={`/exam/${meta.code}?restart=1`} className="btn btn--outline">
                      <RotateCcw size={15} />
                      重新开始
                    </Link>
                  </>
                ) : (
                  <>
                    <Link to={`/exam/${meta.code}`} className="btn btn--primary">
                      开始考试
                      <ArrowRight size={17} />
                    </Link>
                    <Link to={`/practice/${meta.code}?mode=sequential`} className="btn btn--ghost">
                      <BookOpen size={16} />
                      先去练习
                    </Link>
                  </>
                )}
              </div>
              <p className="exam-restart-hint">
                {inProgress ? '重新开始会放弃当前试卷，已作答内容不会保留。' : '开始后计时立即启动，中途离开会保留试卷与剩余时间。'}
              </p>
            </article>
          );
        })}
      </section>

      <section className="container section section--last">
        <div className="exam-notice">
          <div className="exam-notice-intro">
            <div className="eyebrow eyebrow--light">BEFORE YOU START</div>
            <h2>考试须知</h2>
            <p>模拟考试只保存在当前浏览器中，不设监考、不限次数。把它当作一次真正的限时演练。</p>
          </div>
          <div className="exam-notice-grid">
            <div className="notice-item">
              <span className="notice-num">01</span>
              <Shuffle size={20} />
              <h3>随机组卷</h3>
              <p>按规则分别抽取单选题与多选题，每次试卷与题序都不相同。</p>
            </div>
            <div className="notice-item">
              <span className="notice-num">02</span>
              <Timer size={20} />
              <h3>限时作答</h3>
              <p>倒计时从点击开始那一刻启动，离开页面也不会暂停，时间到自动交卷。</p>
            </div>
            <div className="notice-item">
              <span className="notice-num">03</span>
              <CheckCircle2 size={20} />
              <h3>严格判分</h3>
              <p>多选题必须与标准答案完全一致才得分；未作答按错误计分，但不进入错题本。</p>
            </div>
            <div className="notice-item">
              <span className="notice-num">04</span>
              <BookOpen size={20} />
              <h3>逐题解析</h3>
              <p>交卷后查看得分、正确率与用时，并可对照每道题的答案、解析与速记。</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
