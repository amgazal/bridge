import { report, classify } from '../operations';
import { AccountData } from './AccountData';
import { useBridge } from '../hooks/useBridge';
import { useContext, useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { AppShell, PageHeader } from '../components/AppShell';
import { Button } from '../components/Button';
import { AccountContext } from './context';

const titles = {
  login: 'Sign in',
  register: 'Create account',
  verify: 'Verify email',
  forgot: 'Request reset code',
  reset: 'Reset password',
};
type Mode = keyof typeof titles;

export function AccountPage() {
  const { sync } = useBridge();
  const account = useContext(AccountContext);
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  if (!account) return <Navigate to="/" replace />;
  const { client, recovery } = account;
  function change(next: Mode) {
    setMode(next);
    setNotice('');
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = new FormData(e.currentTarget);
    const password = String(form.get('password'));
    const token = String(form.get('code'));
    setBusy(true);
    setNotice('');
    try {
      const auth = client.auth;
      if (mode === 'register') {
        const { error } = await auth.signUp({ email, password });
        if (error) throw error;
        change('verify');
      } else if (mode === 'verify') {
        const { error } = await auth.verifyOtp({ email, token, type: 'email' });
        if (error) throw error;
      } else if (mode === 'login') {
        const { error } = await auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else if (mode === 'forgot') {
        const { error } = await auth.resetPasswordForEmail(email);
        if (error) throw error;
        change('reset');
      } else {
        // A temporary recovery grant must never mount a progress editor.
        const temp = recovery().auth;
        const { error } = await temp.verifyOtp({ email, token, type: 'recovery' });
        if (error) throw error;
        try {
          const updated = await temp.updateUser({ password });
          if (updated.error) throw updated.error;
        } finally {
          await temp.signOut({ scope: 'local' });
        }
        change('login');
        setNotice('Password updated. Sign in again.');
      }
    } catch (error) {
      report('authentication', classify((error as { status?: number } | null)?.status));
      setNotice('Unable to continue. Check your connection and details or request a fresh code.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <AppShell showNav={false}>
      <div className="container setup">
        <PageHeader
          eyebrow="Bridge account"
          title={account.email ? 'Your account' : titles[mode]}
          intro={
            import.meta.env.MODE === 'staging'
              ? 'Account progress is saved to the staging server. Guest progress stays separate in this browser. Use synthetic data only.'
              : 'Account progress is saved to the local development server. Guest progress stays separate in this browser. Use synthetic data only.'
          }
        />
        <div className="card">
          {account.email ? (
            <div className="account-controls">
              <p>Signed in as {account.email}</p>
              <Link to="/profile">Open profile</Link>
              <Button
                disabled={busy}
                onClick={async () => {
                  if (
                    sync.snapshot().status !== 'saved' &&
                    !window.confirm('Sign out and discard any unsaved progress?')
                  )
                    return;
                  setBusy(true);
                  const { error } = await client.auth.signOut({ scope: 'local' });
                  if (error) setNotice('Could not sign out. Reconnect and retry.');
                  setBusy(false);
                }}
              >
                Sign out
              </Button>
              <AccountData account={account} />
            </div>
          ) : (
            <>
              <form aria-busy={busy} className="account-controls" key={mode} onSubmit={submit}>
                <label className="field">
                  Email
                  <input
                    className="field__control"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </label>
                {(mode === 'verify' || mode === 'reset') && (
                  <label className="field">
                    Code from your email
                    <input
                      name="code"
                      className="field__control"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      required
                      pattern="[0-9]{8}"
                    />
                  </label>
                )}
                {mode !== 'verify' && mode !== 'forgot' && (
                  <label className="field">
                    {mode === 'reset' ? 'New password' : 'Password'} (10 characters minimum)
                    <input
                      className="field__control"
                      type="password"
                      name="password"
                      required
                      minLength={10}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    />
                  </label>
                )}
                <Button type="submit" disabled={busy}>
                  {titles[mode]}
                </Button>
              </form>
              {mode === 'login' ? (
                (['register', 'verify', 'forgot'] as const).map((m) => (
                  <Button key={m} variant="ghost" disabled={busy} onClick={() => change(m)}>
                    {titles[m]}
                  </Button>
                ))
              ) : (
                <Button variant="ghost" disabled={busy} onClick={() => change('login')}>
                  Back to sign in
                </Button>
              )}
            </>
          )}
          <p role="status">{busy ? 'Working…' : notice}</p>
        </div>
      </div>
    </AppShell>
  );
}
