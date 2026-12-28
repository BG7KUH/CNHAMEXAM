import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from '../components/Icons';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  eyebrow?: string;
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  closeOnBackdrop?: boolean;
  hideClose?: boolean;
}

export function Modal({
  open,
  onClose,
  title,
  eyebrow,
  children,
  size = 'md',
  className = '',
  closeOnBackdrop = true,
  hideClose = false
}: ModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeRef.current();
    };
    document.addEventListener('keydown', handleKey);
    document.body.classList.add('modal-open');
    const timer = window.setTimeout(() => dialogRef.current?.focus(), 20);
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.classList.remove('modal-open');
      window.clearTimeout(timer);
    };
  }, [open]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div className="modal-root" data-modal-root>
      <div
        className="modal-backdrop"
        onMouseDown={(event) => {
          if (closeOnBackdrop && event.target === event.currentTarget) onClose();
        }}
      >
        <div
          ref={dialogRef}
          className={`modal modal--${size} ${className}`}
          role="dialog"
          aria-modal="true"
          aria-label={typeof title === 'string' ? title : '对话框'}
          tabIndex={-1}
        >
          <header className={`modal-head ${title ? '' : 'modal-head--bare'}`}>
            {title ? (
              <div>
                {eyebrow && <div className="eyebrow">{eyebrow}</div>}
                <h2 className="modal-title">{title}</h2>
              </div>
            ) : (
              <span />
            )}
            {!hideClose && (
              <button type="button" className="icon-btn modal-close" onClick={onClose} aria-label="关闭">
                <X size={20} />
              </button>
            )}
          </header>
          <div className="modal-body">{children}</div>
        </div>
      </div>
    </div>,
    document.body
  );
}
