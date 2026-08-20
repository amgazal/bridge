import { ShieldIcon } from './Icon';

export const TRUST_STATEMENT =
  'Bridge helps you prepare. Your university or international student adviser makes the official determination.';

/**
 * The single trust statement, reused verbatim everywhere it appears. Keeping
 * it in one constant is the point — it should never drift between screens.
 */
export function TrustNote({ variant = 'default' }: { variant?: 'default' | 'plain' }) {
  return (
    <p className={`trust-note${variant === 'plain' ? ' trust-note--plain' : ''}`}>
      {variant === 'default' ? <ShieldIcon size={15} className="trust-note__icon" /> : null}
      <span>{TRUST_STATEMENT}</span>
    </p>
  );
}
