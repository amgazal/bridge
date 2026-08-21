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
import type { OfferLetterAnalysis } from '../../types';
import { toOfferLetterAnalysis } from '../../utils/aiAnalysisAdapter';
import { AiAnalysisError, FALLBACK_REASON, requestAiAnalysis } from '../../utils/aiOfferLetterClient';
import { formatTimestamp, pluralize } from '../../utils/format';
import { analyzeOfferLetter, buildConsistencyNotes } from '../../utils/offerLetterAnalyzer';
import { AnalyzingPanel } from './AnalyzingPanel';
import './offerChecker.css';

export function OfferCheckerPage() {
  const { state, saveOfferLetter, clearOfferLetter } = useBridge();
  const [text, setText] = useState(state.cpt.offerLetter.text);
  const [usedDemo, setUsedDemo] = useState(state.cpt.offerLetter.usedDemoLetter);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const analysis = state.cpt.offerLetter.analysis;
  const trimmed = text.trim();

  /**
   * Tries Claude first, falls back to the deterministic checker on any
   * failure. The pasted letter is never cleared by either path.
   */
  const analyze = async (letter: string, isDemo: boolean) => {
    const compareWithEntered = !isDemo;
    setIsAnalyzing(true);

    let result: OfferLetterAnalysis;
    try {
      const ai = await requestAiAnalysis(letter);
      result = toOfferLetterAnalysis(ai, 'Claude');
      // Bridge's own cross-check stays local and runs whichever engine analyzed.
      if (compareWithEntered) {
        result.consistencyNotes = buildConsistencyNotes(letter, state.cpt.internship);
      }
    } catch (error) {
      const reason =
        error instanceof AiAnalysisError ? error.message : FALLBACK_REASON.unreachable;
      result = {
        ...analyzeOfferLetter(letter, state.cpt.internship, compareWithEntered),
        fallbackReason: reason,
      };
    } finally {
      setIsAnalyzing(false);
    }

    saveOfferLetter({ text: letter, analysis: result, usedDemoLetter: isDemo });
  };

  const runAnalysis = () => {
    if (trimmed.length < 40 || isAnalyzing) return;
    void analyze(text, usedDemo);
  };

  const loadDemo = () => {
    if (isAnalyzing) return;
    setText(DEMO_OFFER_LETTER);
    setUsedDemo(true);
    void analyze(DEMO_OFFER_LETTER, true);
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
              disabled={isAnalyzing}
              placeholder="Paste the full text of your offer letter here — including the letterhead at the top and the signature block at the bottom."
              onChange={(event) => {
                setText(event.target.value);
                setUsedDemo(false);
              }}
            />

            <div className="paste-panel__actions">
              <Button onClick={runAnalysis} disabled={trimmed.length < 40 || isAnalyzing}>
                {isAnalyzing ? 'Analyzing…' : 'Check my letter'}
              </Button>
              <Button variant="secondary" onClick={loadDemo} disabled={isAnalyzing}>
                Try demo offer letter
              </Button>
              {analysis && !isAnalyzing ? (
                <Button variant="ghost" size="sm" onClick={reset}>
                  Clear
                </Button>
              ) : null}
              <span className="paste-panel__meta">
                {trimmed ? pluralize(trimmed.split(/\s+/).length, 'word') : 'Nothing pasted yet'}
              </span>
            </div>

            <p className="small muted" style={{ marginTop: 'var(--s-4)' }}>
              Only the letter text is sent for analysis — never your profile or the rest of your
              Bridge data. Bridge checks whether the details are present; it does not decide whether
              your request will be approved.
              {usedDemo
                ? ' Because this is the sample letter, it is not compared against the internship details you entered.'
                : ''}
            </p>
          </div>

          <div className="stack-4">
            {isAnalyzing ? (
              <AnalyzingPanel checkCount={OFFER_CHECKS.length} />
            ) : !analysis ? (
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
