import { type FormEvent, useState } from 'react';
import { Sheet } from '../components/Sheet';
import { cancelRecovery, setNewPassword } from '../lib/sync';

/** Shown after opening a password-reset link from the email. */
export function PasswordRecovery({ onDone }: { onDone: (text: string) => void }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await setNewPassword(password);
      onDone('Your new password is saved.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet title="Choose a new password" onClose={cancelRecovery}>
      <form className="stack" onSubmit={submit}>
        <label className="field">
          <span>New password</span>
          <input
            type="password"
            autoComplete="new-password"
            minLength={6}
            required
            value={password}
            onChange={event => setPassword(event.target.value)}
          />
        </label>
        {error && <p className="form-message is-error" role="alert">{error}</p>}
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? 'Saving…' : 'Save new password'}
        </button>
      </form>
    </Sheet>
  );
}
