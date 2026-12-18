import type { UiIconName } from '../lib/icon-data';
import { Icon } from './Icon';

export type Tab = 'today' | 'habits' | 'progress' | 'profile';

const TABS: { id: Tab; label: string; icon: UiIconName }[] = [
  { id: 'today', label: 'Today', icon: 'home' },
  { id: 'habits', label: 'Habits', icon: 'explore' },
  { id: 'progress', label: 'Progress', icon: 'progress' },
];

/** The floating dock: a glass pill of tabs (the active one grows and shows its name) and an add button.
 *  Profile isn't a tab: it opens from the avatar at the top right of every screen. */
export function TabBar({ tab, onChange, onAdd }: { tab: Tab; onChange: (tab: Tab) => void; onAdd: () => void }) {
  return (
    <div className="dock">
      <nav className="tabbar" aria-label="Main">
        {TABS.map(({ id, label, icon }) => (
          <button
            key={id}
            type="button"
            className={`tab ${tab === id ? 'is-active' : ''}`}
            aria-current={tab === id ? 'page' : undefined}
            aria-label={label}
            onClick={() => onChange(id)}
          >
            <Icon name={icon} size={23} fill={tab === id} />
            <span className="tab-label" aria-hidden="true">{label}</span>
          </button>
        ))}
      </nav>
      <button type="button" className="dock-add" onClick={onAdd} aria-label="New habit">
        <Icon name="plus" size={28} />
      </button>
    </div>
  );
}
