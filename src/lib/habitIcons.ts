// Habit pictures. A habit stores a short picture key (e.g. "drop") in its `emoji` field;
// each key is a 3D image in src/assets/icons3d. Habits from older versions may still hold
// an emoji or a retired key, which is shown as the closest picture.

/** Every picture, in the order the habit editor offers them. */
export const ICON_CHOICES = [
  'check', 'star', 'drop', 'sneaker', 'barbell', 'stretch', 'bike', 'swim', 'lotus', 'brain',
  'book', 'books', 'journal', 'school', 'translate', 'idea', 'code', 'guitar', 'music', 'paint',
  'camera', 'bed', 'moon', 'sun', 'alarm', 'bowl', 'carrot', 'apple', 'cook', 'tea',
  'coffee', 'pill', 'tooth', 'heart', 'smile', 'pray', 'plant', 'leaf', 'broom', 'home',
  'piggy', 'coins', 'wallet', 'receipt', 'bag', 'gift', 'call', 'send', 'dog', 'baby',
  'mountain', 'target', 'timer', 'fire', 'bolt', 'phone-off', 'tv', 'game', 'no-smoke', 'beer',
  'wine', 'cookie', 'burger', 'prohibit',
];

const KNOWN = new Set(ICON_CHOICES);

/** Keys from the earlier icon set that have no picture of their own. */
const RETIRED: Record<string, string> = { run: 'sneaker', walk: 'sneaker', pen: 'journal' };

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
  [/\brun|jog|walk|steps|hike/i, 'sneaker'],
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
  [/write|writing|gratitude|good things/i, 'journal'],
  [/\btea\b/i, 'tea'],
  [/wake|alarm|early/i, 'alarm'],
  [/kind|give|gift|donat|charity/i, 'gift'],
  [/email|inbox|message|letter/i, 'send'],
  [/idea|think|plan|brainstorm/i, 'idea'],
  [/climb|mountain/i, 'mountain'],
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
  const key = RETIRED[stored] ?? FROM_EMOJI[stored] ?? stored;
  const resolved = RETIRED[key] ?? key;
  return KNOWN.has(resolved) ? resolved : suggestIcon(name);
};
