export const APP_VERSION = '3.0';

// Supabase project used for accounts and sync ("Habit tracker" project).
// The publishable key is meant to ship inside the app: Row Level Security in
// supabase/schema.sql makes sure each signed-in user can only reach their own habits.
// For testing, both can be overridden with VITE_SUPABASE_URL / VITE_SUPABASE_KEY.
export const SUPABASE_URL: string =
  import.meta.env.VITE_SUPABASE_URL ?? 'https://ellgkzlclbnsfbnqvjwv.supabase.co';

export const SUPABASE_KEY: string =
  import.meta.env.VITE_SUPABASE_KEY ?? 'sb_publishable_SV6O7Wet9lPcI61fzPMcEQ_lv2x94EO';
