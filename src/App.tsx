import { useCallback, useEffect, useMemo, useState } from 'react';
import { TabBar, type Tab } from './components/TabBar';
import { Toast, type ToastMessage } from './components/Toast';
import type { DayKey } from './lib/dates';
import { useData, usePrefs, useSyncState, useToday } from './lib/hooks';
import { setPrefs } from './lib/prefs';
import type { Preset } from './lib/presets';
import { activeHabits } from './lib/stats';
import { setDeleted } from './lib/store';
import { HABIT_COLORS, type Habit, type HabitColor } from './lib/types';
import { HabitsScreen } from './screens/HabitsScreen';
import { Onboarding } from './screens/Onboarding';
import { ProgressScreen } from './screens/ProgressScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { TodayScreen } from './screens/TodayScreen';
import { HabitDetail } from './sheets/HabitDetail';
import { HabitEditor } from './sheets/HabitEditor';
import { PasswordRecovery } from './sheets/PasswordRecovery';
import { SlipSheet } from './sheets/SlipSheet';

export default function App() {
  const data = useData();
  const sync = useSyncState();
  const prefs = usePrefs();
  const today = useToday();

  const [tab, setTab] = useState<Tab>('today');
  const [detail, setDetail] = useState<{ id: string; day: DayKey } | null>(null);
  const [editor, setEditor] = useState<{ habitId?: string; preset?: Preset } | null>(null);
  const [slip, setSlip] = useState<{ id: string; day: DayKey } | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const hasHabits = activeHabits(data).length > 0;

  // People who already have habits (from an older version, or synced from another device) skip the setup.
  useEffect(() => {
    if (!prefs.onboarded && (hasHabits || sync.user)) setPrefs({ onboarded: true });
  }, [prefs.onboarded, hasHabits, sync.user]);

  // Look habits up by id so open sheets always show the latest version.
  const find = (id?: string) => (id ? data.habits.find(h => h.id === id && !h.deleted) : undefined);
  const detailHabit = find(detail?.id);
  const editingHabit = find(editor?.habitId);
  const slipHabit = find(slip?.id);

  // New habits get whichever color is used least.
  const defaultColor = useMemo<HabitColor>(() => {
    const counts = new Map<HabitColor, number>(HABIT_COLORS.map(c => [c, 0]));
    for (const h of activeHabits(data)) counts.set(h.color, (counts.get(h.color) ?? 0) + 1);
    return HABIT_COLORS.reduce((best, c) => (counts.get(c)! < counts.get(best)! ? c : best), HABIT_COLORS[0]);
  }, [data]);

  const notify = useCallback((text: string, action?: ToastMessage['action']) => {
    setToast({ id: Date.now(), text, action });
  }, []);
  const clearToast = useCallback(() => setToast(null), []);

  if (!prefs.onboarded && !hasHabits && !sync.user) {
    return (
      <>
        <Onboarding prefs={prefs} canSignIn={sync.status !== 'off'} />
        <Toast toast={toast} onDone={clearToast} />
      </>
    );
  }

  const deleteHabit = (habit: Habit) => {
    setDeleted(habit.id, true);
    setEditor(null);
    setDetail(null);
    notify(`Deleted “${habit.name}”`, { label: 'Undo', run: () => setDeleted(habit.id, false) });
  };

  const openHabit = (habit: Habit, day: DayKey = today) => setDetail({ id: habit.id, day });
  const addHabit = (preset?: Preset) => setEditor({ preset });

  return (
    <div className="app">
      <main>
        {tab === 'today' && (
          <TodayScreen
            data={data}
            today={today}
            sync={sync}
            prefs={prefs}
            onOpenHabit={openHabit}
            onSlip={(habit, day) => setSlip({ id: habit.id, day })}
            onAddHabit={() => addHabit()}
            onBrowseIdeas={() => setTab('habits')}
            onOpenProfile={() => setTab('profile')}
          />
        )}
        {tab === 'habits' && (
          <HabitsScreen data={data} today={today} prefs={prefs} onOpenHabit={h => openHabit(h)} onAddHabit={addHabit} />
        )}
        {tab === 'progress' && <ProgressScreen data={data} today={today} onOpenHabit={h => openHabit(h)} />}
        {tab === 'profile' && <ProfileScreen data={data} today={today} sync={sync} prefs={prefs} notify={notify} />}
      </main>

      <TabBar tab={tab} onChange={setTab} onAdd={() => addHabit()} />

      {detailHabit && detail && (
        <HabitDetail
          key={`detail-${detailHabit.id}`}
          habit={detailHabit}
          data={data}
          today={today}
          day={detail.day}
          onEdit={() => setEditor({ habitId: detailHabit.id })}
          onSlip={day => setSlip({ id: detailHabit.id, day })}
          onClose={() => setDetail(null)}
        />
      )}

      {editor && (
        <HabitEditor
          key={`editor-${editor.habitId ?? editor.preset?.key ?? 'new'}`}
          habit={editingHabit}
          preset={editor.preset}
          defaultColor={defaultColor}
          onClose={() => setEditor(null)}
          onDelete={deleteHabit}
          onSaved={(name, isNew) => {
            if (isNew) {
              notify(`Added “${name}”`);
              setTab(current => (current === 'habits' ? 'today' : current));
            }
          }}
        />
      )}

      {slipHabit && slip && (
        <SlipSheet habit={slipHabit} day={slip.day} today={today} onClose={() => setSlip(null)} notify={notify} />
      )}

      {sync.recovering && <PasswordRecovery onDone={text => notify(text)} />}

      <Toast toast={toast} onDone={clearToast} />
    </div>
  );
}
