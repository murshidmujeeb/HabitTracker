import type { SyncState } from '../lib/sync';
import { Icon } from './Icon';
import { usePrefs, useSyncState } from '../lib/hooks';

const timeText = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

/** One line describing sync, for the profile. */
export const syncSummary = (sync: SyncState): string => {
  switch (sync.status) {
    case 'syncing': return 'Syncing…';
    case 'synced': return sync.lastSyncedAt ? `Backed up at ${timeText(sync.lastSyncedAt)}` : 'Backed up';
    case 'offline': return 'Offline · changes are saved on this device';
    case 'error': return sync.message || 'Sync problem';
    case 'idle': return 'Signed in';
    case 'signed-out': return 'Not backed up · saved on this device only';
    default: return 'Saved on this device';
  }
};

/** First letter of the name (or email), or a person icon. */
export function Avatar({ name, email, className = '' }: { name: string; email?: string; className?: string }) {
  const letter = (name.trim() || email || '').slice(0, 1).toUpperCase();
  return (
    <span className={`avatar ${className}`} aria-hidden="true">
      {letter || <Icon name="profile" size={22} fill />}
    </span>
  );
}

/** The avatar in the Today header: opens the profile; the dot shows backup status. */
/** The avatar at the top right of every screen; opens the profile. */
export function ProfileButton({ onClick }: { onClick: () => void }) {
  const prefs = usePrefs();
  const sync = useSyncState();
  return <AvatarButton name={prefs.name} sync={sync} onClick={onClick} />;
}

export function AvatarButton({ name, sync, onClick }: { name: string; sync: SyncState; onClick: () => void }) {
  return (
    <button type="button" className="avatar-btn" onClick={onClick} aria-label={`Profile. ${syncSummary(sync)}`}>
      <Avatar name={name} email={sync.user?.email} />
      {sync.status !== 'off' && <span className={`avatar-dot is-${sync.status}`} aria-hidden="true" />}
    </button>
  );
}
