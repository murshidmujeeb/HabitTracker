import { type FormEvent, useState } from 'react';
import { HabitGlyph, HabitIcon, Icon } from '../components/Icon';
import { Sheet } from '../components/Sheet';
import { TIME_ICON, TIME_LABEL } from '../components/labels';
import { ICON_CHOICES, habitIconKey, suggestIcon } from '../lib/habitIcons';
import type { UiIconName } from '../lib/icon-data';
import { type Preset, presetInput } from '../lib/presets';
import { addHabit, type HabitInput, updateHabit } from '../lib/store';
import { weekdayName } from '../lib/stats';
import {
  HABIT_COLORS, TIMES_OF_DAY, type Habit, type HabitColor, type HabitKind, type Schedule, type TimeOfDay,
} from '../lib/types';

interface HabitEditorProps {
  /** The habit being edited; empty when adding a new one. */
  habit?: Habit;
  /** Start a new habit from an idea. */
  preset?: Preset;
  defaultColor: HabitColor;
  onClose: () => void;
  onDelete: (habit: Habit) => void;
  onSaved: (name: string, isNew: boolean) => void;
}

const KINDS: { id: HabitKind; title: string; text: string; icon: UiIconName }[] = [
  { id: 'build', title: 'Do it', text: 'Something to do', icon: 'check' },
  { id: 'amount', title: 'Amount', text: 'Reach a number', icon: 'target' },
  { id: 'quit', title: 'Quit', text: 'Something to stop', icon: 'prohibit' },
];

const PLACEHOLDER: Record<HabitKind, string> = {
  build: 'e.g. Read before bed',
  amount: 'e.g. Drink water',
  quit: 'e.g. No smoking',
};

const UNITS = ['glasses', 'min', 'pages', 'steps', 'km', 'times'];
const CUES = ['After I wake up', 'After breakfast', 'After lunch', 'After I get home', 'After dinner', 'Before bed'];

type ScheduleType = Schedule['type'];

export function HabitEditor({ habit, preset, defaultColor, onClose, onDelete, onSaved }: HabitEditorProps) {
  const start: HabitInput = habit ?? (preset ? presetInput(preset) : {
    name: '', emoji: '', color: defaultColor, kind: 'build', target: 1, unit: '',
    schedule: { type: 'daily' }, time: 'anytime', cue: '',
  });

  const [kind, setKind] = useState<HabitKind>(start.kind);
  const [name, setName] = useState(start.name);
  const [icon, setIcon] = useState(start.emoji ? habitIconKey(start.emoji, start.name) : '');
  const [showIcons, setShowIcons] = useState(false);
  const [color, setColor] = useState<HabitColor>(start.color);
  const [target, setTarget] = useState(String(start.kind === 'amount' ? start.target : 8));
  const [unit, setUnit] = useState(start.unit);
  const [scheduleType, setScheduleType] = useState<ScheduleType>(start.schedule.type);
  const [days, setDays] = useState<number[]>(start.schedule.type === 'days' ? start.schedule.days : [0, 1, 2, 3, 4]);
  const [times, setTimes] = useState(start.schedule.type === 'weekly' ? start.schedule.times : 3);
  const [time, setTime] = useState<TimeOfDay>(start.time);
  const [cue, setCue] = useState(start.cue);
  const [error, setError] = useState('');

  // Until an icon is picked by hand, it follows the name ("Drink water" -> drop).
  const shownIcon = icon || suggestIcon(name);
  const isNew = !habit;

  const toggleDay = (d: number) =>
    setDays(current => (current.includes(d) ? current.filter(x => x !== d) : [...current, d].sort((a, b) => a - b)));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    const amount = Number(target.replace(',', '.'));
    if (!trimmed) return setError('Give your habit a name.');
    if (kind === 'amount' && !(amount > 0)) return setError('Set a daily goal above zero.');
    if (kind !== 'quit' && scheduleType === 'days' && !days.length) return setError('Pick at least one day.');

    const schedule: Schedule =
      scheduleType === 'days' ? { type: 'days', days }
      : scheduleType === 'weekly' ? { type: 'weekly', times }
      : { type: 'daily' };
    const input: HabitInput = {
      name: trimmed,
      emoji: shownIcon,
      color,
      kind,
      target: kind === 'amount' ? amount : 1,
      unit: kind === 'amount' ? unit.trim() : '',
      schedule,
      time,
      cue: cue.trim(),
    };
    if (habit) updateHabit(habit.id, input);
    else addHabit(input);
    onSaved(trimmed, isNew);
    onClose();
  };

  return (
    <Sheet title={habit ? 'Edit habit' : 'New habit'} onClose={onClose}>
      <form className={`editor c-${color}`} onSubmit={submit} noValidate>
        <div className="group" role="radiogroup" aria-label="Type of habit">
          <div className="kind-grid">
            {KINDS.map(k => (
              <button
                key={k.id}
                type="button"
                role="radio"
                className="kind-option"
                aria-checked={kind === k.id}
                disabled={!isNew && kind !== k.id}
                onClick={() => setKind(k.id)}
              >
                <Icon name={k.icon} size={24} fill={kind === k.id} />
                <strong>{k.title}</strong>
                <small>{k.text}</small>
              </button>
            ))}
          </div>
          {!isNew && <span className="footnote">The type can’t be changed after a habit is created.</span>}
        </div>

        <div className="name-row">
          <button
            type="button"
            className="icon-pick"
            onClick={() => setShowIcons(!showIcons)}
            aria-label="Choose an icon"
            aria-expanded={showIcons}
          >
            <HabitIcon icon={shownIcon} color={color} size="lg" />
          </button>
          <label className="field">
            <span>Name</span>
            <input
              value={name}
              onChange={event => { setName(event.target.value); setError(''); }}
              placeholder={PLACEHOLDER[kind]}
              maxLength={40}
              autoFocus={isNew && !preset}
              enterKeyHint="done"
            />
          </label>
        </div>

        {showIcons && (
          <fieldset className="group">
            <legend>Icon</legend>
            <div className="icon-grid glass">
              {ICON_CHOICES.map(choice => (
                <button
                  key={choice}
                  type="button"
                  className={`icon-option ${shownIcon === choice ? 'is-selected' : ''}`}
                  onClick={() => { setIcon(choice); setShowIcons(false); }}
                  aria-label={`Icon: ${choice.replace('-', ' ')}`}
                  aria-pressed={shownIcon === choice}
                >
                  <HabitGlyph icon={choice} size={24} />
                </button>
              ))}
            </div>
          </fieldset>
        )}

        <fieldset className="group">
          <legend>Color</legend>
          <div className="color-row">
            {HABIT_COLORS.map(c => (
              <button
                key={c}
                type="button"
                className={`swatch c-${c} ${color === c ? 'is-selected' : ''}`}
                onClick={() => setColor(c)}
                aria-label={c}
                aria-pressed={color === c}
              />
            ))}
          </div>
        </fieldset>

        {kind === 'amount' && (
          <fieldset className="group">
            <legend>Daily goal</legend>
            <div className="field-row">
              <label className="field">
                <span>Amount</span>
                <input inputMode="decimal" value={target} onChange={e => { setTarget(e.target.value); setError(''); }} />
              </label>
              <label className="field">
                <span>Unit</span>
                <input value={unit} onChange={e => setUnit(e.target.value)} placeholder="glasses" maxLength={20} />
              </label>
            </div>
            <div className="chips-wrap">
              {UNITS.map(u => (
                <button key={u} type="button" className="chip chip-sm" aria-pressed={unit === u} onClick={() => setUnit(u)}>{u}</button>
              ))}
            </div>
          </fieldset>
        )}

        {kind !== 'quit' && (
          <fieldset className="group">
            <legend>How often</legend>
            <div className="segmented" role="radiogroup" aria-label="How often">
              {([['daily', 'Every day'], ['days', 'Some days'], ['weekly', 'x a week']] as const).map(([id, label]) => (
                <button key={id} type="button" role="radio" aria-checked={scheduleType === id} onClick={() => setScheduleType(id)}>
                  {label}
                </button>
              ))}
            </div>
            {scheduleType === 'days' && (
              <div className="weekday-row">
                {Array.from({ length: 7 }, (_, d) => (
                  <button
                    key={d}
                    type="button"
                    className="weekday-btn"
                    aria-pressed={days.includes(d)}
                    aria-label={weekdayName(d)}
                    onClick={() => { toggleDay(d); setError(''); }}
                  >
                    {weekdayName(d, 'short').slice(0, 2)}
                  </button>
                ))}
              </div>
            )}
            {scheduleType === 'weekly' && (
              <div className="inline-row">
                <div className="stepper">
                  <button type="button" onClick={() => setTimes(Math.max(1, times - 1))} disabled={times <= 1} aria-label="Fewer">
                    <Icon name="minus" size={18} />
                  </button>
                  <output aria-live="polite">{times}×</output>
                  <button type="button" onClick={() => setTimes(Math.min(6, times + 1))} disabled={times >= 6} aria-label="More">
                    <Icon name="plus" size={18} />
                  </button>
                </div>
                <span className="muted">a week, any days you like</span>
              </div>
            )}
          </fieldset>
        )}

        {kind !== 'quit' && (
          <fieldset className="group">
            <legend>Time of day</legend>
            <div className="chips-wrap" role="radiogroup" aria-label="Time of day">
              {TIMES_OF_DAY.map(t => (
                <button key={t} type="button" role="radio" className="chip chip-sm" aria-checked={time === t} onClick={() => setTime(t)}>
                  <Icon name={TIME_ICON[t]} size={16} fill={time === t} /> {TIME_LABEL[t]}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        {kind === 'quit' ? (
          <label className="field">
            <span>Why do you want to quit?</span>
            <input value={cue} onChange={e => setCue(e.target.value)} placeholder="e.g. Feel healthier and save money" maxLength={120} />
            <small className="footnote">Shown on the habit and when you log a slip, as a reminder.</small>
          </label>
        ) : (
          <div className="group">
            <label className="field">
              <span>Link it to something you already do</span>
              <input value={cue} onChange={e => setCue(e.target.value)} placeholder="e.g. After I brush my teeth" maxLength={120} />
            </label>
            <div className="chips-wrap">
              {CUES.map(c => (
                <button key={c} type="button" className="chip chip-sm" aria-pressed={cue === c} onClick={() => setCue(cue === c ? '' : c)}>{c}</button>
              ))}
            </div>
            <small className="footnote">A habit tied to an existing routine is much easier to remember than one that depends on reminders.</small>
          </div>
        )}

        {error && <p className="form-message is-error" role="alert">{error}</p>}

        <div className="stack">
          <button type="submit" className="btn btn-primary btn-lg btn-block">
            {habit ? 'Save changes' : 'Add habit'}
          </button>
          {habit && (
            <button type="button" className="btn btn-danger btn-block" onClick={() => onDelete(habit)}>
              <Icon name="trash" size={18} /> Delete habit
            </button>
          )}
        </div>
      </form>
    </Sheet>
  );
}
