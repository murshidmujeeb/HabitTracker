import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Celebration } from './components/Celebration';
import { TabBar, type Tab } from './components/TabBar';
import { Toast, type ToastMessage } from './components/Toast';
import { type DayKey, startOfWeek } from './lib/dates';
import { useData, usePrefs, useSyncState, useToday } from './lib/hooks';
import { setPrefs } from './lib/prefs';
import type { Preset } from './lib/presets';
import { lastWeekRecap } from './lib/recap';
import { type RewardId, earnedRewards } from './lib/rewards';
import { activeHabits, dayProgress } from './lib/stats';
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
import { RecapSheet } from './sheets/RecapSheet';
import { RewardSheet } from './sheets/RewardSheet';
import { SlipSheet } from './sheets/SlipSheet';

/** Tabs from left to right, so a new screen can glide in from the side it lives on. */
const TAB_ORDER: Tab[] = ['today', 'habits', 'progress', 'profile'];

const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

export default function App() {
  const data = useData();
  const sync = useSyncState();
  const prefs = usePrefs();
  const today = useToday();

  const [tab, setTab] = useState<Tab>('today');
  // The tab to return to when leaving the profile.
  const [lastTab, setLastTab] = useState<Tab>('today');
  const [detail, setDetail] = useState<{ id: string; day: DayKey } | null>(null);
  const [editor, setEditor] = useState<{ habitId?: string; preset?: Preset } | null>(null);
  const [slip, setSlip] = useState<{ id: string; day: DayKey } | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  // A reward opened from the collection in Profile.
  const [viewReward, setViewReward] = useState<RewardId | null>(null);

  // Which side the current screen came in from, worked out once per tab change.
  const slide = useRef<{ tab: Tab; from: string }>({ tab, from: 'none' });
  if (slide.current.tab !== tab) {
    const step = TAB_ORDER.indexOf(tab) - TAB_ORDER.indexOf(slide.current.tab);
    slide.current = { tab, from: step > 0 ? 'right' : 'left' };
  }
  const from = slide.current.from;
  // Each screen starts at the top.
  useEffect(() => { window.scrollTo(0, 0); }, [tab]);

  const hasHabits = activeHabits(data).length > 0;

  // People who already have habits (from an older version, or synced from another device) skip the setup.
  useEffect(() => {
    if (!prefs.onboarded && (hasHabits || sync.user)) setPrefs({ onboarded: true });
  }, [prefs.onboarded, hasHabits, sync.user]);

  // Rewards are worked out from the history; the ones not celebrated yet get their moment.
  const earned = useMemo(() => earnedRewards(data, today), [data, today]);
  const unseen = earned.filter(id => !prefs.rewardsSeen.includes(id));

  // The weekly recap, once per week, on the first visit from Monday on.
  const thisWeek = startOfWeek(today);
  const recap = useMemo(
    () => (prefs.onboarded && prefs.recapSeen !== thisWeek ? lastWeekRecap(data, today) : null),
    [data, today, thisWeek, prefs.onboarded, prefs.recapSeen],
  );
  useEffect(() => {
    // Nothing to look back on (a new person, or an empty week): don't check again this week.
    if (prefs.onboarded && prefs.recapSeen !== thisWeek && !recap) setPrefs({ recapSeen: thisWeek });
  }, [prefs.onboarded, prefs.recapSeen, thisWeek, recap]);

  // Celebrate only when nothing else is open, and a moment after the tap that earned it.
  const busy = Boolean(detail || editor || slip || sync.recovering || viewReward || recap);
  const [celebrate, setCelebrate] = useState(false);
  useEffect(() => {
    if (busy || !unseen.length || !prefs.onboarded) {
      setCelebrate(false);
      return;
    }
    const timer = setTimeout(() => setCelebrate(true), 650);
    return () => clearTimeout(timer);
  }, [busy, unseen.length, prefs.onboarded]);
  const markRewardsSeen = () => {
    setCelebrate(false);
    setPrefs({ rewardsSeen: [...new Set([...prefs.rewardsSeen, ...earned])] });
  };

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

  // The moment the last habit of the day is checked off: confetti, once a day.
  const todayProgress = dayProgress(data, today, today);
  const allDone = todayProgress.total > 0 && todayProgress.done === todayProgress.total;
  const wasAllDone = useRef(allDone);
  const [party, setParty] = useState(false);
  useEffect(() => {
    if (allDone && !wasAllDone.current && prefs.onboarded && prefs.celebrated !== today) {
      setPrefs({ celebrated: today });
      if (prefersReducedMotion()) notify('All done for today. Nice work.');
      else setParty(true);
    }
    wasAllDone.current = allDone;
  }, [allDone, today, prefs.onboarded, prefs.celebrated, notify]);
  const endParty = useCallback(() => setParty(false), []);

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
  const openProfile = () => {
    if (tab !== 'profile') setLastTab(tab);
    setTab('profile');
    window.scrollTo(0, 0);
  };
  const addHabit = (preset?: Preset) => setEditor({ preset });

  return (
    <div className="app">
      <main key={tab} className={`view from-${from}`}>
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
            onOpenProfile={openProfile}
          />
        )}
        {tab === 'habits' && (
          <HabitsScreen data={data} today={today} prefs={prefs} onOpenHabit={h => openHabit(h)} onAddHabit={addHabit} onOpenProfile={openProfile} />
        )}
        {tab === 'progress' && <ProgressScreen data={data} today={today} onOpenHabit={h => openHabit(h)} onOpenProfile={openProfile} />}
        {tab === 'profile' && (
          <ProfileScreen
            data={data}
            today={today}
            sync={sync}
            prefs={prefs}
            notify={notify}
            earned={earned}
            onOpenReward={setViewReward}
            onBack={() => setTab(lastTab)}
          />
        )}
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

      {recap && !detail && !editor && !slip && (
        <RecapSheet recap={recap} owner={prefs.name.trim()} onClose={() => setPrefs({ recapSeen: thisWeek })} notify={notify} />
      )}

      {celebrate && unseen.length > 0 && (
        <RewardSheet
          key={`new-${unseen.join()}`}
          ids={[...unseen].reverse()} // the hardest one takes the spotlight
          isNew
          earned
          owner={prefs.name.trim()}
          collected={earned.length}
          onClose={markRewardsSeen}
          notify={notify}
        />
      )}

      {viewReward && (
        <RewardSheet
          key={`view-${viewReward}`}
          ids={[viewReward]}
          isNew={false}
          earned={earned.includes(viewReward)}
          owner={prefs.name.trim()}
          collected={earned.length}
          onClose={() => setViewReward(null)}
          notify={notify}
        />
      )}

      {party && <Celebration onDone={endParty} />}

      <Toast toast={toast} onDone={clearToast} />
    </div>
  );
}
