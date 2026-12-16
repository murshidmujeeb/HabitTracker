import { useCallback, useMemo, useState } from 'react';
import { TabBar, type Tab } from './components/TabBar';
import { Toast, type ToastMessage } from './components/Toast';
import { useData, useSyncState, useToday } from './lib/hooks';
import { activeHabits } from './lib/stats';
import { setDeleted } from './lib/store';
import { HABIT_COLORS, type Habit, type HabitColor } from './lib/types';
import { ProgressScreen } from './screens/ProgressScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { TodayScreen } from './screens/TodayScreen';
import { HabitDetail } from './sheets/HabitDetail';
import { HabitEditor } from './sheets/HabitEditor';
import { PasswordRecovery } from './sheets/PasswordRecovery';

export default function App() {
  const data = useData();
  const sync = useSyncState();
  const today = useToday();

  const [tab, setTab] = useState<Tab>('today');
  const [detailId, setDetailId] = useState<string | null>(null);
  const [editor, setEditor] = useState<{ habit?: Habit } | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Look habits up by id so open sheets always show the latest version.
  const detailHabit = detailId ? data.habits.find(h => h.id === detailId && !h.deleted) : undefined;
  const editingHabit = editor?.habit ? data.habits.find(h => h.id === editor.habit!.id) : undefined;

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

  const deleteHabit = (habit: Habit) => {
    setDeleted(habit.id, true);
    setEditor(null);
    setDetailId(null);
    notify(`Deleted “${habit.name}”`, { label: 'Undo', run: () => setDeleted(habit.id, false) });
  };

  const openHabit = (habit: Habit) => setDetailId(habit.id);

  return (
    <div className="app">
      <main>
        {tab === 'today' && (
          <TodayScreen
            data={data}
            today={today}
            sync={sync}
            onOpenHabit={openHabit}
            onAddHabit={() => setEditor({})}
            onOpenSettings={() => setTab('settings')}
          />
        )}
        {tab === 'progress' && <ProgressScreen data={data} today={today} onOpenHabit={openHabit} />}
        {tab === 'settings' && <SettingsScreen sync={sync} notify={notify} />}
      </main>

      <TabBar tab={tab} onChange={setTab} />

      {detailHabit && (
        <HabitDetail
          key={detailHabit.id}
          habit={detailHabit}
          data={data}
          today={today}
          onEdit={() => setEditor({ habit: detailHabit })}
          onClose={() => setDetailId(null)}
        />
      )}

      {editor && (
        <HabitEditor
          habit={editingHabit}
          defaultColor={defaultColor}
          onClose={() => setEditor(null)}
          onDelete={deleteHabit}
        />
      )}

      {sync.recovering && <PasswordRecovery onDone={text => notify(text)} />}

      <Toast toast={toast} onDone={clearToast} />
    </div>
  );
}
