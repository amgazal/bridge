import { Card } from '../../components/Card';
import { CopyButton } from '../../components/CopyButton';
import type { EmailDraft } from '../../utils/employerEmail';

/** One email that asks for everything missing. The student sends it themselves. */
export function EmailDraftCard({ draft }: { draft: EmailDraft }) {
  return (
    <Card>
      <h2 className="card__title">An email you can send your employer</h2>
      <p className="email-draft__subject">
        <span className="muted">Subject:</span> {draft.subject}
      </p>
      <pre className="email-draft__body">{draft.body}</pre>
      <p className="actions-row">
        <CopyButton text={draft.body} label="Copy the email" />
        <a
          className="btn btn--ghost"
          href={`mailto:?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(draft.body)}`}
        >
          Open in my email app
        </a>
      </p>
    </Card>
  );
}
