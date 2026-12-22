import { currentAnalysis } from '../../domain/workflow';
import { useState, useEffect, useRef } from 'react';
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
import { MIN_LETTER_CHARS, MAX_LETTER_CHARS } from '../../types/aiAnalysis';
import { toOfferLetterAnalysis } from '../../utils/aiAnalysisAdapter';
import {
  AiAnalysisError,
  FALLBACK_REASON,
  requestAiAnalysis,
} from '../../utils/aiOfferLetterClient';
import { formatTimestamp, pluralize } from '../../utils/format';
import { analyzeOfferLetter, buildConsistencyNotes } from '../../utils/offerLetterAnalyzer';
import { AnalyzingPanel } from './AnalyzingPanel';
import './offerChecker.css';

export function OfferCheckerPage() {
  const { state, saveOfferLetter, clearOfferLetter, beginAnalysis } = useBridge();
  const [draft, setDraft] = useState(state.cpt.offerLetter.text);
  const [sample, setSample] = useState<OfferLetterAnalysis | null>(null);
  const text = sample ? DEMO_OFFER_LETTER : draft;
  const [usedDemo, setUsedDemo] = useState(state.cpt.offerLetter.usedDemoLetter);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const analysis = sample ?? currentAnalysis(state.cpt);
  const trimmed = text.trim();

  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);

  function record(
    letter: string,
    result: OfferLetterAnalysis,
    isDemo: boolean,
    commit = saveOfferLetter,
  ) {
    if (isDemo && !state.demoMode) {
      setSample(result);
      return;
    }
    commit({ text: letter, analysis: result, usedDemoLetter: isDemo });
  }

  function checkLocally(
    letter: string,
    isDemo: boolean,
    fallbackReason?: string,
    commit = saveOfferLetter,
  ) {
    const result = analyzeOfferLetter(letter, state.cpt.internship, !isDemo);
    record(letter, { ...result, fallbackReason }, isDemo, commit);
  }

  async function sendToClaude() {
    if (isAnalyzing || trimmed.length < MIN_LETTER_CHARS || trimmed.length > MAX_LETTER_CHARS)
      return;
    const commit = beginAnalysis();
    const request = new AbortController();
    pending.current = request;
    setIsAnalyzing(true);
    try {
      const ai = await requestAiAnalysis(text, request.signal);
      if (request.signal.aborted) return;
      const result = toOfferLetterAnalysis(ai, 'Claude');
      if (!usedDemo) result.consistencyNotes = buildConsistencyNotes(text, state.cpt.internship);
      record(text, result, usedDemo, commit);
    } catch (error) {
      if (request.signal.aborted) return;
      checkLocally(
        text,
        usedDemo,
        error instanceof AiAnalysisError ? error.message : FALLBACK_REASON.unreachable,
        commit,
      );
    } finally {
      if (!request.signal.aborted) setIsAnalyzing(false);
    }
  }

  const loadDemo = () => {
    if (isAnalyzing) return;
    if (state.demoMode) setDraft(DEMO_OFFER_LETTER);
    setUsedDemo(true);
    checkLocally(DEMO_OFFER_LETTER, true);
  };

  const reset = () => {
    setUsedDemo(false);
    if (sample) {
      setSample(null);
      return;
    }
    setDraft('');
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
            !sample && state.cpt.offerLetter.analyzedAt ? (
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
              {usedDemo ? <Badge tone="brand">Sample letter</Badge> : null}
            </div>

            <label htmlFor="offer-text" className="visually-hidden">
              Paste your offer letter
            </label>
            <textarea
              id="offer-text"
              className="paste-panel__textarea"
              value={text}
              autoComplete="off"
              spellCheck={false}
              disabled={isAnalyzing}
              placeholder="Paste the full text of your offer letter here — including the letterhead at the top and the signature block at the bottom."
              onChange={(event) => {
                // A draft is a single revision until checked. Its keystrokes stay in the editor.
                if (analysis || !draft) clearOfferLetter();
                setSample(null);
                setDraft(event.target.value);
                setUsedDemo(false);
              }}
            />

            <p className="small muted" id="processing">
              Check locally to keep the letter on this device. Send to Claude shares the full letter
              with Bridge’s server and Anthropic for analysis. Remove sensitive details first.
              Personal checks save statuses with your progress without letter text or excerpts. Samples
              and demo changes are temporary.
            </p>
            <div className="paste-panel__actions">
              <Button
                onClick={() => checkLocally(text, usedDemo)}
                disabled={trimmed.length < MIN_LETTER_CHARS || isAnalyzing}
              >
                Check locally
              </Button>
              <Button
                variant="secondary"
                aria-describedby="processing"
                onClick={sendToClaude}
                disabled={
                  trimmed.length < MIN_LETTER_CHARS ||
                  trimmed.length > MAX_LETTER_CHARS ||
                  isAnalyzing
                }
              >
                {isAnalyzing ? 'Analyzing…' : 'Send to Claude'}
              </Button>
              <Button variant="secondary" onClick={loadDemo} disabled={isAnalyzing}>
                Try demo offer letter
              </Button>
              {analysis && !isAnalyzing ? (
                <Button variant="ghost" size="sm" onClick={reset}>
                  {sample ? 'Exit sample' : 'Clear'}
                </Button>
              ) : null}
              <span className="paste-panel__meta">
                {trimmed ? pluralize(trimmed.split(/\s+/).length, 'word') : 'Nothing pasted yet'}
              </span>
            </div>

            <p className="small muted" style={{ marginTop: 'var(--s-4)' }}>
              {trimmed.length > MAX_LETTER_CHARS
                ? 'This letter exceeds the AI limit. Use the local check. '
                : ''}
              {trimmed.length < MIN_LETTER_CHARS
                ? 'Paste at least 40 characters to check a letter. '
                : ''}
              These checks cannot determine approval.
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
