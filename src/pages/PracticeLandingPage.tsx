import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Lightbulb,
  ListOrdered,
  RotateCcw,
  Save,
  Shuffle,
  Timer
} from '../components/Icons';
import { useStore } from '../lib/store';
import { getBankStats } from '../lib/selectors';
import { BANK_LIST } from '../lib/meta';
import type { Bank, PracticeMode } from '../types';
import { formatRelative } from '../lib/utils';

function BankPracticeCard({ bank, mode }: { bank: Bank; mode: PracticeMode }) {
  const { data } = useStore();
  const meta = BANK_LIST.find((item) => item.code === bank)!;
  const stats = getBankStats(data, bank);
  const session = data.practiceSessions[bank];
  const progress = Math.min(100, Math.round((stats.practiced / meta.questionCount) * 100));
  const modeLabel = mode === 'random' ? '随机练习' : '顺序练习';
  const sessionModeLabel = session ? (session.mode === 'random' ? '随机练习' : '顺序练习') : '';

  return (
    <article className={`practice-bank practice-bank--${bank}`}>
      <div className="practice-bank-head">
        <div className="bank-tile bank-tile--sm">
          <span className="bank-letter">{bank}</span>
        </div>
        <div className="practice-bank-title">
          <span className="eyebrow">{meta.en} · {meta.stage}</span>
          <h3>{meta.name}</h3>
        </div>
        <span className="practice-count">
          <b>{meta.questionCount}</b> 题
        </span>
      </div>

      <div className="practice-bank-progress">
        <div className="bank-progress-top">
          <span>已练题目</span>
          <span>
            <b>{stats.practiced}</b> / {meta.questionCount}
          </span>
        </div>
        <div className="bar bar--lg">
          <span style={{ width: `${progress}%` }} />
        </div>
        <div className="practice-mini-stats">
          <span>正确率 <b>{stats.accuracy === null ? '—' : `${Math.round(stats.accuracy * 100)}%`}</b></span>
          <span>待巩固错题 <b className={stats.wrongActive > 0 ? 'is-red' : ''}>{stats.wrongActive}</b></span>
          <span>收藏 <b>{stats.favorites}</b></span>
        </div>
      </div>

      {session && (
        <div className="resume-note">
          <span className="resume-dot" />
          <div>
            <b>有一场未完成的{sessionModeLabel}</b>
            <small>
              停在第 {session.index + 1} / {session.order.length} 题 · 已答 {Object.keys(session.answers).length} 题 · {formatRelative(session.updatedAt)}
            </small>
          </div>
        </div>
      )}

      <div className="practice-bank-actions">
        {session ? (
          <>
            <Link to={`/practice/${bank}?mode=${session.mode}&resume=1`} className="btn btn--primary">
              继续上次练习
              <ArrowRight size={17} />
            </Link>
            <Link to={`/practice/${bank}?mode=${mode}&restart=1`} className="btn btn--outline">
              <RotateCcw size={15} />
              重新开始{modeLabel}
            </Link>
          </>
        ) : (
          <>
            <Link to={`/practice/${bank}?mode=${mode}`} className="btn btn--primary">
              开始{modeLabel}
              <ArrowRight size={17} />
            </Link>
            <Link to={`/exam/${bank}`} className="btn btn--ghost">
              <Timer size={16} />
              模拟考试
            </Link>
          </>
        )}
      </div>
    </article>
  );
}

export function PracticeLandingPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const mode: PracticeMode = searchParams.get('mode') === 'random' ? 'random' : 'sequential';

  return (
    <div className="page-shell">
      <section className="container page-head">
        <div className="page-head-main">
          <div className="eyebrow">PRACTICE WORKSPACE</div>
          <h1 className="page-title">
            {mode === 'random' ? '随机练习' : '顺序练习'}
            <span className="title-dot">.</span>
          </h1>
          <p className="page-desc">
            {mode === 'random'
              ? '把整个题库打乱顺序，随时可能遇到任何章节的题目，适合检验综合掌握程度。'
              : '按照题库原有顺序逐题作答，提交后立即查看正确答案、详细解析与速记提示。'}
          </p>
        </div>
        <div className="mode-switch" role="tablist" aria-label="练习模式">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'sequential'}
            className={mode === 'sequential' ? 'is-active' : ''}
            onClick={() => setSearchParams({ mode: 'sequential' })}
          >
            <ListOrdered size={17} />
            顺序练习
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'random'}
            className={mode === 'random' ? 'is-active' : ''}
            onClick={() => setSearchParams({ mode: 'random' })}
          >
            <Shuffle size={16} />
            随机练习
          </button>
        </div>
      </section>

      <section className="container practice-grid">
        {BANK_LIST.map((meta) => (
          <BankPracticeCard key={meta.code} bank={meta.code} mode={mode} />
        ))}
      </section>

      <section className="container section section--last">
        <div className="practice-notes">
          <div className="note-card">
            <span className="note-icon note-icon--orange"><Lightbulb size={20} /></span>
            <h3>答完就有解析</h3>
            <p>每道题提交后立即显示正确答案、详细解析和一句速记，不用来回翻资料。</p>
          </div>
          <div className="note-card">
            <span className="note-icon note-icon--red"><RotateCcw size={20} /></span>
            <h3>错题自动归档</h3>
            <p>答错的题自动进入错题本；重练时连续答对 2 次，自动归入「已掌握」。</p>
          </div>
          <div className="note-card">
            <span className="note-icon note-icon--teal"><Save size={20} /></span>
            <h3>进度自动保存</h3>
            <p>每选一个答案都会写入本机浏览器，关掉页面再回来也能继续上次的位置。</p>
          </div>
        </div>
        <div className="shortcut-band">
          <div className="shortcut-band-title">
            <BookOpen size={18} />
            键盘快捷键
          </div>
          <div className="shortcut-list">
            <span><kbd>1</kbd>–<kbd>4</kbd> / <kbd>A</kbd>–<kbd>D</kbd> 选择选项</span>
            <span><kbd>Enter</kbd> 提交多选 / 下一题</span>
            <span><kbd>←</kbd> <kbd>→</kbd> 上一题 / 下一题</span>
            <span><kbd>F</kbd> 收藏</span>
            <span><kbd>G</kbd> 标记</span>
          </div>
          <span className="shortcut-tip"><CheckCircle2 size={15} /> 移动端请使用页面按钮</span>
        </div>
      </section>
    </div>
  );
}
