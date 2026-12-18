import { type FormEvent, useState } from 'react';
import { Icon } from '../components/Icon';
import { Sheet } from '../components/Sheet';
import { type DayKey, relativeDayName } from '../lib/dates';
import { getEntry, logSlip, restoreEntry } from '../lib/store';
import type { Habit } from '../lib/types';

const TRIGGERS = ['Stress', 'Boredom', 'Tired', 'With friends', 'Craving', 'Celebrating', 'Other'];

interface SlipSheetProps {
  habit: Habit;
  day: DayKey;
  today: DayKey;
  onClose: () => void;
  notify: (text: string, action?: { label: string; run: () => void }) => void;
}

/** Logging a slip, without shame: noting what led to it helps spot the pattern. */
export function SlipSheet({ habit, day, today, onClose, notify }: SlipSheetProps) {
  const [trigger, setTrigger] = useState('');
  const [note, setNote] = useState('');

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const before = getEntry(habit.id, day);
    logSlip(habit.id, day, [trigger, note.trim()].filter(Boolean).join(': '));
    onClose();
    notify('Saved. Tomorrow is a fresh start.', {
      label: 'Undo',
      run: () => restoreEntry(habit.id, day, before),
    });
  };

  return (
    <Sheet title="That’s okay" onClose={onClose}>
      <form className="stack" style={{ gap: 18 }} onSubmit={submit}>
        <p className="sheet-text">
          You gave in on <strong>{habit.name}</strong> ({relativeDayName(day, today).toLowerCase()}).
          One tough day doesn’t undo your progress. Noting what made it hard helps you plan for next time.
        </p>
        {habit.cue && (
          <p className="cue-line glass"><Icon name="heart" size={20} fill /><span>Your why: {habit.cue}</span></p>
        )}
        <fieldset className="group">
          <legend>What made it hard?</legend>
          <div className="chips-wrap" role="radiogroup" aria-label="What made it hard">
            {TRIGGERS.map(t => (
              <button key={t} type="button" role="radio" className="chip chip-sm" aria-checked={trigger === t} onClick={() => setTrigger(trigger === t ? '' : t)}>
                {t}
              </button>
            ))}
          </div>
        </fieldset>
        <label className="field">
          <span>Note (optional)</span>
          <textarea value={note} onChange={e => setNote(e.target.value)} maxLength={300} placeholder="Where were you? How did you feel?" />
        </label>
        <div className="stack">
          <button type="submit" className="btn btn-primary btn-lg btn-block">Save</button>
          <button type="button" className="btn btn-ghost btn-block" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Sheet>
  );
}
