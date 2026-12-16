import { type FormEvent, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { HabitIcon } from '../components/HabitIcon';
import { Sheet } from '../components/Sheet';
import { EMOJI_CHOICES, suggestEmoji } from '../lib/emoji';
import { addHabit, updateHabit } from '../lib/store';
import { HABIT_COLORS, type Habit, type HabitColor } from '../lib/types';

interface HabitEditorProps {
  /** Edit this habit; leave out to add a new one. */
  habit?: Habit;
  /** Color for a new habit (the least-used one). */
  defaultColor: HabitColor;
  onClose: () => void;
  onDelete: (habit: Habit) => void;
}

export function HabitEditor({ habit, defaultColor, onClose, onDelete }: HabitEditorProps) {
  const [name, setName] = useState(habit?.name ?? '');
  const [color, setColor] = useState<HabitColor>(habit?.color ?? defaultColor);
  // For a new habit the icon follows the name ("Drink water" -> 💧) until one is picked.
  const [pickedEmoji, setPickedEmoji] = useState<string | null>(habit?.emoji ?? null);
  const emoji = pickedEmoji ?? suggestEmoji(name);
  const choices = EMOJI_CHOICES.includes(emoji) ? EMOJI_CHOICES : [emoji, ...EMOJI_CHOICES.slice(0, -1)];

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    if (habit) updateHabit(habit.id, { name: trimmed, emoji, color });
    else addHabit({ name: trimmed, emoji, color });
    onClose();
  };

  return (
    <Sheet title={habit ? 'Edit habit' : 'New habit'} onClose={onClose}>
      <form className="editor" onSubmit={submit}>
        <div className="editor-name">
          <HabitIcon emoji={emoji} color={color} size="lg" />
          <label className="field field-grow">
            <span className="visually-hidden">Habit name</span>
            <input
              value={name}
              onChange={event => setName(event.target.value)}
              placeholder="e.g. Drink 8 glasses of water"
              maxLength={40}
              autoFocus={!habit}
              enterKeyHint="done"
              required
            />
          </label>
        </div>

        <fieldset className="picker">
          <legend>Icon</legend>
          <div className="emoji-grid">
            {choices.map(choice => (
              <button
                key={choice}
                type="button"
                className={`emoji-option ${choice === emoji ? 'is-selected' : ''}`}
                aria-pressed={choice === emoji}
                aria-label={`Icon ${choice}`}
                onClick={() => setPickedEmoji(choice)}
              >
                {choice}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="picker">
          <legend>Color</legend>
          <div className="color-row">
            {HABIT_COLORS.map(option => (
              <button
                key={option}
                type="button"
                className={`swatch c-${option} ${option === color ? 'is-selected' : ''}`}
                aria-pressed={option === color}
                aria-label={option}
                onClick={() => setColor(option)}
              />
            ))}
          </div>
        </fieldset>

        <div className="stack">
          <button type="submit" className="btn btn-primary btn-block" disabled={!name.trim()}>
            {habit ? 'Save changes' : 'Add habit'}
          </button>
          {habit && (
            <button type="button" className="btn btn-ghost btn-block is-danger" onClick={() => onDelete(habit)}>
              <Trash2 size={18} /> Delete habit
            </button>
          )}
        </div>
      </form>
    </Sheet>
  );
}
