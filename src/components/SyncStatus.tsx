import { useEffect } from 'react';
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
  const { state, sync } = useBridge();
  const { status, changed, review, reviewFailed, error, interrupted } = sync.snapshot();
  useEffect(() => {
    if (status === 'saved') return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [status]);
  if (state.demoMode) return null;
  return (
    <div className="container sync-status">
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
          Unsaved edits stay in this tab while the session is valid. Reconnect before reloading,
          closing or signing out.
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
          <h2>Compare progress</h2>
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
            <details key={name}>
              <summary>
                {name} · {version.profile.major || 'Incomplete profile'}
              </summary>
              <pre>{JSON.stringify(personalSnapshot(version), null, 2)}</pre>
            </details>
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
