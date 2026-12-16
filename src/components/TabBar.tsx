import { CalendarCheck, ChartColumn, Settings } from 'lucide-react';

export type Tab = 'today' | 'progress' | 'settings';

const TABS = [
  { id: 'today', label: 'Today', Icon: CalendarCheck },
  { id: 'progress', label: 'Progress', Icon: ChartColumn },
  { id: 'settings', label: 'Settings', Icon: Settings },
] as const;

export function TabBar({ tab, onChange }: { tab: Tab; onChange: (tab: Tab) => void }) {
  return (
    <nav className="tabbar" aria-label="Main">
      {TABS.map(({ id, label, Icon }) => (
        <button
          key={id}
          type="button"
          className={`tab ${tab === id ? 'is-active' : ''}`}
          aria-current={tab === id ? 'page' : undefined}
          onClick={() => onChange(id)}
        >
          <Icon size={22} strokeWidth={tab === id ? 2.4 : 2} />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}
