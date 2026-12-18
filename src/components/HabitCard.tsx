import type { DayKey } from '../lib/dates';
import {
  amountStep, currentStreak, describeSchedule, doneInWeek, entryOf, formatAmount, missedLastTime, streakUnit, succeeded,
} from '../lib/stats';
import { addAmount, toggleDone } from '../lib/store';
import type { Data, Habit } from '../lib/types';
import { HabitIcon, Icon } from './Icon';
import { ProgressRing } from './ProgressRing';
import { buzz } from './labels';

interface CardProps {
  habit: Habit;
  data: Data;
  day: DayKey;
  onOpen: () => void;
}

/** A "build" or "amount" habit on the Today screen. */
export function HabitCard({ habit, data, day, onOpen }: CardProps) {
  const entry = entryOf(data, habit.id, day);
  const done = succeeded(habit, entry);
  const skipped = Boolean(entry?.skipped);
  const value = entry?.value ?? 0;
  const weekly = habit.schedule.type === 'weekly' ? habit.schedule.times : 0;
  const weekCount = weekly ? doneInWeek(data, habit, day) : 0;
  const weekGoalMet = weekly > 0 && !done && weekCount >= weekly;
  const streak = currentStreak(data, habit, day);
  const nudge = !skipped && !done && missedLastTime(data, habit, day);
  const isAmount = habit.kind === 'amount';

  const status: string[] = [];
  if (isAmount) status.push(`${formatAmount(value)} / ${formatAmount(habit.target)} ${habit.unit}`.trim());
  if (weekly) status.push(weekGoalMet ? 'Week goal reached' : `${weekCount} of ${weekly} this week`);

  const act = () => {
    buzz();
    if (isAmount) addAmount(habit.id, day, amountStep(habit));
    else toggleDone(habit.id, day);
  };

  const label = isAmount
    ? `Add ${formatAmount(amountStep(habit))} ${habit.unit} to ${habit.name}`.replace(/\s+/g, ' ')
    : `${habit.name}: ${done ? 'done, tap to undo' : 'mark as done'}`;

  const showCue = habit.cue && !status.length && !nudge && !skipped && streak < 2;

  return (
    <article
      className={`habit-card c-${habit.color} ${done ? 'is-done' : ''} ${skipped ? 'is-skipped' : ''} ${weekGoalMet ? 'is-dim' : ''}`}
    >
      <button type="button" className="habit-open" onClick={onOpen} aria-label={`${habit.name}, open details`}>
        <HabitIcon icon={habit.emoji} name={habit.name} color={habit.color} />
        <span className="habit-body">
          <span className="habit-name">{habit.name}</span>
          <span className="habit-sub">
            {skipped && <span className="tag">Day off</span>}
            {status.map(text => <span key={text}>{text}</span>)}
            {nudge && <span className="tag tag-warn"><Icon name="undo" size={13} />Get back on track today</span>}
            {!nudge && !skipped && streak >= 2 && (
              <span className="tag tag-ok"><Icon name="fire" size={13} fill />{streak} {streakUnit(habit, streak)}</span>
            )}
            {showCue && <span className="cue"><Icon name="link" size={14} />{habit.cue}</span>}
            {!showCue && !status.length && !nudge && !skipped && streak < 2 && <span>{done ? 'Done' : describeSchedule(habit)}</span>}
          </span>
        </span>
      </button>

      {isAmount ? (
        <button type="button" className={`amount-btn ${done ? 'is-done' : ''}`} onClick={act} aria-label={label}>
          <ProgressRing value={value / habit.target} size={56} stroke={4} />
          <span className="amount-btn-plus">
            <Icon name={done ? 'check' : 'plus'} size={20} />
          </span>
        </button>
      ) : (
        <button
          type="button"
          className={`check-btn ${done ? 'is-done' : ''}`}
          onClick={act}
          aria-label={label}
          aria-pressed={done}
        >
          <Icon name="check" size={24} />
        </button>
      )}
    </article>
  );
}

interface QuitCardProps extends CardProps {
  onSlip: () => void;
}

/** A "quit" habit: counts clean days; a slip is logged, never assumed. */
export function QuitCard({ habit, data, day, onOpen, onSlip }: QuitCardProps) {
  const slips = entryOf(data, habit.id, day)?.value ?? 0;
  const clean = currentStreak(data, habit, day);

  return (
    <article className={`habit-card quit-card c-${habit.color} ${slips ? 'has-slip' : ''}`}>
      <button type="button" className="habit-open" onClick={onOpen} aria-label={`${habit.name}, open details`}>
        <HabitIcon icon={habit.emoji} name={habit.name} color={habit.color} />
        <span className="habit-body">
          <span className="habit-name">{habit.name}</span>
          <span className="habit-sub">
            {slips > 0
              ? <span className="tag tag-danger">{slips === 1 ? 'Gave in today' : `Gave in ${slips} times today`}</span>
              : habit.cue && <span className="cue"><Icon name="heart" size={14} />{habit.cue}</span>}
          </span>
        </span>
      </button>
      <div className="quit-count" aria-label={`${clean} ${clean === 1 ? 'day' : 'days'} strong`}>
        <strong>{clean}</strong>
        <span>{clean === 1 ? 'day strong' : 'days strong'}</span>
      </div>
      <button type="button" className="slip-btn" onClick={onSlip}>
        <Icon name="note" size={16} />
        {slips ? 'I gave in again' : 'I gave in today'}
      </button>
    </article>
  );
}
