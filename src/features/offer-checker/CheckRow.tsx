import { CheckStatusBadge } from '../../components/Badge';
import type { OfferCheckDefinition, OfferCheckResult } from '../../types';

interface CheckRowProps {
  definition: OfferCheckDefinition;
  result: OfferCheckResult;
}

export function CheckRow({ definition, result }: CheckRowProps) {
  const needsWork = result.status !== 'present';

  return (
    <article className="check" data-status={result.status}>
      <header className="check__head">
        <h3 className="check__label">{definition.label}</h3>
        <CheckStatusBadge status={result.status} />
      </header>

      <p className="check__note">{result.note}</p>

      {result.evidence ? (
        <blockquote className="check__evidence">“{result.evidence}”</blockquote>
      ) : null}

      {needsWork ? (
        <p className="check__fix">
          <strong>What to do:</strong> {definition.howToFix}
          <br />
          <span className="muted">{definition.whyItMatters}</span>
        </p>
      ) : null}
    </article>
  );
}
