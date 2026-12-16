import { CircleAlert, Cloud, CloudOff, RefreshCw } from 'lucide-react';
import type { SyncState } from '../lib/sync';

const timeText = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

/** One line describing sync, for Settings. */
export const syncSummary = (sync: SyncState): string => {
  switch (sync.status) {
    case 'syncing': return 'Syncing…';
    case 'synced': return sync.lastSyncedAt ? `Synced at ${timeText(sync.lastSyncedAt)}` : 'Synced';
    case 'offline': return 'Offline · changes are saved on this device';
    case 'error': return sync.message || 'Sync problem';
    case 'idle': return 'Signed in';
    case 'signed-out': return 'Not signed in · saved on this device only';
    default: return 'Sync is not set up';
  }
};

/** Small cloud button for the Today header; opens Settings. */
export function SyncBadge({ sync, onClick }: { sync: SyncState; onClick: () => void }) {
  if (sync.status === 'off') return null;
  const Icon =
    sync.status === 'syncing' ? RefreshCw
    : sync.status === 'error' ? CircleAlert
    : sync.status === 'offline' || sync.status === 'signed-out' ? CloudOff
    : Cloud;

  return (
    <button
      type="button"
      className={`icon-btn sync-badge is-${sync.status}`}
      onClick={onClick}
      aria-label={`Sync: ${syncSummary(sync)}`}
      title={syncSummary(sync)}
    >
      <Icon size={20} className={sync.status === 'syncing' ? 'spin' : undefined} />
    </button>
  );
}
