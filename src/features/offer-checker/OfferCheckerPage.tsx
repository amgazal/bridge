import { useState } from 'react';
import { AppShell, PageHeader, WorkflowBreadcrumb } from '../../components/AppShell';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { DocumentChecker } from '../../components/DocumentChecker';
import { EmptyState } from '../../components/EmptyState';
import { DocumentIcon } from '../../components/Icon';
import { TrustNote } from '../../components/TrustNote';
import { DEMO_OFFER_LETTER } from '../../data/demoOfferLetter';
import { OFFER_CHECKS } from '../../data/offerCheckDefinitions';
import { useBridge } from '../../hooks/useBridge';
import { formatTimestamp, pluralize } from '../../utils/format';
import { analyzeOfferLetter } from '../../utils/offerLetterAnalyzer';
import './offerChecker.css';

export function OfferCheckerPage() {
  const { state, saveOfferLetter, clearOfferLetter } = useBridge();
  const [text, setText] = useState(state.cpt.offerLetter.text);
  const [usedDemo, setUsedDemo] = useState(state.cpt.offerLetter.usedDemoLetter);

  const analysis = state.cpt.offerLetter.analysis;
  const trimmed = text.trim();

  const runAnalysis = () => {
    if (trimmed.length < 40) return;
    saveOfferLetter({
      text,
      analysis: analyzeOfferLetter(text, state.cpt.internship, !usedDemo),
      usedDemoLetter: usedDemo,
    });
  };

  const loadDemo = () => {
    setText(DEMO_OFFER_LETTER);
    setUsedDemo(true);
    saveOfferLetter({
      text: DEMO_OFFER_LETTER,
      analysis: analyzeOfferLetter(DEMO_OFFER_LETTER, state.cpt.internship, false),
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
          breadcrumb={<WorkflowBreadcrumb />}
          eyebrow="Prepare"
          title="Offer letter checker"
          intro={`Paste your offer letter. Bridge checks it for the ${OFFER_CHECKS.length} details a CPT request is built from, and tells you exactly what to ask your employer for.`}
          aside={
            state.cpt.offerLetter.analyzedAt ? (
              <Badge tone="neutral">
                Checked {formatTimestamp(state.cpt.offerLetter.analyzedAt)}
              </Badge>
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
              placeholder="Paste the full text of your offer letter here — including the letterhead at the top and the signature block at the bottom."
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
              nothing is sent to an AI service. Bridge checks whether the details are present — it
              does not decide whether your request will be approved.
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
                <DocumentChecker analysis={analysis} definitions={OFFER_CHECKS} />
                <TrustNote />
              </>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
