export const EMOJI_CHOICES = [
  '✅', '💧', '📚', '🏃', '🚶', '🧘', '🏋️', '🥗',
  '😴', '✍️', '💻', '🎯', '🎸', '🎨', '🧹', '💊',
  '🦷', '🙏', '🌱', '☀️', '📵', '💰', '🧠', '🚭',
];

// First matching rule wins, so more specific ideas come first.
const RULES: [RegExp, string][] = [
  [/phone|screen|social media|scroll|instagram|youtube|tiktok/i, '📵'],
  [/^no\b|^stop\b|quit|smok|vape|alcohol|porn|fap|sugar|junk/i, '🚭'],
  [/water|hydrat/i, '💧'],
  [/read|book|page/i, '📚'],
  [/\brun|jog/i, '🏃'],
  [/walk|steps/i, '🚶'],
  [/meditat|breath|mindful|yoga|stretch/i, '🧘'],
  [/gym|workout|exercise|lift|push.?up|pull.?up|squat|plank/i, '🏋️'],
  [/eat|fruit|veg|salad|diet|food|cook|protein/i, '🥗'],
  [/sleep|bed|nap/i, '😴'],
  [/journal|write|writing|diary|gratitude/i, '✍️'],
  [/code|coding|program/i, '💻'],
  [/guitar|piano|music|sing/i, '🎸'],
  [/draw|paint|sketch|art\b/i, '🎨'],
  [/clean|tidy|dishes|laundry/i, '🧹'],
  [/vitamin|pill|medic|supplement/i, '💊'],
  [/floss|teeth|brush/i, '🦷'],
  [/pray|namaz|salah|quran|bible|dua/i, '🙏'],
  [/plant|garden/i, '🌱'],
  [/sun|morning|wake/i, '☀️'],
  [/save|money|budget|spend|invest/i, '💰'],
  [/learn|study|course|language|lesson/i, '🧠'],
];

/** Pick a fitting emoji from a habit's name, e.g. "Drink water" -> 💧. */
export const suggestEmoji = (name: string): string =>
  RULES.find(([pattern]) => pattern.test(name.trim()))?.[1] ?? '✅';
