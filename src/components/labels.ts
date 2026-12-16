import type { UiIconName } from '../lib/icon-data';
import type { HabitKind, TimeOfDay } from '../lib/types';

export const TIME_LABEL: Record<TimeOfDay, string> = {
  morning: 'Morning',
  afternoon: 'Afternoon',
  evening: 'Evening',
  anytime: 'Anytime',
};

export const TIME_ICON: Record<TimeOfDay, UiIconName> = {
  morning: 'morning',
  afternoon: 'afternoon',
  evening: 'evening',
  anytime: 'anytime',
};

export const KIND_LABEL: Record<HabitKind, string> = {
  build: 'Build',
  quit: 'Quit',
  amount: 'Amount',
};

/** A short, light buzz on phones that support it (Android). */
export const buzz = () => {
  try {
    navigator.vibrate?.(12);
  } catch {
    /* not supported */
  }
};
