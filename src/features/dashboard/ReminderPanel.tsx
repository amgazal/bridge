import { report, classify } from '../../operations';
import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { ReminderListSchema, type Reminder } from '../../domain/reminders';
import { AccountContext } from '../../auth/context';
import { Button } from '../../components/Button';
import { Card, CardHeader } from '../../components/Card';
import { useBridge } from '../../hooks/useBridge';
import './reminders.css';

type Draft = { title: string; localTime: string; timeZone: string; consent: boolean };

const STATUS_LABEL: Record<Reminder['status'], string> = {
  scheduled: 'Scheduled',
  notifications_off: 'Notifications off',
  dispatching: 'Scheduling delivery',
  queued: 'Queued for delivery',
  cancelling: 'Cancellation pending',
  delivered: 'Delivered in Bridge',
  cancelled: 'Cancelled',
  failed: 'Delivery failed',
};

function localInput(value: string): string {
  return value.replace(' ', 'T').slice(0, 16);
}

function draftFrom(reminder?: Reminder, timeZone = 'UTC'): Draft {
  return {
    title: reminder?.title ?? '',
    localTime: reminder ? localInput(reminder.scheduled_local) : '',
    timeZone: reminder?.time_zone ?? timeZone,
    consent: reminder?.notification_consent ?? false,
  };
}

function errorNotice(status?: number): string {
  if (status === 409)
    return 'This reminder changed in another tab. The latest version has been loaded.';
  if (status === 422)
    return 'Choose a future date and time that exists in the selected timezone. Times skipped or repeated by daylight saving are not accepted.';
  return 'Reminder could not be saved. Reconnect and try again.';
}

export function ReminderPanel() {
  const account = useContext(AccountContext);
  const { state } = useBridge();
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editing, setEditing] = useState<Reminder | null>(null);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const zones = useMemo(() => {
    const supported = Intl.supportedValuesOf?.('timeZone') ?? [];
    return [...new Set([browserZone, 'UTC', ...supported, ...reminders.map((r) => r.time_zone)])];
  }, [browserZone, reminders]);
  const db = account?.db;
  const signal = account?.signal;
  const owner = state.profileId;
  const form = useRef<HTMLFormElement>(null);
  const panelTitle = useRef<HTMLSpanElement>(null);
  const showing = !!draft;
  const wasShowing = useRef(false);
  useEffect(() => {
    if (showing) form.current?.querySelector('input')?.focus();
    else if (wasShowing.current) panelTitle.current?.focus();
    wasShowing.current = showing;
  }, [showing]);
  const sequence = useRef(0);
  const [failed, setFailed] = useState(false);
  const instance = state.cpt.instanceId;

  const load = useCallback(async () => {
    if (!db || !signal || signal.aborted) return;
    const request = ++sequence.current;
    const result = await db.rpc('bridge_reminder_list', { actor: owner }).abortSignal(signal);
    if (signal.aborted || request !== sequence.current) return;
    setFailed(true);
    if (result.error) {
      report('reminder', classify(result.status));
      setNotice('Reminders are temporarily unavailable. Reconnect and retry.');
      return;
    }
    const parsed = ReminderListSchema.safeParse(result.data);
    if (!parsed.success) {
      setNotice('Reminder data could not be verified.');
      return;
    }
    setFailed(false);
    setReminders(parsed.data.filter((r) => r.instance_id === instance));
    setNotice('');
  }, [db, owner, signal, instance]);

  useEffect(() => {
    if (!db || !signal || state.demoMode) {
      return;
    }
    let active = true;
    async function refresh() {
      try {
        await load();
      } catch {
        report('reminder', 'temporary');
        if (active && !signal?.aborted)
          setNotice('Reminders are temporarily unavailable. Reconnect and retry.');
      } finally {
        if (active) setLoading(false);
      }
    }
    const start = window.setTimeout(refresh, 0);

    return () => {
      active = false;
      window.clearTimeout(start);
    };
  }, [db, load, signal, state.demoMode]);

  useEffect(() => {
    if (!db || state.demoMode || draft || busy || notice) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) void load();
    }, 60000);
    return () => window.clearInterval(timer);
  }, [db, load, state.demoMode, draft, busy, notice]);

  if (!account?.email || !db || !signal || state.demoMode) return null;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!db || !signal || signal.aborted || busy || !draft) return;
    setBusy(true);
    setNotice('');
    try {
      const result = await db
        .rpc('bridge_reminder_save', {
          actor: owner,
          reminder_id: editing?.id ?? null,
          expected_revision: editing?.revision ?? null,
          instance_id: state.cpt.instanceId,
          title: draft.title.trim(),
          local_time: draft.localTime.replace('T', ' ') + ':00',
          time_zone: draft.timeZone,
          consent: draft.consent,
        })
        .abortSignal(signal);
      if (!signal.aborted) {
        if (result.error) {
          report('reminder', classify(result.status));
          if (result.status === 409) {
            setDraft(null);
            setEditing(null);
            await load();
          }
          setNotice(errorNotice(result.status));
        } else {
          setDraft(null);
          setEditing(null);
          await load();
        }
      }
    } catch {
      report('reminder', 'temporary');
      if (!signal.aborted) setNotice('Reminder could not be saved. Reconnect and try again.');
    } finally {
      setBusy(false);
    }
  }

  async function cancel(reminder: Reminder) {
    if (!db || !signal || signal.aborted || busy) return;
    setBusy(true);
    setNotice('');
    try {
      const result = await db
        .rpc('bridge_reminder_cancel', {
          actor: owner,
          reminder_id: reminder.id,
          expected_revision: reminder.revision,
        })
        .abortSignal(signal);
      if (!signal.aborted) {
        if (result.error) {
          report('reminder', classify(result.status));
          if (result.status === 409) {
            setDraft(null);
            setEditing(null);
            await load();
          }
          setNotice(errorNotice(result.status));
        } else {
          await load();
        }
      }
    } catch {
      report('reminder', 'temporary');
      if (!signal.aborted) setNotice('Reminder could not be cancelled. Reconnect and retry.');
    } finally {
      setBusy(false);
    }
  }

  function edit(reminder?: Reminder) {
    setEditing(reminder ?? null);
    setDraft(draftFrom(reminder, browserZone));
    setNotice('');
  }

  return (
    <Card className="reminders">
      <CardHeader
        title={
          <span tabIndex={-1} ref={panelTitle}>
            Your reminders
          </span>
        }
        action={
          !draft ? (
            <Button size="sm" variant="secondary" disabled={loading || busy} onClick={() => edit()}>
              Add reminder
            </Button>
          ) : null
        }
      />
      <p className="small muted">
        Choose a time within the next 365 days. Confirm official deadlines with your school.
        Notifications appear here when you visit Bridge. This development preview requires a running
        dispatcher and configured delivery.
      </p>

      <Button variant="ghost" size="sm" disabled={busy || loading} onClick={() => void load()}>
        Refresh reminders
      </Button>
      {loading ? <p role="status">Loading reminders…</p> : null}
      {!loading && !failed && reminders.length === 0 && !draft ? (
        <p className="small muted">No reminders yet.</p>
      ) : null}

      {reminders.map((reminder) => (
        <div className="reminder-row" key={reminder.id} role="group" aria-label={reminder.title}>
          <div className="reminder-row__details">
            <strong>
              {reminder.status === 'delivered' ? 'Reminder due · ' : ''}
              {reminder.title}
            </strong>
            <span>
              {new Date(reminder.scheduled_at).toLocaleString(undefined, {
                timeZone: reminder.time_zone,
                dateStyle: 'medium',
                timeStyle: 'short',
              })}{' '}
              ({reminder.time_zone})
            </span>
            <span role="status" className={`reminder-status reminder-status--${reminder.status}`}>
              {STATUS_LABEL[reminder.status]}
            </span>
          </div>
          {reminder.status !== 'delivered' ? (
            <div className="reminder-row__actions">
              <Button
                size="sm"
                variant="ghost"
                disabled={busy || !!draft}
                onClick={() => edit(reminder)}
              >
                Edit
              </Button>
              {reminder.status !== 'cancelled' ? (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy || !!draft}
                  onClick={() => void cancel(reminder)}
                >
                  Cancel
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      ))}

      {draft ? (
        <form ref={form} className="reminder-form" onSubmit={(event) => void save(event)}>
          <label className="field">
            Reminder
            <input
              className="field__control"
              maxLength={120}
              required
              value={draft.title}
              onChange={(event) => setDraft({ ...draft, title: event.target.value })}
            />
          </label>
          <label className="field">
            Date and time
            <input
              className="field__control"
              type="datetime-local"
              disabled={!!editing && !draft.consent}
              required
              value={draft.localTime}
              onChange={(event) => setDraft({ ...draft, localTime: event.target.value })}
            />
          </label>
          <label className="field">
            Timezone
            <select
              className="field__control"
              disabled={!!editing && !draft.consent}
              value={draft.timeZone}
              onChange={(event) => setDraft({ ...draft, timeZone: event.target.value })}
            >
              {zones.map((zone) => (
                <option key={zone} value={zone}>
                  {zone}
                </option>
              ))}
            </select>
          </label>
          <label className="reminder-consent">
            <input
              type="checkbox"
              required={!editing}
              checked={draft.consent}
              onChange={(event) => setDraft({ ...draft, consent: event.target.checked })}
            />
            Send me an in-app notification for this reminder. I can cancel it or turn notifications
            off later. Scheduling sends an opaque event ID and delay to Relay. The title stays in
            Bridge.
          </label>
          {editing && !draft.consent && <p>Turning notifications off keeps the previous time.</p>}
          <div className="reminder-form__actions">
            <Button type="submit" disabled={busy || (!draft.consent && !editing)}>
              {editing ? 'Save changes' : 'Create reminder'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={() => {
                setDraft(null);
                setEditing(null);
              }}
            >
              Close
            </Button>
          </div>
        </form>
      ) : null}
      <p role="status">{busy ? 'Updating reminders…' : notice}</p>
    </Card>
  );
}
