import { type FormEvent, useEffect, useState } from 'react';
import { useSyncState } from '../lib/hooks';
import { sendPasswordReset, signIn, signUp } from '../lib/sync';
import { Icon } from './Icon';
import { WELCOME_PHOTOS } from './photos';
import { Sheet } from './Sheet';

type AuthMode = 'signin' | 'signup' | 'reset';

const HEADINGS: Record<AuthMode, { title: string; text: string }> = {
  signin: { title: 'Welcome back', text: 'Sign in to load your habits on this device.' },
  signup: { title: 'Back up your habits', text: 'Create a free account to keep your habits safe and in sync on every device.' },
  reset: { title: 'Forgot your password?', text: 'Enter your email and we’ll send you a link to choose a new one.' },
};

/**
 * Signing in lives in its own full sheet (opened from the profile or the welcome screen),
 * the way most apps do it, rather than as a form sitting open on a page.
 */
export function AuthSheet({ onClose, startWith = 'signup' }: { onClose: () => void; startWith?: AuthMode }) {
  const sync = useSyncState();
  const [mode, setMode] = useState<AuthMode>(startWith);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; kind: 'error' | 'success' } | null>(
    sync.message ? { kind: 'error', text: sync.message } : null,
  );

  // Signed in: the sheet's job is done.
  useEffect(() => {
    if (sync.user) onClose();
  }, [sync.user, onClose]);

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
  const heading = HEADINGS[mode];

  return (
    <Sheet title={heading.title} onClose={onClose} bare>
      <form className="auth" onSubmit={submit}>
        <div className="auth-hero">
          <img src={WELCOME_PHOTOS[0]} alt="" />
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="close" size={20} />
          </button>
          <div>
            <h2>{heading.title}</h2>
            <p>{heading.text}</p>
          </div>
        </div>

        {mode === 'signup' && (
          <div className="auth-perks">
            <span><Icon name="shield" size={16} fill /> Safe backup</span>
            <span><Icon name="sync" size={16} /> All your devices</span>
            <span><Icon name="lock" size={16} fill /> No ads, no tracking</span>
          </div>
        )}

        <label className="field">
          <span>Email</span>
          <input
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            placeholder="you@example.com"
            value={email}
            onChange={event => setEmail(event.target.value)}
          />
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
                placeholder={mode === 'signup' ? 'At least 6 characters' : 'Your password'}
                value={password}
                onChange={event => setPassword(event.target.value)}
              />
              <button
                type="button"
                className="icon-btn"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                <Icon name={showPassword ? 'eye-off' : 'eye'} size={20} />
              </button>
            </span>
          </label>
        )}

        {mode === 'signin' && (
          <button type="button" className="forgot" onClick={() => switchMode('reset')}>Forgot password?</button>
        )}

        {message && (
          <p className={`form-message ${message.kind === 'error' ? 'is-error' : 'is-success'}`} role="status">
            {message.text}
          </p>
        )}

        <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy}>
          {busy ? 'One moment…' : submitLabel}
        </button>

        {mode === 'signin' && (
          <button type="button" className="link-btn" onClick={() => switchMode('signup')}>
            New here? <strong>Create an account</strong>
          </button>
        )}
        {mode === 'signup' && (
          <button type="button" className="link-btn" onClick={() => switchMode('signin')}>
            Already have an account? <strong>Sign in</strong>
          </button>
        )}
        {mode === 'reset' && (
          <button type="button" className="link-btn" onClick={() => switchMode('signin')}>
            <strong>Back to sign in</strong>
          </button>
        )}
      </form>
    </Sheet>
  );
}
