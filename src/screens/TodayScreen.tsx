import { type CSSProperties, useEffect, useMemo, useState } from 'react';
import { AvatarButton } from '../components/Avatar';
import { HabitCard, QuitCard } from '../components/HabitCard';
import { HabitIcon, Icon } from '../components/Icon';
import { TIME_LABEL } from '../components/labels';
import { AREA_PHOTOS, WELCOME_PHOTOS } from '../components/photos';
import { type DayKey, formatDay, relativeDayName, weekOf } from '../lib/dates';
import { type Prefs, currentTimeOfDay, greeting } from '../lib/prefs';
import { activeHabits, byTimeOfDay, countsOnDay, dayProgress, habitsOnDay, isDone } from '../lib/stats';
import type { SyncState } from '../lib/sync';
import { type Data, type Habit, TIMES_OF_DAY } from '../lib/types';

interface TodayScreenProps {
  data: Data;
  today: DayKey;
  sync: SyncState;
  prefs: Prefs;
  onOpenHabit: (habit: Habit, day: DayKey) => void;
  onSlip: (habit: Habit, day: DayKey) => void;
  onAddHabit: () => void;
  onBrowseIdeas: () => void;
  onOpenProfile: () => void;
}

/** A photo that fits the time of day. */
const HERO_PHOTO = { morning: WELCOME_PHOTOS[0], afternoon: AREA_PHOTOS.move, evening: AREA_PHOTOS.learn };

export function TodayScreen(props: TodayScreenProps) {
  const { data, today, sync, prefs, onOpenHabit, onSlip, onAddHabit, onBrowseIdeas, onOpenProfile } = props;
  const [day, setDay] = useState(today);

  // When midnight passes, jump to the new day.
  useEffect(() => setDay(today), [today]);

  const hasHabits = activeHabits(data).length > 0;
  const onDay = useMemo(() => habitsOnDay(data, day), [data, day]);
  const regular = onDay.filter(h => h.kind !== 'quit').sort(byTimeOfDay);
  const quitting = onDay.filter(h => h.kind === 'quit');
  const isToday = day === today;
  const now = currentTimeOfDay(prefs);
  const name = prefs.name.trim().split(/\s+/)[0];

  const shownTimes = TIMES_OF_DAY.filter(time => regular.some(h => h.time === time));
  const labelled = shownTimes.length > 1 || quitting.length > 0;

  return (
    <div className="screen">
      <header className="top-bar">
        <div>
          <span className="eyebrow">{formatDay(today, { weekday: 'long', day: 'numeric', month: 'long' })}</span>
          <h1 className="title">{greeting(prefs)}{name ? `, ${name}` : ''}</h1>
        </div>
        <AvatarButton name={prefs.name} sync={sync} onClick={onOpenProfile} />
      </header>

      {!hasHabits ? (
        <section className="photo-card">
          <img src={AREA_PHOTOS.move} alt="" />
          <h2>Start with one small habit</h2>
          <p>Small and easy beats big and rare. Pick an idea or make your own.</p>
          <div className="btn-row">
            <button type="button" className="btn btn-primary" onClick={onBrowseIdeas}>
              <Icon name="explore" size={18} fill /> Explore ideas
            </button>
            <button type="button" className="btn btn-secondary" onClick={onAddHabit}>Create my own</button>
          </div>
        </section>
      ) : (
        <>
          <Hero data={data} day={day} today={today} photo={HERO_PHOTO[now]} />

          <WeekStrip data={data} today={today} selected={day} onSelect={setDay} />

          {onDay.length === 0 ? (
            <section className="glass note-card">
              <HabitIcon icon="coffee" color="green" size="lg" />
              <div>
                <strong>Nothing planned{isToday ? ' today' : ''}</strong>
                <p>A rest day. Enjoy it, you’ve earned it.</p>
              </div>
            </section>
          ) : (
            <div key={day} className="stack" style={{ gap: 32 }}>
              {shownTimes.map(time => (
                <section key={time} className="section" aria-label={TIME_LABEL[time]}>
                  {labelled && (
                    <h2 className="list-label">
                      {TIME_LABEL[time]}
                      {isToday && time === now && <span className="now-badge">Now</span>}
                    </h2>
                  )}
                  <div className="list">
                    {regular.filter(h => h.time === time).map(habit => (
                      <HabitCard key={habit.id} habit={habit} data={data} day={day} onOpen={() => onOpenHabit(habit, day)} />
                    ))}
                  </div>
                </section>
              ))}

              {quitting.length > 0 && (
                <section className="section" aria-label="Things you’re quitting">
                  <h2 className="list-label">Things you’re quitting</h2>
                  <div className="list">
                    {quitting.map(habit => (
                      <QuitCard
                        key={habit.id}
                        habit={habit}
                        data={data}
                        day={day}
                        onOpen={() => onOpenHabit(habit, day)}
                        onSlip={() => onSlip(habit, day)}
                      />
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

interface HeroProps {
  data: Data;
  day: DayKey;
  today: DayKey;
  photo: string;
}

/** The day at a glance: how many habits are done, over a photo that fits the time of day. */
function Hero({ data, day, today, photo }: HeroProps) {
  const { done, total } = dayProgress(data, day, today);
  const isToday = day === today;
  const complete = total > 0 && done === total;
  const left = total - done;
  // One segment per habit that counts that day, lit when done.
  const segments = activeHabits(data)
    .filter(h => countsOnDay(data, h, day, today))
    .sort(byTimeOfDay)
    .map(h => ({ id: h.id, done: isDone(data, h, day) }));

  const text = total === 0
    ? 'Only habits to stay away from today'
    : complete
      ? isToday ? 'All done. Nice work.' : 'Everything was done'
      : isToday
        ? left === 1 ? 'One more to go' : `${left} more to go`
        : `${relativeDayName(day, today)}: you can still fill in what you did`;

  return (
    <section className={`hero ${complete ? 'is-complete' : ''}`} aria-live="polite">
      <img className="hero-photo" src={photo} alt="" />
      <span className="hero-big">{done}<small>of {total}</small></span>
      <p className="hero-sub">{text}</p>
      {segments.length > 1 && segments.length <= 14 && (
        <div className="hero-segments" aria-hidden="true">
          {segments.map(s => <span key={s.id} className={s.done ? 'is-done' : ''} />)}
        </div>
      )}
    </section>
  );
}

function WeekStrip({ data, today, selected, onSelect }: { data: Data; today: DayKey; selected: DayKey; onSelect: (day: DayKey) => void }) {
  return (
    <div className="week-strip" role="group" aria-label="This week">
      {weekOf(today).map(day => {
        const { done, total } = dayProgress(data, day, today);
        const future = day > today;
        const share = !total || future ? 0 : done / total;
        return (
          <button
            key={day}
            type="button"
            className={`day-pill ${day === selected ? 'is-selected' : ''} ${day === today ? 'is-today' : ''}`}
            onClick={() => onSelect(day)}
            disabled={future}
            aria-pressed={day === selected}
            aria-label={`${formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' })}${total && !future ? `, ${done} of ${total} done` : ''}`}
          >
            <span className="day-pill-name">{formatDay(day, { weekday: 'short' }).slice(0, 3)}</span>
            <span className="day-pill-num" style={{ '--p': share } as CSSProperties}>{formatDay(day, { day: 'numeric' })}</span>
          </button>
        );
      })}
    </div>
  );
}
