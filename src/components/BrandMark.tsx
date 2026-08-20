import { Link } from 'react-router-dom';

export function BrandMark({ size = 22 }: { size?: number }) {
  return (
    <svg
      className="brand__mark"
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
    >
      <rect width="32" height="32" rx="8" fill="var(--c-brand)" />
      <path d="M7 21c0-5.5 4-9 9-9s9 3.5 9 9" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M6 21h20" fill="none" stroke="#F2B441" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M11 21v-4M21 21v-4" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
    </svg>
  );
}

export function BrandLink({ to = '/' }: { to?: string }) {
  return (
    <Link to={to} className="brand">
      <BrandMark />
      Bridge
    </Link>
  );
}
