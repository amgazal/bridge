import { report } from '../operations';
import { useEffect, useRef } from 'react';
import { useBridge } from '../hooks/useBridge';
import { personalSnapshot } from '../persistence/codec';
import { Button } from './Button';
const labels = {
  saved: 'Saved to account',
  saving: 'Saving…',
  failed: 'Save or load failed',
  pending: 'Pending save',
  conflict: 'Conflict with saved progress',
};
export function SyncStatus() {
  const comparison = useRef<HTMLHeadingElement>(null);
  const { state, sync } = useBridge();
  const { status, changed, review, reviewFailed, error, interrupted } = sync.snapshot();
  useEffect(() => {
    if (status === 'failed') report('sync', 'temporary');
    if (status === 'conflict') report('sync', 'action');
    if (status === 'saved') return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [status]);
  useEffect(() => {
    if (review) comparison.current?.focus();
  }, [review]);
  if (state.demoMode) return null;
  return (
    <div
      role="region"
      aria-label="Account progress"
      className="container sync-status"
      data-state={changed ? 'conflict' : status}
    >
      <span role="status">
        {status === 'failed' && interrupted
          ? 'Import verification failed'
          : status === 'saved' && changed
            ? 'Review saved progress.'
            : labels[status]}{' '}
        {changed && 'Another tab changed account progress.'}
      </span>
      {status !== 'saved' && status !== 'saving' && (
        <p>
          {status === 'conflict'
            ? 'Review both versions before choosing which to keep.'
            : 'Reconnect and retry before reloading, closing this tab or signing out.'}{' '}
          Unsaved edits stay in this tab only while the session is valid.
        </p>
      )}
      {error === 'invalid' && (
        <p role="alert">
          Check the submitted fields. Review saved progress before replacing a draft that could not
          be saved.
        </p>
      )}
      {((status === 'failed' && !interrupted) || status === 'pending') && (
        <Button size="sm" variant="secondary" onClick={sync.retry}>
          Retry
        </Button>
      )}
      {(status === 'conflict' || status === 'failed' || changed) && (
        <Button size="sm" variant="ghost" onClick={() => void sync.review()}>
          Review changes
        </Button>
      )}
      {reviewFailed && <p role="alert">Could not check saved progress. Reconnect and try again.</p>}
      {review && (
        <section className="card account-controls">
          <h2 tabIndex={-1} ref={comparison}>
            Compare progress
          </h2>
          <p>
            Review both versions. Using either version replaces the other. Copy needed fields before
            choosing. Replacing different internship details can reset document findings.
          </p>
          {(
            [
              ['This tab', state],
              ['Saved account', review.state],
            ] as const
          ).map(([name, version]) => (
            <div key={name} className="version-review">
              <h3>
                {name} · {version.profile.major || 'Incomplete profile'}
              </h3>
              <p>
                {version.cpt.internship.employer || 'No employer entered'} ·{' '}
                {Object.keys(version.cpt.worksheet).length} worksheet responses ·{' '}
                {version.cpt.offerLetter.analysis ? 'Letter checked' : 'Letter unchecked'}
              </p>
              <details>
                <summary>View all fields for {name.toLowerCase()}</summary>
                <pre tabIndex={0} role="region" aria-label={name + ' fields'}>
                  {JSON.stringify(personalSnapshot(version), null, 2)}
                </pre>
              </details>
            </div>
          ))}
          <Button
            onClick={() => {
              if (window.confirm('Discard this draft and use the saved account version?'))
                sync.resolve(false);
            }}
          >
            Use saved account version
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              if (window.confirm('Replace the reviewed account progress with this draft?'))
                sync.resolve(true);
            }}
          >
            Replace with this draft
          </Button>
        </section>
      )}
    </div>
  );
}
