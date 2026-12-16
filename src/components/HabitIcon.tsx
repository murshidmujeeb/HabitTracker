import type { HabitColor } from '../lib/types';

interface HabitIconProps {
  emoji: string;
  color: HabitColor;
  size?: 'sm' | 'md' | 'lg';
}

export function HabitIcon({ emoji, color, size = 'md' }: HabitIconProps) {
  return (
    <span className={`habit-icon habit-icon-${size} c-${color}`} aria-hidden="true">
      {emoji}
    </span>
  );
}
