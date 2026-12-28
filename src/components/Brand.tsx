import { Link } from 'react-router-dom';

export function BrandMark({ size = 38 }: { size?: number }) {
  return (
    <svg
      className="brand-mark"
      width={size}
      height={size}
      viewBox="0 0 48 48"
      role="img"
      aria-label="火腿上岸 标志"
    >
      <rect width="48" height="48" rx="13" fill="#14212A" />
      <circle cx="14" cy="34" r="3.8" fill="#F15A29" />
      <path d="M14 24 A10 10 0 0 1 24 34" fill="none" stroke="#F15A29" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M14 18.5 A15.5 15.5 0 0 1 29.5 34" fill="none" stroke="#F6F0E2" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M14 12.5 A21.5 21.5 0 0 1 35.5 34" fill="none" stroke="#F15A29" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M14 6.5 A27.5 27.5 0 0 1 41.5 34" fill="none" stroke="#F6F0E2" strokeWidth="3.4" strokeLinecap="round" />
    </svg>
  );
}

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className="brand" aria-label="火腿上岸 首页">
      <BrandMark size={compact ? 34 : 38} />
      <span className="brand-text">
        <span className="brand-word">
          火腿<span>上岸</span>
        </span>
        {!compact && <span className="brand-sub">CN HAM EXAM</span>}
      </span>
    </Link>
  );
}
