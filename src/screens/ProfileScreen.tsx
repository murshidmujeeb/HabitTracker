import { type FormEvent, type ReactNode, useMemo, useState } from 'react';
import { AuthSheet } from '../components/AuthForm';
import { Avatar, syncSummary } from '../components/Avatar';
import { Icon } from '../components/Icon';
import { REWARD_ART } from '../components/rewardArt';
import { ConfirmSheet, Sheet } from '../components/Sheet';
import { Rolling, TimeWheel, formatTime } from '../components/TimeWheel';
import { APP_VERSION } from '../config';
import type { DayKey } from '../lib/dates';
import type { UiIconName } from '../lib/icon-data';
import { promptInstall, useInstall } from '../lib/install';
import { type Prefs, setPrefs } from '../lib/prefs';
import { REWARDS, type RewardId } from '../lib/rewards';
import { activeHabits, bestStreak, timesDone } from '../lib/stats';
import { signOut, syncNow, type SyncState } from '../lib/sync';
import { type Theme, getTheme, setTheme } from '../lib/theme';
import type { Data } from '../lib/types';

interface ProfileScreenProps {
  data: Data;
  today: DayKey;
  sync: SyncState;
  prefs: Prefs;
  notify: (text: string) => void;
  /** Rewards collected so far. */
  earned: RewardId[];
  onOpenReward: (id: RewardId) => void;
  onBack: () => void;
}

export function ProfileScreen({ data, today, sync, prefs, notify, earned, onOpenReward, onBack }: ProfileScreenProps) {
  const [editingName, setEditingName] = useState(false);
  const [signingIn, setSigningIn] = useState<'signin' | 'signup' | null>(null);

  const stats = useMemo(() => {
    const habits = activeHabits(data).filter(h => h.kind !== 'quit');
    return {
      habits: activeHabits(data).length,
      checkIns: habits.reduce((sum, h) => sum + timesDone(data, h), 0),
      best: habits.reduce((max, h) => Math.max(max, bestStreak(data, h, today)), 0),
    };
  }, [data, today]);

  const name = prefs.name.trim();

  return (
    <div className="screen">
      <header className="top-bar">
        <button type="button" className="icon-btn" onClick={onBack} aria-label="Back">
          <Icon name="back" size={20} />
        </button>
        <h1 className="top-bar-title">Profile</h1>
        <span className="top-bar-spacer" aria-hidden="true" />
      </header>

      <section className="profile-head glass">
        <Avatar name={name} email={sync.user?.email} className="avatar-xl" />
        <h2>{name || 'Your profile'}</h2>
        <p>{sync.user ? sync.user.email : 'Habits saved on this device'}</p>
        <button type="button" className="chip" onClick={() => setEditingName(true)}>
          <Icon name="edit" size={15} /> {name ? 'Edit name' : 'Add your name'}
        </button>
      </section>

      <section className="profile-stats" aria-label="Your numbers">
        <div className="profile-stat glass"><strong>{stats.habits}</strong><span>Habits</span></div>
        <div className="profile-stat glass"><strong>{stats.checkIns.toLocaleString()}</strong><span>Check-ins</span></div>
        <div className="profile-stat glass"><strong>{stats.best}</strong><span>Best run</span></div>
      </section>

      <section className="stack" aria-label="Rewards">
        <h3 className="group-label rewards-label">
          Rewards <span className="section-note">{earned.length} of {REWARDS.length}</span>
        </h3>
        <div className="reward-grid glass">
          {REWARDS.map(r => {
            const has = earned.includes(r.id);
            return (
              <button
                key={r.id}
                type="button"
                className={`reward-tile ${has ? '' : 'is-locked'}`}
                onClick={() => onOpenReward(r.id)}
                aria-label={has ? `${r.title}, collected` : `${r.title}, not collected yet`}
              >
                <img src={REWARD_ART[r.id]} alt="" width={64} height={64} loading="lazy" />
                <span>{r.title}</span>
              </button>
            );
          })}
        </div>
      </section>

      {sync.status !== 'off' && !sync.user && (
        <section className="glass backup-card">
          <span className="stat-icon"><Icon name="backup" size={24} fill /></span>
          <strong>Back up & sync</strong>
          <p>Keep your habits safe and use them on your phone, tablet and computer.</p>
          {sync.message && <p className="form-message is-warning" role="status" style={{ gridColumn: '1 / -1' }}>{sync.message}</p>}
          <button type="button" className="btn btn-primary btn-block" onClick={() => setSigningIn('signup')}>
            Create free account
          </button>
          <button type="button" className="link-btn" style={{ gridColumn: '1 / -1' }} onClick={() => setSigningIn('signin')}>
            Already have one? <strong>Sign in</strong>
          </button>
        </section>
      )}

      {sync.user && <AccountGroup sync={sync} />}

      <ListGroup title="Your day">
        <TimeRow icon="morning" label="Wake up" hint="When your morning starts" value={prefs.wake} onChange={wake => setPrefs({ wake })} />
        <TimeRow icon="evening" label="Bedtime" hint="When you wind down" value={prefs.sleep} onChange={sleep => setPrefs({ sleep })} />
      </ListGroup>

      <ListGroup title="Appearance">
        <div className="row-block"><ThemePicker /></div>
      </ListGroup>

      <ListGroup title="App">
        <InstallRow />
        <div className="row">
          <span className="row-icon"><Icon name="shield" size={20} /></span>
          <span className="row-label">Privacy<small>Saved on your device first. No ads, no tracking.</small></span>
        </div>
      </ListGroup>

      {sync.user && <SignOutGroup notify={notify} />}

      <p className="about-foot">Habit Tracker {APP_VERSION}<br />Made for small steps, every day.</p>

      {editingName && <NameSheet current={prefs.name} onClose={() => setEditingName(false)} />}
      {signingIn && <AuthSheet startWith={signingIn} onClose={() => setSigningIn(null)} />}
    </div>
  );
}

function ListGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="list-group" aria-label={title}>
      <h2 className="list-group-title">{title}</h2>
      <div className="list-group-body glass">{children}</div>
    </section>
  );
}

function AccountGroup({ sync }: { sync: SyncState }) {
  const syncing = sync.status === 'syncing';
  return (
    <ListGroup title="Account">
      <div className="row">
        <span className="row-icon is-lime"><Icon name={sync.status === 'offline' || sync.status === 'error' ? 'offline' : 'synced'} size={20} fill /></span>
        <span className="row-label">{sync.user!.email}<small>{syncSummary(sync)}</small></span>
      </div>
      <button type="button" className="row" onClick={() => void syncNow()} disabled={syncing}>
        <span className="row-icon"><Icon name="sync" size={20} className={syncing ? 'spin' : undefined} /></span>
        <span className="row-label">Sync now</span>
        <Icon name="next" size={18} className="row-chevron" />
      </button>
    </ListGroup>
  );
}

function SignOutGroup({ notify }: { notify: (text: string) => void }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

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
    <section className="list-group-body glass">
      <button type="button" className="row is-danger" onClick={() => { setError(''); setConfirming(true); }}>
        <span className="row-icon"><Icon name="signout" size={20} /></span>
        <span className="row-label">Sign out</span>
      </button>
      {confirming && (
        <ConfirmSheet
          title="Sign out?"
          body="Your habits stay safe in your account. They’ll be removed from this device until you sign in again."
          confirmLabel="Sign out"
          danger
          busy={busy}
          error={error}
          onConfirm={confirmSignOut}
          onClose={() => setConfirming(false)}
        />
      )}
    </section>
  );
}

interface TimeRowProps {
  icon: UiIconName;
  label: string;
  hint: string;
  value: string;
  onChange: (value: string) => void;
}

/** A setting row showing a time; tapping it opens a sheet with the time wheel. */
function TimeRow({ icon, label, hint, value, onChange }: TimeRowProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const open = () => {
    setDraft(value);
    setEditing(true);
  };
  return (
    <>
      <button type="button" className="row" onClick={open}>
        <span className="row-icon is-lime"><Icon name={icon} size={20} fill /></span>
        <span className="row-label">{label}<small>{hint}</small></span>
        <span className="row-value"><Rolling text={formatTime(value)} /></span>
        <Icon name="next" size={18} className="row-chevron" />
      </button>
      {editing && (
        <Sheet title={label} onClose={() => setEditing(false)}>
          <div className="stack" style={{ gap: 24 }}>
            <TimeWheel value={draft} onChange={setDraft} label={label} />
            <button
              type="button"
              className="btn btn-primary btn-lg btn-block"
              onClick={() => { onChange(draft); setEditing(false); }}
            >
              Save {formatTime(draft)}
            </button>
          </div>
        </Sheet>
      )}
    </>
  );
}

const THEMES: { id: Theme; label: string; icon: UiIconName }[] = [
  { id: 'dark', label: 'Dark', icon: 'moon' },
  { id: 'light', label: 'Light', icon: 'sun' },
  { id: 'system', label: 'Auto', icon: 'auto' },
];

function ThemePicker() {
  const [theme, setThemeState] = useState<Theme>(getTheme);
  return (
    <div className="segmented" role="radiogroup" aria-label="Theme">
      {THEMES.map(({ id, label, icon }) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={theme === id}
          onClick={() => { setTheme(id); setThemeState(id); }}
        >
          <Icon name={icon} size={17} fill={theme === id} /> {label}
        </button>
      ))}
    </div>
  );
}

function InstallRow() {
  const { canPrompt, installed, isIOS } = useInstall();
  const [showHow, setShowHow] = useState(false);

  if (installed) {
    return (
      <div className="row">
        <span className="row-icon is-lime"><Icon name="phone" size={20} fill /></span>
        <span className="row-label">Installed<small>Open it from your home screen or app list</small></span>
      </div>
    );
  }

  return (
    <>
      <button type="button" className="row" onClick={() => (canPrompt ? void promptInstall() : setShowHow(true))}>
        <span className="row-icon"><Icon name="install" size={20} /></span>
        <span className="row-label">Install the app<small>Opens like a normal app and works offline</small></span>
        <Icon name="next" size={18} className="row-chevron" />
      </button>
      {showHow && (
        <Sheet title="Install the app" onClose={() => setShowHow(false)}>
          <p className="sheet-text">
            {isIOS
              ? <>In Safari, tap the <strong>Share</strong> button, then <strong>Add to Home Screen</strong>.</>
              : <>Open your browser’s menu and choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.</>}
          </p>
          <button type="button" className="btn btn-primary btn-block" style={{ marginTop: 20 }} onClick={() => setShowHow(false)}>Got it</button>
        </Sheet>
      )}
    </>
  );
}

function NameSheet({ current, onClose }: { current: string; onClose: () => void }) {
  const [value, setValue] = useState(current);
  const save = (event: FormEvent) => {
    event.preventDefault();
    setPrefs({ name: value.trim() });
    onClose();
  };
  return (
    <Sheet title="Your name" onClose={onClose}>
      <form className="stack" style={{ gap: 18 }} onSubmit={save}>
        <p className="sheet-text">Used for your greeting. It stays on this device.</p>
        <input
          className="name-input"
          value={value}
          onChange={e => setValue(e.target.value)}
          placeholder="Your name"
          maxLength={30}
          autoFocus
          autoComplete="given-name"
          aria-label="Your name"
        />
        <button type="submit" className="btn btn-primary btn-block">Save</button>
      </form>
    </Sheet>
  );
}
