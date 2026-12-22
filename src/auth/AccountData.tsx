import { ReminderListSchema } from '../domain/reminders';
import { useState, type FormEvent } from 'react';
import { Button } from '../components/Button';
import { useBridge } from '../hooks/useBridge';
import { hydrate, personalSnapshot, type PersonalSnapshot } from '../persistence/codec';
import { guestCopy, removeVerified } from '../persistence/transfer';
import type { Account } from './context';

function inventory(data: PersonalSnapshot) {
  const attempts = [data.cpt, ...data.otherInstances];
  return (
    <p>
      {data.profile.major || 'Incomplete profile'} · {attempts.length} CPT preparation(s) ·{' '}
      {attempts.reduce((n, item) => n + Object.keys(item.worksheet).length, 0)} worksheet
      response(s) · {attempts.filter((item) => item.result).length} document check(s)
    </p>
  );
}

export function AccountData({ account }: { account: Account }) {
  const { sync, state } = useBridge();
  const view = sync.snapshot();
  const [copy, setCopy] = useState(guestCopy);
  const [approved, setApproved] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const { signal, db, email } = account;
  if (!signal || !db || !email || state.demoMode) return null;
  const interrupted = view.interrupted === copy?.revision && !!copy && view.status === 'failed';
  const ready = view.status === 'saved' && !view.changed;
  async function download() {
    if (!db || !signal) return;
    const result = await db.rpc('bridge_export', { actor: state.profileId }).abortSignal(signal);
    if (signal.aborted) return;
    if (result.error || !result.data || !('snapshot' in result.data)) {
      setNotice('Export unavailable. Reconnect and retry.');
      return;
    }
    const reminders = ReminderListSchema.safeParse(result.data.reminders);
    if (!reminders.success) {
      setNotice('Cannot verify reminders.');
      return;
    }
    const saved = hydrate(result.data.snapshot);
    if (signal.aborted) return;
    if (result.data.snapshot && saved?.profileId !== state.profileId) {
      setNotice('Cannot verify export.');
      return;
    }
    const file = new Blob(
      [
        JSON.stringify(
          {
            exportedAt: new Date(),
            reminders: reminders.data,
            progress: saved ? personalSnapshot(saved) : null,
          },
          null,
          2,
        ),
      ],
      { type: 'application/json' },
    );
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = 'bridge-progress.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  async function destroy(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!db || !signal || !email || busy) return;
    const password = String(new FormData(event.currentTarget).get('password'));
    event.currentTarget.reset();
    setBusy(true);
    const fresh = account.recovery();
    try {
      const start = await db.rpc('bridge_begin_deletion').abortSignal(signal);
      if (!start.data || signal.aborted) throw Error();
      const login = await fresh.auth.signInWithPassword({ email, password });
      if (login.data.user?.id !== state.profileId || signal.aborted) throw Error();
      const removed = await fresh
        .rpc('bridge_delete_account', { challenge: start.data })
        .abortSignal(signal);
      if (signal.aborted) return;
      if (removed.data !== true) throw Error();
      await account.client.auth.signOut({ scope: 'local' });
    } catch {
      setNotice(
        'Deletion could not be confirmed. Check your password and connection before retrying.',
      );
    } finally {
      await fresh.auth.signOut({ scope: 'local' });
      setBusy(false);
    }
  }
  return (
    <div className="account-controls">
      {copy && (
        <section className="account-controls card">
          <h2>Guest progress on this browser</h2>
          {inventory(copy.data)}
          {view.verified === copy.revision ? (
            <>
              <p>Verified against the saved account copy. You can keep both copies.</p>
              <Button
                disabled={!ready || busy}
                variant="secondary"
                onClick={async () => {
                  if (!window.confirm('Remove only this verified guest copy from this browser?'))
                    return;
                  const result = await db
                    .rpc('bridge_load', { actor: state.profileId })
                    .abortSignal(signal);
                  if (
                    !signal.aborted &&
                    result.data?.revision === view.importToken &&
                    (await removeVerified(copy, personalSnapshot(state), signal))
                  ) {
                    setCopy(null);
                    setNotice('Guest copy removed.');
                  } else
                    setNotice(
                      'Could not verify both copies. Review them before removing anything.',
                    );
                }}
              >
                Remove guest copy
              </Button>
            </>
          ) : (
            <>
              <p>
                Import your profile, internship, worksheet and sanitized findings into{' '}
                <strong>{email}</strong>. Letter text and excerpts stay out of the import. Skip this
                step to keep your guest copy separate.
              </p>
              {view.hasProgress && (
                <>
                  <strong>This replaces all saved account progress.</strong>
                  {inventory(personalSnapshot(state))}
                  <p>
                    Export first to keep a copy. Replacing a preparation can also remove its
                    reminders.
                  </p>
                </>
              )}
              <label>
                <input
                  type="checkbox"
                  checked={approved}
                  onChange={(e) => setApproved(e.target.checked)}
                />{' '}
                {view.hasProgress
                  ? 'I approve replacing the saved account progress.'
                  : 'I approve uploading this guest progress.'}
              </label>
              {view.interrupted && (
                <p role="alert">
                  We could not verify the import. Your guest copy remains on this device. Review the
                  saved version before replacing it. A previously imported copy cannot overwrite
                  subsequent edits.
                </p>
              )}
              <Button
                disabled={!approved || busy || (!ready && (!interrupted || view.changed))}
                onClick={() => void sync.importGuest(copy)}
              >
                Import guest progress
              </Button>
              <Button variant="ghost" onClick={() => setCopy(null)}>
                Keep separate
              </Button>
            </>
          )}
        </section>
      )}
      <h2>Account data</h2>
      <p>
        Download saved progress and reminders. This private file may include personal details.
        Unsaved edits are excluded.
      </p>
      <Button variant="secondary" onClick={download}>
        Export saved progress
      </Button>
      <Button variant="ghost" onClick={() => void sync.review()}>
        Check for changes
      </Button>
      {!deleting ? (
        <Button variant="ghost" className="danger-link" onClick={() => setDeleting(true)}>
          Delete account
        </Button>
      ) : (
        <form className="account-controls card" onSubmit={destroy}>
          <p>
            Permanently delete {email}, all saved progress, reminders and active sessions. Unsaved
            edits will be lost. Guest data and downloaded files remain.
          </p>
          <label>
            Current password
            <input
              className="field__control"
              type="password"
              name="password"
              autoComplete="current-password"
              required
            />
          </label>
          <label>
            <input type="checkbox" required /> I understand this cannot be undone.
          </label>
          <Button disabled={busy} type="submit">
            Permanently delete account
          </Button>
          <Button disabled={busy} type="button" variant="ghost" onClick={() => setDeleting(false)}>
            Cancel
          </Button>
        </form>
      )}
      {notice && <p role="status">{notice}</p>}
    </div>
  );
}
