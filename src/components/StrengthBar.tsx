import { strengthLabel } from '../lib/stats';

/** Habit strength: fills up over roughly 66 good days, dips a little after a miss. */
export function StrengthBar({ score }: { score: number }) {
  return (
    <div className="strength">
      <div className="strength-head">
        <strong>{strengthLabel(score)}</strong>
        <span>{score}%</span>
      </div>
      <div
        className="strength-bar"
        role="meter"
        aria-label="Habit strength"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={score}
        aria-valuetext={`${score}%, ${strengthLabel(score)}`}
      >
        <span style={{ width: `${Math.max(score, 2)}%` }} />
      </div>
    </div>
  );
}
