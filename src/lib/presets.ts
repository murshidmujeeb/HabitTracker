// Starter habits, grouped by the goals people most often set (exercise, eating,
// money, mental wellbeing, sleep) and the habits they most want to cut (screen
// time, smoking, junk food). Each one comes with a small, realistic default.
import type { HabitInput } from './store';

export interface FocusArea {
  id: string;
  label: string;
  /** Habit icon key (see habitIcons.ts). */
  icon: string;
  blurb: string;
}

export const FOCUS_AREAS: FocusArea[] = [
  { id: 'move', label: 'Move more', icon: 'sneaker', blurb: 'Walk, train, stretch' },
  { id: 'eat', label: 'Eat better', icon: 'bowl', blurb: 'Water, greens, home cooking' },
  { id: 'sleep', label: 'Sleep better', icon: 'bed', blurb: 'A calm, steady bedtime' },
  { id: 'mind', label: 'Calm mind', icon: 'lotus', blurb: 'Breathe, write, reflect' },
  { id: 'learn', label: 'Learn & grow', icon: 'books', blurb: 'Read and pick up skills' },
  { id: 'money', label: 'Save money', icon: 'piggy', blurb: 'Spend on purpose' },
  { id: 'screen', label: 'Less screen time', icon: 'phone-off', blurb: 'Take back your attention' },
  { id: 'quit', label: 'Quit a habit', icon: 'prohibit', blurb: 'Count the days you stay free' },
];

export interface Preset extends HabitInput {
  key: string;
  area: string;
  /** One line on why or how, shown in the preset list. */
  tip: string;
}

const daily = { type: 'daily' } as const;

export const PRESETS: Preset[] = [
  // Move
  { key: 'walk', area: 'move', name: 'Walk', emoji: 'sneaker', color: 'green', kind: 'amount', target: 20, unit: 'min', schedule: daily, time: 'anytime', cue: 'After lunch', tip: '20 minutes a day adds up to over 2 hours a week.' },
  { key: 'workout', area: 'move', name: 'Work out', emoji: 'barbell', color: 'orange', kind: 'build', target: 1, unit: '', schedule: { type: 'weekly', times: 3 }, time: 'evening', cue: 'After I get home from work', tip: 'Three times a week, any days you like.' },
  { key: 'stretch', area: 'move', name: 'Stretch', emoji: 'stretch', color: 'teal', kind: 'build', target: 1, unit: '', schedule: daily, time: 'morning', cue: 'After I get out of bed', tip: 'Two minutes is enough to start.' },
  { key: 'steps', area: 'move', name: 'Steps', emoji: 'target', color: 'blue', kind: 'amount', target: 8000, unit: 'steps', schedule: daily, time: 'anytime', cue: '', tip: 'A realistic daily step goal for most people.' },
  // Eat
  { key: 'water', area: 'eat', name: 'Drink water', emoji: 'drop', color: 'blue', kind: 'amount', target: 8, unit: 'glasses', schedule: daily, time: 'anytime', cue: 'With every meal', tip: 'Tap once for each glass.' },
  { key: 'veg', area: 'eat', name: 'Eat fruit or veg', emoji: 'carrot', color: 'green', kind: 'amount', target: 5, unit: 'portions', schedule: daily, time: 'anytime', cue: '', tip: 'Five portions a day.' },
  { key: 'cook', area: 'eat', name: 'Cook at home', emoji: 'cook', color: 'amber', kind: 'build', target: 1, unit: '', schedule: { type: 'weekly', times: 4 }, time: 'evening', cue: 'After I get home', tip: 'Cheaper and healthier than takeaway.' },
  { key: 'junk', area: 'eat', name: 'No junk food', emoji: 'burger', color: 'rose', kind: 'quit', target: 1, unit: '', schedule: daily, time: 'anytime', cue: 'Feel lighter and save money', tip: 'If you give in, note what made it hard. It helps you spot patterns.' },
  // Sleep
  { key: 'bedtime', area: 'sleep', name: 'In bed on time', emoji: 'bed', color: 'violet', kind: 'build', target: 1, unit: '', schedule: daily, time: 'evening', cue: 'After I brush my teeth', tip: 'A steady bedtime is the base of good sleep.' },
  { key: 'no-phone-bed', area: 'sleep', name: 'Phone away before bed', emoji: 'moon', color: 'violet', kind: 'build', target: 1, unit: '', schedule: daily, time: 'evening', cue: 'After I set my alarm', tip: 'Charge it outside the bedroom.' },
  // Mind
  { key: 'meditate', area: 'mind', name: 'Meditate', emoji: 'lotus', color: 'teal', kind: 'amount', target: 5, unit: 'min', schedule: daily, time: 'morning', cue: 'After my morning coffee', tip: 'Five quiet minutes.' },
  { key: 'journal', area: 'mind', name: 'Journal', emoji: 'journal', color: 'amber', kind: 'build', target: 1, unit: '', schedule: daily, time: 'evening', cue: 'After dinner', tip: 'One line about your day counts.' },
  { key: 'gratitude', area: 'mind', name: 'Write 3 good things', emoji: 'heart', color: 'pink', kind: 'build', target: 1, unit: '', schedule: daily, time: 'evening', cue: 'After I get into bed', tip: 'Small wins from today.' },
  // Learn
  { key: 'read', area: 'learn', name: 'Read', emoji: 'books', color: 'orange', kind: 'amount', target: 10, unit: 'pages', schedule: daily, time: 'evening', cue: 'After I get into bed', tip: 'Ten pages a day is about a book a month.' },
  { key: 'language', area: 'learn', name: 'Practise a language', emoji: 'translate', color: 'blue', kind: 'amount', target: 15, unit: 'min', schedule: daily, time: 'anytime', cue: 'On my commute', tip: 'Short and daily beats long and rare.' },
  // Money
  { key: 'save', area: 'money', name: 'Put money aside', emoji: 'piggy', color: 'green', kind: 'build', target: 1, unit: '', schedule: { type: 'weekly', times: 1 }, time: 'anytime', cue: 'When I get paid', tip: 'Once a week, before you spend.' },
  { key: 'spending', area: 'money', name: 'Check my spending', emoji: 'receipt', color: 'teal', kind: 'build', target: 1, unit: '', schedule: daily, time: 'evening', cue: 'After dinner', tip: 'Two minutes looking at today’s spending.' },
  { key: 'impulse', area: 'money', name: 'No impulse buys', emoji: 'bag', color: 'rose', kind: 'quit', target: 1, unit: '', schedule: daily, time: 'anytime', cue: 'Save for what really matters', tip: 'Wait a day before buying anything unplanned.' },
  // Screen
  { key: 'social', area: 'screen', name: 'No social media before noon', emoji: 'phone-off', color: 'violet', kind: 'quit', target: 1, unit: '', schedule: daily, time: 'morning', cue: 'Start the day with a clear head', tip: 'Mornings for you, not the feed.' },
  { key: 'phone-free', area: 'screen', name: 'Phone-free hour', emoji: 'timer', color: 'blue', kind: 'build', target: 1, unit: '', schedule: daily, time: 'evening', cue: 'When I sit down for dinner', tip: 'One hour, phone in another room.' },
  // Quit
  { key: 'smoking', area: 'quit', name: 'No smoking', emoji: 'no-smoke', color: 'rose', kind: 'quit', target: 1, unit: '', schedule: daily, time: 'anytime', cue: 'Breathe easier and live longer', tip: 'Count the days you stay free. One tough day doesn’t undo them.' },
  { key: 'alcohol', area: 'quit', name: 'No alcohol', emoji: 'beer', color: 'amber', kind: 'quit', target: 1, unit: '', schedule: daily, time: 'anytime', cue: 'Better sleep and clearer mornings', tip: 'Count your days without a drink, and notice what makes it hard.' },
  { key: 'sugar', area: 'quit', name: 'No added sugar', emoji: 'cookie', color: 'pink', kind: 'quit', target: 1, unit: '', schedule: daily, time: 'anytime', cue: 'Steady energy all day', tip: 'Watch for hidden sugar in drinks.' },
];

export const presetsFor = (areas: string[]) =>
  areas.length ? PRESETS.filter(p => areas.includes(p.area)) : PRESETS;

/** The habit fields of a preset, ready for addHabit. */
export const presetInput = (p: Preset): HabitInput => ({
  name: p.name, emoji: p.emoji, color: p.color, kind: p.kind, target: p.target,
  unit: p.unit, schedule: p.schedule, time: p.time, cue: p.cue,
});
