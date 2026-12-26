import { Badge } from './Badge';
import { CheckStatusBadge } from './Badge';
import { AlertIcon, InfoIcon, SparkIcon } from './Icon';
import { ScoreDial } from './ScoreDial';
import { BAND_LABEL, BAND_SUMMARY } from '../data/readiness';
import type { OfferCheckDefinition, OfferLetterAnalysis } from '../types';

interface DocumentCheckerProps {
  analysis: OfferLetterAnalysis;
  definitions: OfferCheckDefinition[];
}

/** Says plainly which engine produced the result on screen. */
function SourceBadge({ analysis }: { analysis: OfferLetterAnalysis }) {
  if (analysis.source === 'claude') {
    return (
      <span className="analysis-source analysis-source--ai">
        <SparkIcon size={12} />
        Read by Claude
      </span>
    );
  }
  return (
    <span className="analysis-source">
      <InfoIcon size={12} />
      Checked in your browser
    </span>
  );
}

/**
 * Renders the result of a deterministic document check. Driven entirely by the
 * check definitions it is handed, so a future workflow can check a different
 * document with the same component.
 */
export function DocumentChecker({ analysis, definitions }: DocumentCheckerProps) {
  return (
    <div className="stack-4">
      <div className="readiness">
        <ScoreDial score={analysis.score} band={analysis.band} />
        <div className="readiness__text">
          <div className="readiness__head">
            <p className="readiness__band">{BAND_LABEL[analysis.band]}</p>
            <SourceBadge analysis={analysis} />
          </div>
          <p className="readiness__summary">{analysis.summary ?? BAND_SUMMARY[analysis.band]}</p>
          {analysis.fallbackReason ? (
            <p className="readiness__fallback">
              {analysis.fallbackReason} Bridge checked your letter with its own rules instead.
            </p>
          ) : null}
          {analysis.source === 'local' ? (
            <p className="readiness__fallback">
              Simple rules can misread a letter. Under each “present”, check that the quote really says it.
            </p>
          ) : null}
          <div className="readiness__counts">
            <Badge tone="ok" dot>
              {analysis.presentCount} present
            </Badge>
            {analysis.unclearCount > 0 ? (
              <Badge tone="warn" dot>
                {analysis.unclearCount} unclear
              </Badge>
            ) : null}
            {analysis.missingCount > 0 ? (
              <Badge tone="risk" dot>
                {analysis.missingCount} missing
              </Badge>
            ) : null}
          </div>
        </div>
      </div>

      {analysis.nextAction ? (
        <div className="strongest-action">
          <p className="strongest-action__label">Do this first</p>
          <p className="strongest-action__text">{analysis.nextAction}</p>
        </div>
      ) : null}

      {analysis.consistencyNotes.length > 0 ? (
        <div className="consistency">
          <p className="consistency__title">
            <AlertIcon size={14} />
            Your letter and your details don’t match
          </p>
          <ul className="consistency__list">
            {analysis.consistencyNotes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="check-list">
        {definitions.map((definition) => {
          const result = analysis.checks.find((check) => check.id === definition.id);
          if (!result) return null;
          const needsWork = result.status !== 'present';

          return (
            <article className="check" data-status={result.status} key={definition.id}>
              <header className="check__head">
                <h2 className="check__label">{definition.label}</h2>
                <CheckStatusBadge status={result.status} />
              </header>

              <p className="check__note">{result.note}</p>

              {result.evidence ? (
                <blockquote className="check__evidence">“{result.evidence}”</blockquote>
              ) : null}

              {needsWork ? (
                <p className="check__fix">
                  <strong>What to do:</strong> {result.actionNeeded ?? definition.howToFix}
                  <br />
                  <span className="muted">{definition.whyItMatters}</span>
                </p>
              ) : null}
            </article>
          );
        })}
      </div>
    </div>
  );
}
