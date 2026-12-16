import { type FormEvent, useState } from 'react';
import { Eye, EyeOff, LogOut, Monitor, Moon, RefreshCw, Share, Smartphone, SquarePlus, Sun } from 'lucide-react';
import { ConfirmSheet } from '../components/Sheet';
import { APP_VERSION } from '../config';
import { syncSummary } from '../components/SyncBadge';
import { promptInstall, useInstall } from '../lib/install';
import { sendPasswordReset, signIn, signOut, signUp, syncNow, type SyncState } from '../lib/sync';
import { type Theme, getTheme, setTheme } from '../lib/theme';

interface SettingsScreenProps {
  sync: SyncState;
  notify: (text: string) => void;
}

export function SettingsScreen({ sync, notify }: SettingsScreenProps) {
  return (
    <div className="screen">
      <header className="screen-header">
        <h1>Settings</h1>
      </header>
      <AccountCard sync={sync} notify={notify} />
      <AppearanceCard />
      <InstallCard />
      <section className="card about">
        <h2 className="card-title">About</h2>
        <p>
          Habit Tracker {APP_VERSION}. Your habits are saved on this device first, so the app works
          offline. When you're signed in, they're also backed up to your account and kept in step on all your devices.
        </p>
      </section>
    </div>
  );
}

// ---------- Account & sync ----------

function AccountCard({ sync, notify }: SettingsScreenProps) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (sync.status === 'off') {
    return (
      <section className="card">
        <h2 className="card-title">Account & sync</h2>
        <p className="muted">Sync isn't set up in this copy of the app.</p>
      </section>
    );
  }

  if (!sync.user) {
    return (
      <section className="card">
        <h2 className="card-title">Account & sync</h2>
        <p className="muted">Back up your habits and use them on all your devices.</p>
        {sync.message && <p className="form-message is-warning" role="status">{sync.message}</p>}
        <AuthForm />
      </section>
    );
  }

  const confirmSignOut = async () => {
    setBusy(true);
    setError('');
    try {
      await signOut();
      setConfirming(false);
      notify('Signed out. Your habits are safe in your account.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card">
      <h2 className="card-title">Account & sync</h2>
      <div className="account">
        <span className="avatar" aria-hidden="true">{sync.user.email.slice(0, 1).toUpperCase()}</span>
        <div className="account-text">
          <strong>{sync.user.email}</strong>
          <span className={`sync-line is-${sync.status}`}>{syncSummary(sync)}</span>
        </div>
      </div>
      <div className="btn-row">
        <button type="button" className="btn btn-secondary" onClick={() => void syncNow()} disabled={sync.status === 'syncing'}>
          <RefreshCw size={18} className={sync.status === 'syncing' ? 'spin' : undefined} /> Sync now
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => { setError(''); setConfirming(true); }}>
          <LogOut size={18} /> Sign out
        </button>
      </div>

      {confirming && (
        <ConfirmSheet
          title="Sign out?"
          body="Your habits stay safe in your account. They'll be removed from this device until you sign in again."
          confirmLabel="Sign out"
          busy={busy}
          error={error}
          onConfirm={confirmSignOut}
          onClose={() => setConfirming(false)}
        />
      )}
    </section>
  );
}

type AuthMode = 'signin' | 'signup' | 'reset';

function AuthForm() {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; kind: 'error' | 'success' } | null>(null);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setMessage(null);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      if (mode === 'signin') {
        await signIn(email.trim(), password);
      } else if (mode === 'signup') {
        const { needsConfirmation } = await signUp(email.trim(), password);
        if (needsConfirmation) {
          setMessage({ kind: 'success', text: 'Almost done! Open the confirmation link we emailed you, then sign in here.' });
          setMode('signin');
        }
      } else {
        await sendPasswordReset(email.trim());
        setMessage({ kind: 'success', text: 'If that email has an account, a reset link is on its way.' });
      }
    } catch (err) {
      setMessage({ kind: 'error', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const submitLabel = { signin: 'Sign in', signup: 'Create account', reset: 'Send reset link' }[mode];

  return (
    <form className="stack" onSubmit={submit}>
      {mode !== 'reset' && (
        <div className="segmented" role="tablist" aria-label="Sign in or create an account">
          <button type="button" role="tab" aria-selected={mode === 'signin'} onClick={() => switchMode('signin')}>Sign in</button>
          <button type="button" role="tab" aria-selected={mode === 'signup'} onClick={() => switchMode('signup')}>Create account</button>
        </div>
      )}
      {mode === 'reset' && <p className="muted">Enter your email and we'll send you a link to choose a new password.</p>}

      <label className="field">
        <span>Email</span>
        <input type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} />
      </label>

      {mode !== 'reset' && (
        <label className="field">
          <span>Password</span>
          <span className="password-field">
            <input
              type={showPassword ? 'text' : 'password'}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              minLength={6}
              required
              value={password}
              onChange={event => setPassword(event.target.value)}
            />
            <button
              type="button"
              className="icon-btn"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </span>
          {mode === 'signup' && <small className="muted">At least 6 characters.</small>}
        </label>
      )}

      {message && (
        <p className={`form-message ${message.kind === 'error' ? 'is-error' : 'is-success'}`} role="status">
          {message.text}
        </p>
      )}

      <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
        {busy ? 'One moment…' : submitLabel}
      </button>

      {mode === 'signin' && (
        <button type="button" className="link-btn" onClick={() => switchMode('reset')}>Forgot password?</button>
      )}
      {mode === 'reset' && (
        <button type="button" className="link-btn" onClick={() => switchMode('signin')}>Back to sign in</button>
      )}
    </form>
  );
}

// ---------- Appearance ----------

const THEMES: { id: Theme; label: string; Icon: typeof Sun }[] = [
  { id: 'system', label: 'Auto', Icon: Monitor },
  { id: 'light', label: 'Light', Icon: Sun },
  { id: 'dark', label: 'Dark', Icon: Moon },
];

function AppearanceCard() {
  const [theme, setThemeState] = useState<Theme>(getTheme);
  return (
    <section className="card">
      <h2 className="card-title">Appearance</h2>
      <div className="segmented" role="radiogroup" aria-label="Theme">
        {THEMES.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={theme === id}
            onClick={() => { setTheme(id); setThemeState(id); }}
          >
            <Icon size={16} /> {label}
          </button>
        ))}
      </div>
    </section>
  );
}

// ---------- Install ----------

function InstallCard() {
  const { canPrompt, installed, isIOS } = useInstall();
  return (
    <section className="card">
      <h2 className="card-title">Install the app</h2>
      {installed ? (
        <p className="muted"><Smartphone size={16} className="inline-icon" /> Installed. Open it from your home screen or app list.</p>
      ) : canPrompt ? (
        <>
          <p className="muted">Add Habit Tracker to your home screen. It opens like a normal app and works offline.</p>
          <button type="button" className="btn btn-primary" onClick={() => void promptInstall()}>
            <SquarePlus size={18} /> Install app
          </button>
        </>
      ) : isIOS ? (
        <p className="muted">
          In Safari, tap <Share size={16} className="inline-icon" aria-label="Share" /> Share, then <strong>Add to Home Screen</strong>.
        </p>
      ) : (
        <p className="muted">Open your browser's menu and choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.</p>
      )}
    </section>
  );
}
