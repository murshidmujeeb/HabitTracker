// Rewards: a small collection of 3D keepsakes earned by showing up. They're worked out from the
// habit history every time (so they sync with it), and which ones the person has already seen
// is kept on the device (prefs.rewardsSeen) so each one is celebrated once.
import { addDays, type DayKey, startOfWeek } from './dates';
import { activeHabits, bestStreak, bouncedBack, dayProgress, timesDone } from './stats';
import type { Data } from './types';

export type RewardId =
  | 'first-step' | 'spark' | 'sprout' | 'young-tree' | 'big-tree'
  | 'perfect-week' | 'comeback' | 'century' | 'free';

export interface Reward {
  id: RewardId;
  title: string;
  /** What earning it means, shown once it's earned. */
  text: string;
  /** How to earn it, shown while it's still locked. */
  hint: string;
}

export const REWARDS: Reward[] = [
  { id: 'first-step', title: 'First step', text: 'You checked off your first habit. Every streak starts here.', hint: 'Check off any habit' },
  { id: 'spark', title: 'Warming up', text: 'Three in a row. Something is starting to catch.', hint: '3 in a row on one habit' },
  { id: 'sprout', title: 'One week strong', text: 'A whole week in a row. That’s real momentum.', hint: '7 in a row on one habit' },
  { id: 'comeback', title: 'Bounce back', text: 'You missed one and came right back. That’s the skill that matters most.', hint: 'Return the day after a miss' },
  { id: 'perfect-week', title: 'Perfect week', text: 'Every planned habit, every day, Monday to Sunday.', hint: 'Finish every habit for a full week' },
  { id: 'free', title: 'A week free', text: 'Seven days strong on something you’re quitting.', hint: '7 days strong on a quit habit' },
  { id: 'young-tree', title: 'Three weeks', text: 'Twenty-one in a row. It’s getting easier now.', hint: '21 in a row on one habit' },
  { id: 'century', title: '100 check-ins', text: 'One hundred times you showed up for yourself.', hint: 'Check off 100 times in total' },
  { id: 'big-tree', title: 'Habit formed', text: 'Sixty-six in a row. This one is part of you now.', hint: '66 in a row on one habit' },
];

export const rewardById = (id: RewardId) => REWARDS.find(r => r.id === id)!;

/** A full week (Monday to Sunday, before this week) where every planned habit was done. */
const hadPerfectWeek = (data: Data, today: DayKey) => {
  const habits = activeHabits(data);
  if (!habits.length) return false;
  const first = startOfWeek(habits.reduce((min, h) => (h.created < min ? h.created : min), habits[0].created));
  for (let week = first; addDays(week, 6) < today; week = addDays(week, 7)) {
    let plannedDays = 0;
    let perfect = true;
    for (let i = 0; i < 7 && perfect; i++) {
      const { done, total } = dayProgress(data, addDays(week, i), today);
      if (total === 0) continue;
      plannedDays++;
      if (done < total) perfect = false;
    }
    if (perfect && plannedDays >= 5) return true;
  }
  return false;
};

/** The rewards earned so far, in collection order. */
export const earnedRewards = (data: Data, today: DayKey): RewardId[] => {
  const habits = activeHabits(data);
  const building = habits.filter(h => h.kind !== 'quit');
  const quitting = habits.filter(h => h.kind === 'quit');
  const checkIns = building.reduce((sum, h) => sum + timesDone(data, h), 0);
  const bestRun = building.reduce((max, h) => Math.max(max, bestStreak(data, h, today)), 0);
  const bestFree = quitting.reduce((max, h) => Math.max(max, bestStreak(data, h, today)), 0);

  const earned: Record<RewardId, boolean> = {
    'first-step': checkIns >= 1,
    spark: bestRun >= 3,
    sprout: bestRun >= 7,
    comeback: building.some(h => bouncedBack(data, h, today)),
    'perfect-week': hadPerfectWeek(data, today),
    free: bestFree >= 7,
    'young-tree': bestRun >= 21,
    century: checkIns >= 100,
    'big-tree': bestRun >= 66,
  };
  return REWARDS.map(r => r.id).filter(id => earned[id]);
};
