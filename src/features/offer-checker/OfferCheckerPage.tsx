import { useState } from 'react';
import { AppShell, PageHeader } from '../../components/AppShell';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { AlertIcon, DocumentIcon } from '../../components/Icon';
import { ScoreDial } from '../../components/ScoreDial';
import { TrustNote } from '../../components/TrustNote';
import { DEMO_OFFER_LETTER } from '../../data/demoOfferLetter';
import { OFFER_CHECKS } from '../../data/offerCheckDefinitions';
import { BAND_LABEL, BAND_SUMMARY } from '../../data/readiness';
import { useBridge } from '../../hooks/useBridge';
import { analyzeOfferLetter } from '../../utils/offerLetterAnalyzer';
import { formatTimestamp, pluralize } from '../../utils/format';
import { CheckRow } from './CheckRow';
import './offerChecker.css';

export function OfferCheckerPage() {
  const { state, saveOfferLetter, clearOfferLetter } = useBridge();
  const [text, setText] = useState(state.offerLetter.text);
  const [usedDemo, setUsedDemo] = useState(state.offerLetter.usedDemoLetter);

  const analysis = state.offerLetter.analysis;
  const trimmed = text.trim();

  const runAnalysis = () => {
    if (trimmed.length < 40) return;
    saveOfferLetter({
      text,
      analysis: analyzeOfferLetter(text, state.internship, !usedDemo),
      usedDemoLetter: usedDemo,
    });
  };

  const loadDemo = () => {
    setText(DEMO_OFFER_LETTER);
    setUsedDemo(true);
    saveOfferLetter({
      text: DEMO_OFFER_LETTER,
      analysis: analyzeOfferLetter(DEMO_OFFER_LETTER, state.internship, false),
      usedDemoLetter: true,
    });
  };

  const reset = () => {
    setText('');
    setUsedDemo(false);
    clearOfferLetter();
  };

  return (
    <AppShell>
      <div className="container">
        <PageHeader
          eyebrow="Prepare"
          title="Offer letter checker"
          intro="Paste your offer letter. Bridge checks it for the six details a CPT request is built from, and tells you exactly what to ask your employer for."
          aside={
            state.offerLetter.analyzedAt ? (
              <Badge tone="neutral">Checked {formatTimestamp(state.offerLetter.analyzedAt)}</Badge>
            ) : null
          }
        />

        <div className="checker">
          <div className="paste-panel">
            <div className="paste-panel__toolbar">
              <p className="eyebrow">Your offer letter</p>
              {usedDemo ? <Badge tone="brand">Demo letter loaded</Badge> : null}
            </div>

            <label htmlFor="offer-text" className="visually-hidden">
              Paste your offer letter
            </label>
            <textarea
              id="offer-text"
              className="paste-panel__textarea"
              value={text}
              placeholder="Paste the full text of your offer letter here — including the signature block at the bottom."
              onChange={(event) => {
                setText(event.target.value);
                setUsedDemo(false);
              }}
            />

            <div className="paste-panel__actions">
              <Button onClick={runAnalysis} disabled={trimmed.length < 40}>
                Check my letter
              </Button>
              <Button variant="secondary" onClick={loadDemo}>
                Try demo offer letter
              </Button>
              {analysis ? (
                <Button variant="ghost" size="sm" onClick={reset}>
                  Clear
                </Button>
              ) : null}
              <span className="paste-panel__meta">
                {trimmed ? pluralize(trimmed.split(/\s+/).length, 'word') : 'Nothing pasted yet'}
              </span>
            </div>

            <p className="small muted" style={{ marginTop: 'var(--s-4)' }}>
              This analysis runs entirely in your browser using fixed rules. Nothing is uploaded, and
              nothing is sent to an AI service.
              {usedDemo
                ? ' Because this is the sample letter, it is not compared against the internship details you entered.'
                : ''}
            </p>
          </div>

          <div className="stack-4">
            {!analysis ? (
              <EmptyState
                title="No letter checked yet"
                body="Paste your letter and run the check, or load the demo letter to see how it works. The demo is intentionally missing one requirement."
                action={
                  <Button variant="secondary" onClick={loadDemo}>
                    <DocumentIcon size={14} />
                    Try demo offer letter
                  </Button>
                }
              />
            ) : (
              <>
                <div className="readiness">
                  <ScoreDial score={analysis.score} band={analysis.band} />
                  <div className="readiness__text">
                    <p className="readiness__band">{BAND_LABEL[analysis.band]}</p>
                    <p className="readiness__summary">{BAND_SUMMARY[analysis.band]}</p>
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

                {analysis.consistencyNotes.length > 0 ? (
                  <div className="consistency">
                    <p className="consistency__title">
                      <AlertIcon size={14} />
                      This letter does not match what you entered
                    </p>
                    <ul className="consistency__list">
                      {analysis.consistencyNotes.map((note) => (
                        <li key={note}>{note}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                <div className="check-list">
                  {OFFER_CHECKS.map((definition) => {
                    const result = analysis.checks.find((check) => check.id === definition.id);
                    if (!result) return null;
                    return <CheckRow key={definition.id} definition={definition} result={result} />;
                  })}
                </div>

                <TrustNote />
              </>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
