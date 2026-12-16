import { HABIT_ICONS, UI_ICONS, type UiIconName } from '../lib/icon-data';
import { habitIconKey } from '../lib/habitIcons';
import type { HabitColor } from '../lib/types';

interface IconProps {
  name: UiIconName;
  size?: number;
  /** Filled version (active tabs, selected states). */
  fill?: boolean;
  className?: string;
  label?: string;
}

/** An interface icon. Decorative unless a label is given. */
export function Icon({ name, size = 22, fill = false, className, label }: IconProps) {
  return (
    <svg
      className={`icon ${className ?? ''}`}
      width={size}
      height={size}
      viewBox="0 0 256 256"
      fill="currentColor"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
      dangerouslySetInnerHTML={{ __html: UI_ICONS[name][fill ? 1 : 0] }}
    />
  );
}

/** Just the two-tone glyph of a habit icon. */
export function HabitGlyph({ icon, name = '', size = 24 }: { icon: string; name?: string; size?: number }) {
  return (
    <svg
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 256 256"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      dangerouslySetInnerHTML={{ __html: HABIT_ICONS[habitIconKey(icon, name)] }}
    />
  );
}

interface HabitIconProps {
  /** The habit's icon key (or an emoji from older versions). */
  icon: string;
  color: HabitColor;
  name?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

const GLYPH = { sm: 20, md: 24, lg: 30, xl: 40 };

/** A habit's icon on a softly tinted tile in the habit's color. */
export function HabitIcon({ icon, color, name, size = 'md' }: HabitIconProps) {
  return (
    <span className={`habit-icon habit-icon-${size} c-${color}`} aria-hidden="true">
      <HabitGlyph icon={icon} name={name} size={GLYPH[size]} />
    </span>
  );
}
