import { useState } from 'react';
import { HabitGlyph, HabitIcon, Icon, habitPicture } from '../components/Icon';
import { recapCard, shareCanvas } from '../components/shareCard';
import { Sheet } from '../components/Sheet';
import { addDays, formatDay } from '../lib/dates';
import { type Recap, recapMessage } from '../lib/recap';

interface RecapSheetProps {
  recap: Recap;
  owner: string;
  onClose: () => void;
  notify: (text: string) => void;
}

const range = (recap: Recap) => {
  const end = addDays(recap.week, 6);
  const sameMonth = recap.week.slice(5, 7) === end.slice(5, 7);
  return sameMonth
    ? `${formatDay(recap.week, { day: 'numeric' })}–${formatDay(end, { day: 'numeric', month: 'long' })}`
    : `${formatDay(recap.week, { day: 'numeric', month: 'short' })} – ${formatDay(end, { day: 'numeric', month: 'short' })}`;
};

/** A short look back at last week, shown on the first visit of a new week. */
export function RecapSheet({ recap, owner, onClose, notify }: RecapSheetProps) {
  const [sharing, setSharing] = useState(false);
  const bestDay = recap.bestDay ? formatDay(recap.bestDay, { weekday: 'long' }) : null;

  const share = async () => {
    setSharing(true);
    try {
      const canvas = await recapCard({
        range: range(recap),
        rate: recap.rate,
        checkIns: recap.checkIns,
        bestDay,
        strongest: recap.strongest?.habit.name ?? null,
        pictures: recap.top.slice(0, 4).map(h => habitPicture(h.emoji, h.name)),
      }, owner);
      const result = await shareCanvas(canvas, `my-week-${recap.week}.png`);
      if (result === 'saved') notify('Image saved. Share it from your photos or downloads.');
    } catch {
      notify('Couldn’t make the image. Try again.');
    } finally {
      setSharing(false);
    }
  };

  return (
    <Sheet title="Your week" onClose={onClose} bare>
      <div className="recap">
        <button type="button" className="icon-btn reward-close" onClick={onClose} aria-label="Close">
          <Icon name="close" size={20} />
        </button>
        <span className="eyebrow">Your week · {range(recap)}</span>
        <div className="recap-big">
          <strong>{recap.rate}<small>%</small></strong>
          <span>of planned habits done</span>
        </div>
        <p className="recap-message">{recapMessage(recap.rate)}</p>

        {recap.top.length > 0 && (
          <div className="recap-pictures" aria-hidden="true">
            {recap.top.slice(0, 5).map(h => <HabitGlyph key={h.id} icon={h.emoji} name={h.name} size={56} />)}
          </div>
        )}

        <div className="list-group-body glass">
          <div className="row">
            <span className="row-icon is-lime"><Icon name="check" size={20} /></span>
            <span className="row-label">Check-ins</span>
            <span className="row-value">{recap.checkIns}</span>
          </div>
          {bestDay && (
            <div className="row">
              <span className="row-icon is-lime"><Icon name="star" size={20} fill /></span>
              <span className="row-label">Best day</span>
              <span className="row-value">{bestDay}</span>
            </div>
          )}
          {recap.strongest && (
            <div className={`row c-${recap.strongest.habit.color}`}>
              <HabitIcon icon={recap.strongest.habit.emoji} name={recap.strongest.habit.name} color={recap.strongest.habit.color} size="sm" />
              <span className="row-label">Strongest habit<small>{recap.strongest.habit.name}</small></span>
              <span className="row-value">{recap.strongest.strength}%</span>
            </div>
          )}
        </div>

        <div className="stack">
          <button type="button" className="btn btn-primary btn-lg btn-block" onClick={onClose}>Start this week</button>
          <button type="button" className="btn btn-ghost btn-block" onClick={() => void share()} disabled={sharing}>
            <Icon name="share" size={18} /> {sharing ? 'Making your image…' : 'Share my week'}
          </button>
        </div>
      </div>
    </Sheet>
  );
}
