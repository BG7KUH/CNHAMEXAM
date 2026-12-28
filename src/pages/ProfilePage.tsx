import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Download,
  FileJson,
  Flame,
  HardDrive,
  History,
  Pencil,
  RotateCcw,
  ShieldCheck,
  Star,
  Target,
  Timer,
  Trash2,
  Upload
} from '../components/Icons';
import { useStore, importBackup, resetLearningData, setAutoNext, updateNickname } from '../lib/store';
import { getOverallStats, getTodayStat, getWeek } from '../lib/selectors';
import {
  buildBackup,
  parseBackup,
  sanitizeNickname,
  type ParsedBackup
} from '../lib/storage';
import { BANK_LIST, DAILY_GOAL, TOTAL_QUESTIONS } from '../lib/meta';
import type { Bank } from '../types';
import {
  formatDate,
  formatElapsed,
  formatPercent,
  formatRelative
} from '../lib/utils';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';
import { Switch } from '../components/Switch';

interface PendingImport extends ParsedBackup {
  fileName: string;
}

interface Notice {
  tone: 'ok' | 'error';
  text: string;
}

export function ProfilePage() {
  const { profile, data } = useStore();
  const now = Date.now();
  const overall = getOverallStats(data, now);
  const today = getTodayStat(data, now);
  const coverage = Math.min(100, Math.round((overall.practiced / TOTAL_QUESTIONS) * 100));
  const week = getWeek(data, now);
  const weekTotal = week.reduce((sum, day) => sum + day.total, 0);
  const maxDay = Math.max(1, ...week.map((day) => day.total));
  const todayAccuracy = today.total > 0 ? formatPercent(today.correct, today.total) : '—';

  const continues: Array<{
    key: string;
    bank: Bank;
    title: string;
    detail: string;
    to: string;
    at: number;
    icon: typeof BookOpen;
  }> = [];
  BANK_LIST.forEach((meta) => {
    const session = data.practiceSessions[meta.code];
    if (session) {
      const answered = Object.keys(session.answers).length;
      continues.push({
        key: `practice-${meta.code}`,
        bank: meta.code,
        title: `继续 ${meta.code} 类${session.mode === 'random' ? '随机' : '顺序'}练习`,
        detail: `已答 ${answered} / ${session.order.length} 题 · ${formatRelative(session.updatedAt, now)}`,
        to: `/practice/${meta.code}?mode=${session.mode}&resume=1`,
        at: session.updatedAt,
        icon: BookOpen
      });
    }
    const exam = data.examSessions[meta.code];
    if (exam) {
      const remaining = exam.endAt - now;
      continues.push({
        key: `exam-${meta.code}`,
        bank: meta.code,
        title: `继续 ${meta.code} 类模拟考试`,
        detail:
          remaining > 0
            ? `已答 ${Object.keys(exam.answers).length} / ${exam.refs.length} 题 · 剩余 ${Math.ceil(remaining / 60000)} 分钟`
            : '考试已超时 · 点击结算并查看成绩',
        to: `/exam/${meta.code}${remaining > 0 ? '?resume=1' : ''}`,
        at: exam.updatedAt,
        icon: Timer
      });
    }
  });
  continues.sort((a, b) => b.at - a.at);

  const [nameOpen, setNameOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState(profile.nickname);
  const [nameError, setNameError] = useState('');
  const [pendingImport, setPendingImport] = useState<PendingImport | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setNameDraft(profile.nickname);
  }, [profile.nickname]);

  const openNameModal = () => {
    setNameDraft(profile.nickname);
    setNameError('');
    setNameOpen(true);
  };

  const saveName = () => {
    const cleaned = sanitizeNickname(nameDraft, '');
    if (!cleaned) {
      setNameError('昵称不能为空，请输入 1–16 个字符。');
      return;
    }
    updateNickname(cleaned);
    setNameOpen(false);
    setNotice({ tone: 'ok', text: '昵称已更新。' });
  };

  const handleExport = () => {
    try {
      const backup = buildBackup(profile, data);
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `huotui-shangan-backup-${profile.id}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      setNotice({ tone: 'ok', text: `备份已导出：huotui-shangan-backup-${profile.id}.json` });
    } catch {
      setNotice({ tone: 'error', text: '导出失败，请检查浏览器是否允许下载文件。' });
    }
  };

  const handleFilePicked = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setNotice({ tone: 'error', text: '备份文件超过 8MB，不像是火腿上岸的备份。' });
      return;
    }
    try {
      const text = await file.text();
      const parsed = parseBackup(text);
      setPendingImport({ ...parsed, fileName: file.name });
      setNotice(null);
    } catch (error) {
      setPendingImport(null);
      setNotice({
        tone: 'error',
        text: error instanceof Error ? error.message : '备份文件解析失败。'
      });
    }
  };

  const confirmImport = () => {
    if (!pendingImport) return;
    importBackup(pendingImport.profile, pendingImport.data);
    setPendingImport(null);
    setNotice({ tone: 'ok', text: '备份已导入，档案、错题、收藏与模考记录已恢复。' });
  };

  const confirmReset = () => {
    resetLearningData();
    setResetOpen(false);
    setNotice({ tone: 'ok', text: '学习数据已清空，本地档案编号与昵称保留。' });
  };

  const examPassed = overall.examPassed;
  const examCount = overall.examCount;

  return (
    <div className="page-shell">
      <section className="container page-head">
        <div className="page-head-main">
          <div className="eyebrow">LOCAL PROFILE</div>
          <h1 className="page-title">
            我的档案<span className="title-dot">.</span>
          </h1>
          <p className="page-desc">
            没有账号，也没有云端。浏览器首次打开时为你生成一个本地编号，之后的所有练习、错题、收藏与模考记录都只保存在这台设备上。
          </p>
        </div>
        <div className="profile-local-badge">
          <ShieldCheck size={18} />
          <div>
            <b>LOCAL ONLY</b>
            <small>数据不会离开这台设备</small>
          </div>
        </div>
      </section>

      <section className="container profile-top">
        <div className="profile-card">
          <div className="profile-card-bg" aria-hidden="true" />
          <div className="profile-card-head">
            <span className="profile-chip">
              <span className="pulse-dot pulse-dot--light" />
              本地学员档案
            </span>
            <span className="profile-card-code">{profile.id}</span>
          </div>
          <div className="profile-main">
            <div className="profile-avatar">{profile.id.slice(-2)}</div>
            <div className="profile-name-row">
              <h2>{profile.nickname}</h2>
              <button type="button" className="profile-edit" onClick={openNameModal} aria-label="修改昵称">
                <Pencil size={15} />
              </button>
            </div>
            <p className="profile-id">ID · {profile.id}</p>
            <p className="profile-since">档案创建于 {formatDate(profile.createdAt)}</p>
          </div>
          <div className="profile-quote">
            <span>“</span>
            呼号未至，准备先行。每一次认真作答，都是在为第一次按下发射键做准备。
          </div>
        </div>

        <div className="stats-panel">
          <div className="stats-grid">
            <div className="stat-tile">
              <span className="stat-icon stat-icon--orange"><Target size={18} /></span>
              <span>累计作答</span>
              <b>{overall.attempts}<small> 次</small></b>
            </div>
            <div className="stat-tile">
              <span className="stat-icon stat-icon--teal"><Award size={18} /></span>
              <span>总正确率</span>
              <b>{formatPercent(overall.correct, overall.attempts)}</b>
            </div>
            <div className="stat-tile">
              <span className="stat-icon stat-icon--red"><Flame size={18} /></span>
              <span>连续打卡</span>
              <b>{overall.streak}<small> 天</small></b>
            </div>
            <div className="stat-tile">
              <span className="stat-icon stat-icon--ink"><CheckCircle2 size={18} /></span>
              <span>已练题目</span>
              <b>{overall.practiced}<small> 道</small></b>
            </div>
          </div>

          <div className="coverage-card">
            <div className="coverage-head">
              <div>
                <b>题库覆盖度</b>
                <small>已练题目 / A + B + C 全部题次</small>
              </div>
              <span><b>{coverage}%</b> · {overall.practiced} / {TOTAL_QUESTIONS}</span>
            </div>
            <div className="bar bar--lg">
              <span style={{ width: `${coverage}%` }} />
            </div>
            <div className="coverage-meta">
              <span>今日已答 <b>{today.total}</b> / {DAILY_GOAL} 题</span>
              <span>今日正确率 <b>{todayAccuracy}</b></span>
              <span>错题待巩固 <b className={overall.wrongActive > 0 ? 'is-red' : ''}>{overall.wrongActive}</b></span>
              <span>已掌握 <b className="is-pass">{overall.wrongMastered}</b></span>
              <span>收藏 <b>{overall.favorites}</b></span>
              <span>标记 <b>{overall.flags}</b></span>
              <span>模考通过 <b>{examPassed} / {examCount}</b></span>
            </div>
          </div>
        </div>
      </section>

      <section className="container profile-columns">
        <div className="profile-col-main">
          {continues.length > 0 && (
            <div className="panel continue-panel">
              <div className="panel-head panel-head--compact">
                <div>
                  <div className="eyebrow">IN PROGRESS</div>
                  <h2>进行中的进度</h2>
                </div>
                <span className="panel-note">关闭页面也不会丢</span>
              </div>
              <div className="continue-grid">
                {continues.slice(0, 3).map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link to={item.to} key={item.key} className={`continue-card continue-card--${item.bank}`}>
                      <span className="continue-icon">
                        <Icon size={20} />
                      </span>
                      <span className="continue-text">
                        <b>{item.title}</b>
                        <small>{item.detail}</small>
                      </span>
                      <ArrowRight size={18} className="continue-arrow" />
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          <div className="week-card">
            <div className="week-head">
              <div>
                <div className="eyebrow">THIS WEEK</div>
                <h3>近 7 天答题节奏</h3>
              </div>
              <div className="week-total">
                <b>{weekTotal}</b>
                <span>题 / 7 天</span>
              </div>
            </div>
            <div className="week-chart" role="img" aria-label="近 7 天每日答题量柱状图">
              {week.map((day) => (
                <div className="week-col" key={day.key}>
                  <span className="week-value">{day.total > 0 ? day.total : ''}</span>
                  <div className="week-track">
                    <span
                      className={day.isToday ? 'week-fill is-today' : 'week-fill'}
                      style={{ height: `${day.total > 0 ? Math.max(10, (day.total / maxDay) * 100) : 3}%` }}
                    />
                  </div>
                  <span className={day.isToday ? 'week-label is-today' : 'week-label'}>{day.label}</span>
                </div>
              ))}
            </div>
            <div className="week-foot">
              <span>
                今日已答 <b>{today.total}</b> / {DAILY_GOAL} 题 · 今日正确率 {todayAccuracy}
              </span>
              <Link to="/review?tab=wrong" className="text-link">
                回顾错题 <ArrowRight size={14} />
              </Link>
            </div>
          </div>

          <div className="panel history-panel" id="history">
            <div className="panel-head">
              <div>
                <div className="eyebrow">EXAM HISTORY</div>
                <h2>模考记录</h2>
              </div>
              <span className="panel-note">最近 {Math.min(12, data.examHistory.length)} 次 · 最多保留 50 次</span>
            </div>

            {data.examHistory.length === 0 ? (
              <EmptyState
                tone="paper"
                icon={<Timer size={26} />}
                title="还没有模考记录"
                description="完成一场模拟考试后，分数、用时和是否合格都会记录在这里。"
                action={
                  <Link to="/exam" className="btn btn--primary">
                    去模拟考试
                    <ArrowRight size={16} />
                  </Link>
                }
              />
            ) : (
              <div className="history-list">
                {data.examHistory.slice(0, 12).map((attempt) => (
                  <div className="history-row" key={attempt.id}>
                    <span className={`bank-mark bank-mark--${attempt.bank}`}>{attempt.bank}</span>
                    <div className="history-main">
                      <b>
                        {attempt.bank} 类模拟考试
                        <span className={attempt.passed ? 'tag-pass' : 'tag-fail'}>
                          {attempt.passed ? '合格' : '未合格'}
                        </span>
                      </b>
                      <small>
                        {formatRelative(attempt.finishedAt, now)} · 用时 {formatElapsed(attempt.durationSec)} · 答错 {attempt.wrong} · 未答 {attempt.unanswered}
                      </small>
                    </div>
                    <div className="history-score">
                      <b>{attempt.score}</b>
                      <span>/ {attempt.total}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <aside className="profile-col-side">
          <div className="panel settings-panel">
            <div className="panel-head panel-head--compact">
              <div>
                <div className="eyebrow">PREFERENCES</div>
                <h2>练习设置</h2>
              </div>
            </div>
            <div className="setting-row">
              <div>
                <b>答对后自动下一题</b>
                <small>顺序练习与随机练习中生效；答错时会停留，方便看完解析。模拟考试不受影响。</small>
              </div>
              <Switch checked={data.settings.autoNext} onChange={setAutoNext} label="答对后自动下一题" />
            </div>
          </div>

          <div className="panel data-panel">
            <div className="panel-head panel-head--compact">
              <div>
                <div className="eyebrow">DATA & BACKUP</div>
                <h2>数据与备份</h2>
              </div>
            </div>
            <p className="panel-copy">
              清除浏览器站点数据、更换设备或使用无痕窗口，都会让记录丢失。建议定期导出备份文件。
            </p>
            <div className="data-actions">
              <button type="button" className="btn btn--primary btn--block" onClick={handleExport}>
                <Download size={16} />
                导出备份（JSON）
              </button>
              <button type="button" className="btn btn--outline btn--block" onClick={() => fileInputRef.current?.click()}>
                <Upload size={16} />
                导入备份
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  void handleFilePicked(file);
                }}
              />
              <button type="button" className="btn btn--danger-ghost btn--block" onClick={() => setResetOpen(true)}>
                <Trash2 size={16} />
                清空学习数据
              </button>
            </div>
            {notice && (
              <div className={`data-notice data-notice--${notice.tone}`} role="status">
                {notice.tone === 'ok' ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
                <span>{notice.text}</span>
              </div>
            )}
          </div>

          <div className="privacy-note">
            <HardDrive size={18} />
            <div>
              <b>记录存在哪里？</b>
              <p>
                只存在当前浏览器的 localStorage 中，键名以 <code>huotui:</code> 开头。本项目没有后端、没有统计脚本，也不会上传任何作答内容。
              </p>
            </div>
          </div>
        </aside>
      </section>

      <Modal
        open={nameOpen}
        onClose={() => setNameOpen(false)}
        eyebrow="LOCAL PROFILE"
        title="修改昵称"
        size="sm"
      >
        <div className="form-block">
          <label htmlFor="nickname-input" className="field-label">显示昵称</label>
          <input
            id="nickname-input"
            className="text-input"
            value={nameDraft}
            maxLength={16}
            autoFocus
            onChange={(event) => {
              setNameDraft(event.target.value);
              if (nameError) setNameError('');
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') saveName();
            }}
            placeholder="例如：火腿_7K2M"
          />
          {nameError ? (
            <p className="field-error">{nameError}</p>
          ) : (
            <p className="field-hint">1–16 个字符，仅保存在本机，不影响你的本地档案编号。</p>
          )}
          <div className="modal-actions modal-actions--row">
            <button type="button" className="btn btn--ghost" onClick={() => setNameOpen(false)}>取消</button>
            <button type="button" className="btn btn--primary" onClick={saveName}>保存昵称</button>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(pendingImport)}
        onClose={() => setPendingImport(null)}
        eyebrow="IMPORT BACKUP"
        title="导入这份备份？"
        size="sm"
      >
        {pendingImport && (
          <div className="import-confirm">
            <div className="import-file">
              <FileJson size={20} />
              <div>
                <b>{pendingImport.fileName}</b>
                <small>导出时间：{pendingImport.exportedAt ? formatRelative(Date.parse(pendingImport.exportedAt)) : '未知'}</small>
              </div>
            </div>
            <div className="import-summary">
              <div><span>档案</span><b>{pendingImport.profile.nickname}</b></div>
              <div><span>编号</span><b>{pendingImport.profile.id}</b></div>
              <div><span>作答记录</span><b>{Object.keys(pendingImport.data.records).length} 道题</b></div>
              <div><span>错题 / 收藏 / 标记</span><b>{Object.keys(pendingImport.data.wrong).length} / {Object.keys(pendingImport.data.favorites).length} / {Object.keys(pendingImport.data.flags).length}</b></div>
              <div><span>模考记录</span><b>{pendingImport.data.examHistory.length} 次</b></div>
            </div>
            <div className="confirm-warning">
              <AlertTriangle size={16} />
              导入会覆盖当前浏览器里这份档案的全部学习数据，且无法撤销。建议先导出当前备份。
            </div>
            <div className="modal-actions modal-actions--stack">
              <button type="button" className="btn btn--primary btn--block" onClick={confirmImport}>
                确认导入并覆盖
              </button>
              <button type="button" className="btn btn--outline btn--block" onClick={() => setPendingImport(null)}>
                取消
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        eyebrow="RESET DATA"
        title="清空全部学习数据？"
        size="sm"
      >
        <div className="reset-confirm">
          <div className="confirm-warning confirm-warning--danger">
            <AlertTriangle size={17} />
            将删除全部作答记录、错题本、收藏、标记、模考历史与未完成的练习进度，且无法恢复。
          </div>
          <p className="modal-copy">
            你的本地档案编号 <b>{profile.id}</b> 和昵称会被保留。如果只是想让错题本重新开始，可以在题本里逐条移出。
          </p>
          <div className="modal-actions modal-actions--stack">
            <button type="button" className="btn btn--danger btn--block" onClick={confirmReset}>
              <Trash2 size={16} />
              确认清空全部学习数据
            </button>
            <button type="button" className="btn btn--outline btn--block" onClick={() => setResetOpen(false)}>
              取消，保留数据
            </button>
          </div>
          <p className="modal-fineprint">建议先「导出备份」，再执行清空。</p>
        </div>
      </Modal>
    </div>
  );
}
