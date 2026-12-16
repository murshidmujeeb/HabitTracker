// Habit icons. A habit stores a short icon key (e.g. "drop") in its `emoji` field;
// habits from older versions still hold an emoji, which is shown as the closest icon.
import { HABIT_ICONS } from './icon-data';

/** Icons offered in the habit editor, roughly grouped. */
export const ICON_CHOICES = [
  'check', 'drop', 'run', 'walk', 'sneaker', 'stretch', 'barbell', 'bike', 'swim', 'lotus',
  'brain', 'books', 'book', 'pen', 'journal', 'school', 'translate', 'code', 'guitar', 'music',
  'paint', 'camera', 'bed', 'moon', 'sun', 'bowl', 'carrot', 'cook', 'coffee', 'pill',
  'tooth', 'heart', 'pray', 'plant', 'broom', 'piggy', 'coins', 'wallet', 'receipt', 'call',
  'smile', 'dog', 'baby', 'mountain', 'target', 'timer', 'star', 'bolt', 'phone-off', 'tv',
  'game', 'no-smoke', 'beer', 'wine', 'cookie', 'burger', 'bag', 'prohibit',
];

const FROM_EMOJI: Record<string, string> = {
  '✅': 'check', '💧': 'drop', '📚': 'books', '🏃': 'run', '🚶': 'walk', '🧘': 'lotus', '🏋️': 'barbell',
  '🏋': 'barbell', '🥗': 'bowl', '😴': 'bed', '✍️': 'pen', '✍': 'pen', '💻': 'code', '🎯': 'target',
  '🎸': 'guitar', '🎨': 'paint', '🧹': 'broom', '💊': 'pill', '🦷': 'tooth', '🙏': 'pray', '🌱': 'plant',
  '☀️': 'sun', '☀': 'sun', '📵': 'phone-off', '💰': 'piggy', '🧠': 'brain', '🚭': 'no-smoke', '🤸': 'stretch',
  '👟': 'sneaker', '🥦': 'carrot', '🍳': 'cook', '🍟': 'burger', '🛏️': 'bed', '🛏': 'bed', '🌙': 'moon',
  '🗣️': 'translate', '🗣': 'translate', '🧾': 'receipt', '🛍️': 'bag', '🛍': 'bag', '📴': 'phone-off',
  '🍺': 'beer', '🍬': 'cookie', '📈': 'target', '☕': 'coffee',
};

// First matching rule wins, so more specific ideas come first.
const RULES: [RegExp, string][] = [
  [/phone|screen|social media|scroll|instagram|youtube|tiktok|reels/i, 'phone-off'],
  [/smok|cigar|vape|nicotine/i, 'no-smoke'],
  [/alcohol|drink(ing)? less|beer|wine/i, 'beer'],
  [/sugar|sweet|candy|dessert/i, 'cookie'],
  [/junk|fast food|takeaway|takeout/i, 'burger'],
  [/impulse|shopping/i, 'bag'],
  [/porn|fap/i, 'prohibit'],
  [/water|hydrat/i, 'drop'],
  [/read|book|page/i, 'books'],
  [/\brun|jog/i, 'run'],
  [/steps/i, 'sneaker'],
  [/walk/i, 'walk'],
  [/stretch|yoga/i, 'stretch'],
  [/meditat|breath|mindful|calm/i, 'lotus'],
  [/gym|workout|work out|exercise|lift|push.?up|pull.?up|squat|plank|train/i, 'barbell'],
  [/cycl|bike/i, 'bike'],
  [/swim/i, 'swim'],
  [/cook/i, 'cook'],
  [/fruit|veg|salad/i, 'carrot'],
  [/eat|diet|food|protein|meal/i, 'bowl'],
  [/sleep|bed|nap/i, 'bed'],
  [/journal|diary/i, 'journal'],
  [/write|writing|gratitude|good things/i, 'pen'],
  [/code|coding|program/i, 'code'],
  [/guitar/i, 'guitar'],
  [/piano|music|sing/i, 'music'],
  [/draw|paint|sketch|art\b/i, 'paint'],
  [/photo/i, 'camera'],
  [/clean|tidy|dishes|laundry/i, 'broom'],
  [/vitamin|pill|medic|supplement/i, 'pill'],
  [/floss|teeth|brush/i, 'tooth'],
  [/pray|namaz|salah|quran|bible|dua/i, 'pray'],
  [/plant|garden/i, 'plant'],
  [/sun|morning|wake/i, 'sun'],
  [/spending|budget|expense/i, 'receipt'],
  [/save|saving|money|invest/i, 'piggy'],
  [/language|spanish|french|english|arabic|german/i, 'translate'],
  [/learn|study|course|lesson/i, 'school'],
  [/call|parents|family|friend/i, 'call'],
  [/coffee|caffeine/i, 'coffee'],
  [/dog|pet/i, 'dog'],
  [/^no\b|^stop\b|quit/i, 'prohibit'],
];

/** A fitting icon for a habit name, e.g. "Drink water" -> drop. */
export const suggestIcon = (name: string): string =>
  RULES.find(([pattern]) => pattern.test(name.trim()))?.[1] ?? 'check';

/** The icon key to draw for a stored value (an icon key, or an emoji from older versions). */
export const habitIconKey = (stored: string, name = ''): string => {
  if (HABIT_ICONS[stored]) return stored;
  const fromEmoji = FROM_EMOJI[stored];
  if (fromEmoji) return fromEmoji;
  return suggestIcon(name);
};
