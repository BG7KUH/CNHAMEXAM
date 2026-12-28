import { useState, type ReactNode } from 'react';
import {
  Check,
  Clock,
  Flag,
  Lightbulb,
  Maximize2,
  Star,
  X
} from '../components/Icons';
import type { Question } from '../types';
import { imageSrc } from '../lib/questions';
import { topicName } from '../lib/meta';
import { cx, isCorrect } from '../lib/utils';
import { Modal } from './Modal';

interface QuestionCardProps {
  question: Question;
  numberLabel: string;
  mode: 'study' | 'exam' | 'review';
  selected: string[];
  submitted?: boolean;
  onSelect?: (key: string) => void;
  onSubmit?: () => void;
  favorite?: boolean;
  flagged?: boolean;
  onToggleFavorite?: () => void;
  onToggleFlag?: () => void;
  /** Set false in previews to hide the "回答正确/错误" banner while keeping the explanation. */
  showFeedback?: boolean;
  footerAction?: ReactNode;
  className?: string;
}

export function QuestionCard({
  question,
  numberLabel,
  mode,
  selected,
  submitted = false,
  onSelect,
  onSubmit,
  favorite = false,
  flagged = false,
  onToggleFavorite,
  onToggleFlag,
  showFeedback = true,
  footerAction,
  className = ''
}: QuestionCardProps) {
  const [zoom, setZoom] = useState(false);
  const graded = mode === 'review' || (mode === 'study' && submitted);
  const interactive = !graded;
  const hasAnswer = selected.length > 0;
  const correct = isCorrect(question, selected);
  const showResultHeader = graded && showFeedback;

  const submitBlock = mode === 'study' && !graded && question.type === 'multiple' && (
    <div className="q-submit-row">
      <span className="q-hint">
        多选题 · 已选 <b>{selected.length}</b> 项
      </span>
      <button
        type="button"
        className="btn btn--primary btn--md"
        disabled={selected.length === 0}
        onClick={onSubmit}
      >
        提交答案
      </button>
    </div>
  );

  const modeHint = mode === 'exam' ? (
    <div className="q-hint q-hint--exam">
      {question.type === 'multiple' ? '多选题 · 选出所有符合题意的选项，可随时修改' : '单选题 · 点击选项作答，可随时修改'}
    </div>
  ) : null;

  return (
    <article className={cx('qcard', `qcard--${mode}`, className)}>
      <header className="qcard-head">
        <div className="qmeta">
          <span className="q-number">{numberLabel}</span>
          <span className={cx('chip', question.type === 'multiple' ? 'chip--multi' : 'chip--single')}>
            {question.type === 'multiple' ? '多选' : '单选'}
          </span>
          <span className="q-tag q-tag--code">J · {question.j || '—'}</span>
          <span className="q-tag q-tag--topic">{topicName(question.topic)}</span>
        </div>
        {(onToggleFavorite || onToggleFlag) && (
          <div className="q-actions">
            {onToggleFavorite && (
              <button
                type="button"
                className={cx('q-action', favorite && 'is-on')}
                onClick={onToggleFavorite}
                aria-pressed={favorite}
                title={favorite ? '取消收藏 (F)' : '收藏本题 (F)'}
              >
                <Star size={17} fill={favorite ? 'currentColor' : 'none'} />
                <span>{favorite ? '已收藏' : '收藏'}</span>
              </button>
            )}
            {onToggleFlag && (
              <button
                type="button"
                className={cx('q-action', flagged && 'is-flagged')}
                onClick={onToggleFlag}
                aria-pressed={flagged}
                title={flagged ? '取消标记 (G)' : '标记本题 (G)'}
              >
                <Flag size={17} fill={flagged ? 'currentColor' : 'none'} />
                <span>{flagged ? '已标记' : '标记'}</span>
              </button>
            )}
          </div>
        )}
      </header>

      <h2 className="q-title">{question.question}</h2>

      {question.image && (
        <button
          type="button"
          className="q-figure"
          onClick={() => setZoom(true)}
          aria-label="放大查看题目附图"
        >
          <img src={imageSrc(question)} alt={`${question.j || '题目'} 附图`} loading="lazy" />
          <span className="q-figure-zoom">
            <Maximize2 size={14} />
            点击放大
          </span>
        </button>
      )}

      <div className="q-options" role="group" aria-label="选项">
        {question.options.map((option) => {
          const isAnswerKey = question.answers.includes(option.key);
          const isSelected = selected.includes(option.key);
          let stateClass = '';
          let showCheck = false;
          let showCross = false;

          if (mode === 'exam') {
            stateClass = isSelected ? 'is-selected' : '';
            showCheck = isSelected;
          } else if (!graded) {
            stateClass = isSelected ? 'is-selected' : '';
            showCheck = isSelected;
          } else if (isAnswerKey) {
            stateClass = 'is-correct';
            showCheck = true;
          } else if (isSelected) {
            stateClass = 'is-wrong';
            showCross = true;
          }

          return (
            <button
              key={option.key}
              type="button"
              className={cx('q-option', stateClass)}
              disabled={!interactive}
              aria-pressed={isSelected}
              onClick={() => interactive && onSelect?.(option.key)}
            >
              <span className="option-key">{option.key}</span>
              <span className="option-text">{option.text}</span>
              <span className="option-mark" aria-hidden="true">
                {showCheck && <Check size={18} strokeWidth={2.6} />}
                {showCross && <X size={18} strokeWidth={2.6} />}
              </span>
            </button>
          );
        })}
      </div>

      {submitBlock}
      {modeHint}

      {showResultHeader && (
        <div
          className={cx(
            'feedback',
            !hasAnswer ? 'is-skipped' : correct ? 'is-correct' : 'is-wrong'
          )}
        >
          <div className="feedback-icon" aria-hidden="true">
            {!hasAnswer ? <Clock size={20} /> : correct ? <Check size={20} strokeWidth={2.8} /> : <X size={20} strokeWidth={2.8} />}
          </div>
          <div className="feedback-main">
            <div className="feedback-title">
              {!hasAnswer ? '本题未作答' : correct ? '回答正确' : '回答错误'}
            </div>
            <div className="feedback-answers">
              <span>
                正确答案 <b>{question.answers.join('、')}</b>
              </span>
              {hasAnswer && !correct && (
                <span>
                  你的答案 <b className="is-wrong-text">{selected.join('、')}</b>
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {graded && (question.explanation || question.mnemonic) && (
        <div className="explain">
          {question.explanation && (
            <div className="explain-block">
              <div className="explain-label">
                <span className="label-bar" />
                解析
              </div>
              <p>{question.explanation}</p>
            </div>
          )}
          {question.mnemonic && (
            <div className="mnemonic">
              <span className="mnemonic-icon">
                <Lightbulb size={18} />
              </span>
              <div>
                <span className="mnemonic-label">速记</span>
                <p>{question.mnemonic}</p>
              </div>
            </div>
          )}
        </div>
      )}

      {footerAction && <div className="qcard-footer">{footerAction}</div>}

      <Modal
        open={zoom}
        onClose={() => setZoom(false)}
        title={`题目附图 · ${question.j || ''}`}
        eyebrow={topicName(question.topic)}
        size="lg"
        className="image-modal"
      >
        <div className="lightbox">
          <img src={imageSrc(question)} alt={`${question.j || '题目'} 附图（放大）`} />
        </div>
      </Modal>
    </article>
  );
}
