import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AppShell, PageHeader, WorkflowBreadcrumb } from '../../components/AppShell';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { DocumentChecker } from '../../components/DocumentChecker';
import { EmptyState } from '../../components/EmptyState';
import { DocumentIcon } from '../../components/Icon';
import { buildDemoLetter, demoDates } from '../../data/demoOfferLetter';
import { OFFER_CHECKS } from '../../data/offerCheckDefinitions';
import { useBridge } from '../../hooks/useBridge';
import type { OfferLetterAnalysis } from '../../types';
import { toOfferLetterAnalysis } from '../../utils/aiAnalysisAdapter';
import { AiAnalysisError, FALLBACK_REASON, requestAiAnalysis } from '../../utils/aiOfferLetterClient';
import { formatTimestamp, pluralize } from '../../utils/format';
import { draftEmployerEmail } from '../../utils/employerEmail';
import { analyzeOfferLetter, buildConsistencyNotes } from '../../utils/offerLetterAnalyzer';
import { MAX_LETTER_CHARS } from '../../types/aiAnalysis';
import { EmailDraftCard } from './EmailDraftCard';
import { AnalyzingPanel } from './AnalyzingPanel';
import './offerChecker.css';

export function OfferCheckerPage() {
  const { state, saveOfferLetter, clearOfferLetter } = useBridge();
  const [text, setText] = useState(state.cpt.offerLetter.text);
  const [usedDemo, setUsedDemo] = useState(state.cpt.offerLetter.usedDemoLetter);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // Off until the student chooses it, because an offer letter is private.
  const [useClaude, setUseClaude] = useState(false);

  const saved = state.cpt.offerLetter;
  // Compared on every render, so editing the internship updates it.
  const analysis = saved.analysis && {
    ...saved.analysis,
    consistencyNotes: saved.usedDemoLetter
      ? []
      : buildConsistencyNotes(saved.text, state.cpt.internship),
  };
  const isStale = analysis !== null && text !== saved.text;
  const email = analysis && draftEmployerEmail(analysis, state.cpt.internship);
  const trimmed = text.trim();

  /** Uses Claude if the student allows it, and the built-in checker if not or if it fails. */
  const analyze = async (letter: string, isDemo: boolean) => {
    let result: OfferLetterAnalysis;
    if (useClaude) {
      setIsAnalyzing(true);
      try {
        result = toOfferLetterAnalysis(await requestAiAnalysis(letter), 'Claude');
      } catch (error) {
        result = {
          ...analyzeOfferLetter(letter, state.cpt.internship, false),
          fallbackReason:
            error instanceof AiAnalysisError ? error.message : FALLBACK_REASON.unreachable,
        };
      } finally {
        setIsAnalyzing(false);
      }
    } else {
      result = analyzeOfferLetter(letter, state.cpt.internship, false);
    }
    saveOfferLetter({ text: letter, analysis: result, usedDemoLetter: isDemo });
  };

  const runAnalysis = () => {
    if (trimmed.length < 40 || isAnalyzing) return;
    void analyze(text, usedDemo);
  };

  const loadDemo = () => {
    if (isAnalyzing) return;
    const letter = buildDemoLetter(demoDates());
    setText(letter);
    setUsedDemo(true);
    void analyze(letter, true);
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
          title="Check your offer letter"
          intro={`Paste your letter. Bridge looks for the ${OFFER_CHECKS.length} details a CPT request needs and tells you what to ask your employer for.`}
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
              <label htmlFor="offer-text" className="field__label">
                Your offer letter
              </label>
              {usedDemo ? <Badge tone="brand">Demo letter</Badge> : null}
            </div>
            <textarea
              id="offer-text"
              className="paste-panel__textarea"
              value={text}
              disabled={isAnalyzing}
              maxLength={MAX_LETTER_CHARS}
              placeholder="Paste all of it, from the letterhead at the top to the signature at the bottom."
              aria-describedby="letter-privacy"
              onChange={(event) => {
                setText(event.target.value);
                setUsedDemo(false);
              }}
            />

            <div className="ai-choice">
              <label className="check-line">
                <input
                  type="checkbox"
                  checked={useClaude}
                  disabled={isAnalyzing}
                  onChange={(event) => setUseClaude(event.target.checked)}
                />
                Let Claude read it
              </label>
              <p id="letter-privacy" className="small muted">
                {useClaude
                  ? 'The letter’s text is sent to Anthropic, which makes Claude. ID numbers are removed first, and your profile isn’t included.'
                  : 'Your letter stays in this browser and simple rules check it. Claude may cope better with unusual wording, but the letter has to be sent to it.'}{' '}
                <Link to="/privacy">How your information is handled</Link>
              </p>
            </div>

            <div className="paste-panel__actions">
              <Button onClick={runAnalysis} disabled={trimmed.length < 40 || isAnalyzing}>
                {isAnalyzing ? 'Reading…' : 'Check my letter'}
              </Button>
              <Button variant="secondary" onClick={loadDemo} disabled={isAnalyzing}>
                Use a sample letter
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

          </div>

          <div className="stack-4">
            {isAnalyzing ? (
              <AnalyzingPanel checkCount={OFFER_CHECKS.length} />
            ) : !analysis ? (
              <EmptyState
                title="No letter checked yet"
                body="Paste yours, or use the sample letter to see how it works. The sample has one detail missing on purpose."
                action={
                  <Button variant="secondary" onClick={loadDemo}>
                    <DocumentIcon size={14} />
                    Use a sample letter
                  </Button>
                }
              />
            ) : (
              <>
                {isStale ? (
                  <p className="stale-note" role="status">
                    You’ve changed the letter since this check. Check it again to update the result.
                  </p>
                ) : null}
                <DocumentChecker analysis={analysis} definitions={OFFER_CHECKS} />
                {email ? <EmailDraftCard draft={email} /> : null}
                <p className="small muted">
                  This checks what the letter says. It doesn’t decide whether your request will be
                  approved.
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
