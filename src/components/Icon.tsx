import { habitIconKey } from '../lib/habitIcons';
import { UI_ICONS, type UiIconName } from '../lib/icon-data';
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

// The 3D habit pictures, made for this app in Google Flow (src/assets/icons3d/<key>.webp).
const PICTURES = Object.fromEntries(
  Object.entries(import.meta.glob<string>('../assets/icons3d/*.webp', { eager: true, import: 'default' }))
    .map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -'.webp'.length), url]),
);

/** The image address of a habit's 3D picture. */
export const habitPicture = (icon: string, name = '') => PICTURES[habitIconKey(icon, name)] ?? PICTURES.check;

/** Just the 3D picture of a habit. */
export function HabitGlyph({ icon, name = '', size = 24 }: { icon: string; name?: string; size?: number }) {
  const src = habitPicture(icon, name);
  return <img className="habit-art" src={src} width={size} height={size} alt="" draggable={false} decoding="async" />;
}

interface HabitIconProps {
  /** The habit's picture key (or an emoji from older versions). */
  icon: string;
  color: HabitColor;
  name?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

const PICTURE_SIZE = { sm: 34, md: 42, lg: 54, xl: 72 };

/** A habit's 3D picture on a glass tile with a soft glow in the habit's color. */
export function HabitIcon({ icon, color, name, size = 'md' }: HabitIconProps) {
  return (
    <span className={`habit-icon habit-icon-${size} c-${color}`} aria-hidden="true">
      <HabitGlyph icon={icon} name={name} size={PICTURE_SIZE[size]} />
    </span>
  );
}
