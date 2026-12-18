import { useState } from 'react';
import { ProfileButton } from '../components/Avatar';
import { HabitIcon, Icon } from '../components/Icon';
import { TIME_LABEL } from '../components/labels';
import { AREA_PHOTOS } from '../components/photos';
import type { DayKey } from '../lib/dates';
import type { Prefs } from '../lib/prefs';
import { FOCUS_AREAS, PRESETS, type Preset } from '../lib/presets';
import { activeHabits, describeSchedule, habitStrength } from '../lib/stats';
import { moveHabit } from '../lib/store';
import type { Data, Habit } from '../lib/types';

interface HabitsScreenProps {
  data: Data;
  today: DayKey;
  prefs: Prefs;
  onOpenHabit: (habit: Habit) => void;
  onAddHabit: (preset?: Preset) => void;
  onOpenProfile: () => void;
}

const normalize = (name: string) => name.trim().toLowerCase();

export function HabitsScreen({ data, today, prefs, onOpenHabit, onAddHabit, onOpenProfile }: HabitsScreenProps) {
  const habits = activeHabits(data);
  const taken = new Set(habits.map(h => normalize(h.name)));
  const [reordering, setReordering] = useState(false);

  // Areas picked during setup come first.
  const areas = [...FOCUS_AREAS].sort((a, b) =>
    Number(prefs.focus.includes(b.id)) - Number(prefs.focus.includes(a.id)));
  const [areaId, setAreaId] = useState(areas[0].id);
  const area = FOCUS_AREAS.find(a => a.id === areaId)!;
  const ideas = PRESETS.filter(p => p.area === areaId && !taken.has(normalize(p.name)));

  return (
    <div className="screen">
      <header className="top-bar">
        <div>
          <span className="eyebrow">{habits.length ? `${habits.length} active` : 'Let’s begin'}</span>
          <h1 className="title">Habits</h1>
        </div>
        <ProfileButton onClick={onOpenProfile} />
      </header>

      {habits.length > 0 && (
        <section className="section" aria-label="Your habits">
          <div className="section-head">
            <h2 className="section-title">Your habits</h2>
            {habits.length > 1 && (
              <button type="button" className="text-btn" onClick={() => setReordering(!reordering)}>
                {reordering ? 'Done' : 'Reorder'}
              </button>
            )}
          </div>
          <div className="list">
            {habits.map((habit, i) => {
              const score = habitStrength(data, habit, today);
              const details = habit.kind === 'quit' ? 'Quit · every day' : `${describeSchedule(habit)} · ${TIME_LABEL[habit.time]}`;
              return (
                <div key={habit.id} className={`manage-row glass c-${habit.color}`}>
                  <button type="button" className="habit-open" onClick={() => onOpenHabit(habit)} aria-label={`${habit.name}, open details`}>
                    <HabitIcon icon={habit.emoji} name={habit.name} color={habit.color} size="sm" />
                    <span className="habit-body">
                      <span className="habit-name">{habit.name}</span>
                      <span className="habit-sub">{details}</span>
                    </span>
                  </button>
                  {reordering ? (
                    <span className="order-btns">
                      <button type="button" className="icon-btn icon-btn-sm" onClick={() => moveHabit(habit.id, -1)} disabled={i === 0} aria-label={`Move ${habit.name} up`}>
                        <Icon name="up" size={16} />
                      </button>
                      <button type="button" className="icon-btn icon-btn-sm" onClick={() => moveHabit(habit.id, 1)} disabled={i === habits.length - 1} aria-label={`Move ${habit.name} down`}>
                        <Icon name="down" size={16} />
                      </button>
                    </span>
                  ) : (
                    <span className="strength-pill" aria-label={`Strength ${score}%`}>
                      <span className="mini-bar" aria-hidden="true"><span style={{ width: `${Math.max(score, 4)}%` }} /></span>
                      {score}%
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="section" aria-label="Explore">
        <div className="section-head">
          <h2 className="section-title">Explore ideas</h2>
          <span className="section-note">Pick a topic</span>
        </div>
        <div className="area-rail" role="group" aria-label="Topics">
          {areas.map(a => {
            const count = PRESETS.filter(p => p.area === a.id && !taken.has(normalize(p.name))).length;
            return (
              <button
                key={a.id}
                type="button"
                className="area-card"
                aria-pressed={a.id === areaId}
                onClick={() => setAreaId(a.id)}
              >
                <img src={AREA_PHOTOS[a.id]} alt="" loading="lazy" />
                <strong>{a.label}</strong>
                <small>{count ? `${count} ${count === 1 ? 'idea' : 'ideas'}` : 'All added'}</small>
              </button>
            );
          })}
        </div>

        <div className="area-head">
          <HabitIcon icon={area.icon} color="green" size="sm" />
          <div>
            <strong>{area.label}</strong>
            <span>{area.blurb}</span>
          </div>
        </div>

        <div className="list" aria-label={`${area.label} ideas`}>
          {ideas.length === 0 && <p className="footnote" style={{ padding: '0 4px' }}>You’ve added every idea here. Try another topic.</p>}
          {ideas.map(preset => (
            <button
              key={preset.key}
              type="button"
              className="idea-row glass"
              onClick={() => onAddHabit(preset)}
              aria-label={`Add ${preset.name}: ${preset.tip}`}
            >
              <HabitIcon icon={preset.emoji} name={preset.name} color={preset.color} />
              <span className="habit-body">
                <span className="habit-name">{preset.name}</span>
                <small>{preset.tip}</small>
              </span>
              <span className="idea-add" aria-hidden="true"><Icon name="plus" size={18} /></span>
            </button>
          ))}
          <button type="button" className="btn btn-secondary btn-block" onClick={() => onAddHabit()}>
            <Icon name="edit" size={18} /> Create your own habit
          </button>
        </div>
      </section>
    </div>
  );
}
