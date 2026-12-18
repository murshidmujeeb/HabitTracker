import { useState } from 'react';
import { HabitIcon, Icon } from '../components/Icon';
import { ProgressRing } from '../components/ProgressRing';
import { Sheet } from '../components/Sheet';
import { TIME_LABEL, buzz } from '../components/labels';
import {
  type DayKey, addDays, addMonths, formatDay, monthGrid, relativeDayName, startOfMonth,
} from '../lib/dates';
import { splitLogKey } from '../lib/keys';
import {
  amountStep, bestStreak, completionRate, currentStreak, describeSchedule, entryOf, formatAmount,
  habitStrength, isPlanned, slipsSince, strengthLabel, succeeded, weekdayName,
} from '../lib/stats';
import { addAmount, clearSlips, setAmount, setSkipped, toggleDone } from '../lib/store';
import type { Data, Habit } from '../lib/types';

interface HabitDetailProps {
  habit: Habit;
  data: Data;
  today: DayKey;
  /** The day that was showing when the sheet opened. */
  day: DayKey;
  onEdit: () => void;
  onSlip: (day: DayKey) => void;
  onClose: () => void;
}

export function HabitDetail({ habit, data, today, day: initialDay, onEdit, onSlip, onClose }: HabitDetailProps) {
  const [day, setDay] = useState(initialDay);
  const [month, setMonth] = useState(startOfMonth(initialDay));

  const quit = habit.kind === 'quit';
  const strength = habitStrength(data, habit, today);
  const current = currentStreak(data, habit, today);
  const best = bestStreak(data, habit, today);
  const rate = completionRate(data, habit, today);
  const slips30 = quit ? slipsSince(data, habit, addDays(today, -29)) : 0;

  const meta = quit ? ['Quitting', 'Every day'] : [describeSchedule(habit), TIME_LABEL[habit.time]];
  if (habit.kind === 'amount') meta.push(`${formatAmount(habit.target)} ${habit.unit}`.trim());

  return (
    <Sheet title={habit.name} onClose={onClose} bare>
      <div className={`detail c-${habit.color}`}>
        <div className="sheet-grabber" aria-hidden="true" />
        <div className="detail-hero">
          <HabitIcon icon={habit.emoji} name={habit.name} color={habit.color} size="xl" />
          <div className="detail-hero-text">
            <h2>{habit.name}</h2>
            <div className="detail-meta">
              {meta.map(text => <span key={text} className="tag">{text}</span>)}
            </div>
          </div>
          <div className="detail-actions">
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
              <Icon name="close" size={20} />
            </button>
            <button type="button" className="icon-btn" onClick={onEdit} aria-label="Edit habit">
              <Icon name="edit" size={19} />
            </button>
          </div>
        </div>

        {habit.cue && (
          <p className="cue-line glass">
            {quit ? <Icon name="heart" size={20} fill /> : <Icon name="link" size={20} />}
            <span>{quit ? <>Why: {habit.cue}</> : habit.cue}</span>
          </p>
        )}

        <div className="strength-hero glass">
          <ProgressRing value={strength / 100} size={80} stroke={8} className="ring-habit" label={`Habit strength ${strength}%`}>
            {strength}%
          </ProgressRing>
          <div className="strength-hero-text">
            <strong>{strengthLabel(strength)}</strong>
            <span>
              {quit
                ? 'Every strong day helps. One tough day won’t undo it.'
                : 'Every good day helps. One missed day won’t undo it.'}
            </span>
          </div>
        </div>

        <div className="detail-stats">
          {quit ? (
            <>
              <MiniStat value={String(current)} label="Days strong" />
              <MiniStat value={String(best)} label="Best run" />
              <MiniStat value={String(slips30)} label="Tough days, 30 days" />
            </>
          ) : (
            <>
              <MiniStat value={String(current)} label={habit.schedule.type === 'weekly' ? 'Weeks in a row' : 'Days in a row'} />
              <MiniStat value={String(best)} label="Best run" />
              <MiniStat value={rate === null ? '–' : `${rate}%`} label="Last 30 days" />
            </>
          )}
        </div>

        <DayEditor habit={habit} data={data} day={day} today={today} onSlip={() => onSlip(day)} />

        <Calendar
          habit={habit}
          data={data}
          today={today}
          month={month}
          selected={day}
          onMonth={setMonth}
          onSelect={setDay}
        />

        {quit && <SlipNotes habit={habit} data={data} />}
      </div>
    </Sheet>
  );
}

function MiniStat({ value, label }: { value: string; label: string }) {
  return (
    <div className="mini-stat glass">
      <span className="mini-stat-value">{value}</span>
      <span className="mini-stat-label">{label}</span>
    </div>
  );
}

/** Change one day: check off, set an amount, log or clear slips, or skip the day. */
function DayEditor({ habit, data, day, today, onSlip }: { habit: Habit; data: Data; day: DayKey; today: DayKey; onSlip: () => void }) {
  const entry = entryOf(data, habit.id, day);
  const value = entry?.value ?? 0;
  const done = succeeded(habit, entry);
  const skipped = Boolean(entry?.skipped);
  const planned = isPlanned(habit, day);
  const step = amountStep(habit);

  return (
    <section className="day-editor glass" aria-label={`Selected day: ${formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' })}`}>
      <div className="day-editor-head">
        <strong>{relativeDayName(day, today)}, {formatDay(day, { day: 'numeric', month: 'short' })}</strong>
        {!planned && <span className="tag">Not planned</span>}
        {skipped && <span className="tag">Day off</span>}
      </div>

      {habit.kind === 'build' && (
        <button
          type="button"
          className={`btn btn-block ${done ? 'btn-secondary' : 'btn-primary'}`}
          onClick={() => { buzz(); toggleDone(habit.id, day); }}
        >
          {done ? <><Icon name="undo" size={18} /> Done · tap to undo</> : <><Icon name="check" size={18} /> Mark as done</>}
        </button>
      )}

      {habit.kind === 'amount' && (
        <div className="amount-editor">
          <span className="amount-value">
            {formatAmount(value)} <small>/ {formatAmount(habit.target)} {habit.unit}</small>
          </span>
          <div className="stepper">
            <button type="button" onClick={() => addAmount(habit.id, day, -step)} disabled={value <= 0} aria-label={`Remove ${step}`}>
              <Icon name="minus" size={18} />
            </button>
            <output aria-live="polite">{done ? '✓' : `+${formatAmount(step)}`}</output>
            <button type="button" onClick={() => { buzz(); addAmount(habit.id, day, step); }} aria-label={`Add ${step}`}>
              <Icon name="plus" size={18} />
            </button>
          </div>
        </div>
      )}
      {habit.kind === 'amount' && !done && value < habit.target && (
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAmount(habit.id, day, habit.target)}>
          Reached the goal
        </button>
      )}

      {habit.kind === 'quit' && (
        <>
          <p className="muted">
            {value === 0 ? 'A strong day.' : value === 1 ? 'You gave in once. That’s okay.' : `You gave in ${value} times. That’s okay.`}
          </p>
          <div className="btn-row">
            <button type="button" className="btn btn-secondary btn-sm" onClick={onSlip}>I gave in</button>
            {value > 0 && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => clearSlips(habit.id, day)}>Undo</button>
            )}
          </div>
        </>
      )}

      {entry?.note && habit.kind !== 'quit' && <p className="muted">“{entry.note}”</p>}

      {habit.kind !== 'quit' && planned && (
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSkipped(habit.id, day, !skipped)}>
          {skipped ? <><Icon name="undo" size={16} /> Undo day off</> : <><Icon name="skip" size={16} /> Take a day off (it won’t count against you)</>}
        </button>
      )}
    </section>
  );
}

interface CalendarProps {
  habit: Habit;
  data: Data;
  today: DayKey;
  month: DayKey;
  selected: DayKey;
  onMonth: (month: DayKey) => void;
  onSelect: (day: DayKey) => void;
}

function Calendar({ habit, data, today, month, selected, onMonth, onSelect }: CalendarProps) {
  const quit = habit.kind === 'quit';
  const firstMonth = startOfMonth(habit.created);
  const thisMonth = startOfMonth(today);

  const dayClass = (day: DayKey) => {
    if (day > today || day < habit.created) return '';
    const entry = entryOf(data, habit.id, day);
    if (entry?.skipped) return 'is-skipped';
    if (quit) return (entry?.value ?? 0) > 0 ? 'is-slip' : 'is-done';
    if (succeeded(habit, entry)) return 'is-done';
    if (habit.kind === 'amount' && (entry?.value ?? 0) > 0) return 'is-partial';
    if (!isPlanned(habit, day)) return 'is-off';
    return '';
  };

  return (
    <section className="calendar glass" aria-label="Calendar">
      <div className="calendar-head">
        <button type="button" className="icon-btn" onClick={() => onMonth(addMonths(month, -1))} disabled={month <= firstMonth} aria-label="Previous month">
          <Icon name="back" size={20} />
        </button>
        <h3>{formatDay(month, { month: 'long', year: 'numeric' })}</h3>
        <button type="button" className="icon-btn" onClick={() => onMonth(addMonths(month, 1))} disabled={month >= thisMonth} aria-label="Next month">
          <Icon name="next" size={20} />
        </button>
      </div>
      <div className="calendar-grid">
        {Array.from({ length: 7 }, (_, i) => (
          <span key={i} className="calendar-weekday" aria-hidden="true">{weekdayName(i, 'short').slice(0, 2)}</span>
        ))}
        {monthGrid(month).map((day, i) => (day ? (
          <button
            key={day}
            type="button"
            className={`calendar-day ${dayClass(day)} ${day === selected ? 'is-selected' : ''}`}
            disabled={day > today || day < habit.created}
            onClick={() => onSelect(day)}
            aria-pressed={day === selected}
            aria-label={formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' })}
          >
            {Number(day.slice(8))}
          </button>
        ) : <span key={`pad-${i}`} />))}
      </div>
      <div className="calendar-legend" aria-hidden="true">
        <span><i style={{ background: 'var(--hc)' }} />{quit ? 'Strong day' : 'Done'}</span>
        {habit.kind === 'amount' && <span><i style={{ background: 'color-mix(in srgb, var(--hc) 30%, transparent)' }} />Part way</span>}
        {quit && <span><i style={{ background: 'color-mix(in srgb, var(--danger) 28%, transparent)' }} />Gave in</span>}
        {!quit && <span><i style={{ boxShadow: 'inset 0 0 0 1.5px var(--stroke-2)' }} />Day off</span>}
      </div>
    </section>
  );
}

/** What made tough days hard: patterns are easier to spot written down. */
function SlipNotes({ habit, data }: { habit: Habit; data: Data }) {
  const notes = Object.entries(data.logs)
    .filter(([key, entry]) => key.startsWith(`${habit.id}|`) && entry.value > 0 && entry.note)
    .map(([key, entry]) => ({ day: splitLogKey(key)[1], note: entry.note }))
    .sort((a, b) => b.day.localeCompare(a.day))
    .slice(0, 8);
  if (!notes.length) return null;
  return (
    <section className="stack" aria-label="What makes it hard">
      <h3 className="group-label">What makes it hard</h3>
      <ul className="note-list">
        {notes.map(n => (
          <li key={n.day}>
            <time dateTime={n.day}>{formatDay(n.day, { day: 'numeric', month: 'short' })}</time>
            <span>{n.note}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
