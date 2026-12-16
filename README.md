# Habit Tracker

A habit tracker that installs like an app on any phone or computer (a Progressive Web App).
It works offline, and with an account your habits sync across all your devices.

## What it does

- **Three kinds of habits.** *Do it* (walk, read), *Amount* (8 glasses of water, 20 minutes,
  10 pages: tap + to add), and *Quit* (no smoking, no junk food: counts clean days, and slips are
  logged honestly with what led to them).
- **Flexible schedules.** Every day, chosen weekdays, or a number of times a week. Rest days and
  skipped days (sick, travelling) never count against a habit.
- **Morning, afternoon, evening.** Habits are grouped by time of day, based on your wake-up time.
- **"After I…" cues.** Each habit can be tied to something you already do, which helps it stick.
- **Forgiving progress.** *Habit strength* fills up over about 66 good days and only dips a little
  after a miss, so one bad day never wipes out your progress. A "Don't miss twice" nudge appears
  after a missed day. Streaks are shown, but never shamed.
- **Quick start.** First-run setup asks what you want to work on and when your day starts, then
  suggests 2–3 starter habits. More ideas live on the Habits tab.
- **Progress.** Weekly completion, a 20-week heat map, which weekday goes best, and the strength of
  each habit.
- **Profile.** Your name, your numbers, wake-up time and bedtime, theme (dark, light or automatic)
  and installing the app. Backing up with an account is offered here, not forced: the app works
  fully without one.

Why these choices: people tend to give up on habit apps when logging is a chore, schedules are too
rigid, or a broken streak makes them feel they failed. Research on habit forming found habits take
about 66 days on average to become automatic, and that a single missed day hardly matters.

## Look and feel

- Dark olive and black with one lime accent. Lime always means "you, now, done": today, the active
  tab, check-offs, progress and the main button. White marks other selections.
- Frosted-glass cards over a soft background glow, the Plus Jakarta Sans typeface, and a floating
  tab bar with a separate add button.
- Icons are [Phosphor](https://phosphoricons.com) (MIT licence): regular and filled for the
  interface, duotone for habits. `node scripts/build-icons.mjs` copies the ones the app uses into
  `src/lib/icon-data.ts`, so the app doesn't ship the whole icon set. To add an icon, add it to
  the lists in that script and run it again.
- The photos in `src/assets/photos` were made for this app with Google Flow (AI-generated, no
  real people) and saved as WebP so the app stays small.

## Run it on this computer

```powershell
npm install
npm run dev
```

Then open http://localhost:8080. Keep port 8080: the habits you already saved in your browser live there.

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server with live reload, on port 8080 |
| `npm test` | Unit tests (schedules, streaks, strength, saving, upgrades, sync merging) |
| `npm run build` | Type-check and build the finished app into `dist/` |
| `npm run preview` | Serve the finished build on port 4173, to check offline support and installing |

## Put it online (Vercel)

1. On [vercel.com](https://vercel.com), choose **Add New → Project** and import this GitHub repository.
2. Keep the settings Vercel detects (`vercel.json` already sets Vite, `npm run build` and the
   `dist` folder) and click **Deploy**. No environment variables are needed.
3. Every push to `main` deploys again automatically. Installed copies of the app pick up the
   new version the next time they're opened.
4. Add the Vercel address (for example `https://your-app.vercel.app`) in Supabase, as described
   below, so sign-up and password-reset emails link back to it.

Browsers only offer "Install" on `https://` addresses (or `localhost`), which Vercel provides.
`dist/` is a plain static website, so any other static host works too.

## Accounts and sync (Supabase)

The app uses the Supabase project "Habit tracker". The address and public key are in
`src/config.ts`. The public key is meant to ship with the app, because the database rules
in `supabase/schema.sql` only let each signed-in person reach their own habits.

Settings to check in the Supabase dashboard:

1. **Authentication → Sign In / Providers → Email → Confirm email.** Supabase's built-in email
   can only send to members of your Supabase team. Either turn this off, or set up your own
   email provider under Authentication → Emails → SMTP Settings.
2. **Authentication → URL Configuration.** Set **Site URL** to where the app lives. Under
   **Redirect URLs**, add `http://localhost:8080/**` and your online address followed by `/**`.

To rebuild the database from scratch, open the SQL Editor, paste `supabase/schema.sql` and run it.
It's safe to run again, and it upgrades an older database (it only adds missing columns).

## How it fits together

```
src/
  main.tsx              start-up: theme, sync, offline support
  App.tsx               first-run setup, tabs, sheets and messages
  screens/              Onboarding (welcome + setup), Today, Habits, Progress, Profile
  sheets/               habit details + calendar, habit editor, logging a slip, new password
  components/           building blocks (habit cards, dock, icons, avatar, sign-in sheet, ring, toast…)
  assets/photos/        photos for the welcome screen, Today and topic cards
  lib/
    store.ts            habits saved on the device (localStorage), upgrades older data
    stats.ts            schedules, streaks, habit strength, nudges, heat map
    presets.ts          starter habits and focus areas
    prefs.ts            your name, wake-up time, bedtime, setup done
    habitIcons.ts       icon choices and picking an icon from a habit's name
    icon-data.ts        the icons (made by scripts/build-icons.mjs, don't edit)
    sync.ts             accounts and syncing with Supabase
    dates.ts, theme.ts, install.ts, hooks.ts
supabase/schema.sql     database tables and security rules
scripts/make-icons.ps1  redraws the app icons in public/icons
scripts/build-icons.mjs copies the Phosphor icons the app uses into src/lib/icon-data.ts
```

- **Device first.** Every change is saved on the device immediately, so the app never waits for
  the internet. Changes are marked "pending" until they reach the server.
- **Sync.** The app uploads pending changes and downloads whatever changed since the last sync.
  This runs after each change, when the app reopens, when the internet comes back, and every
  2 minutes while it's open.
- **Conflicts.** If two devices change the same thing, the most recent change wins. The device
  and the database both follow this rule, so a phone that was offline can't overwrite newer edits.
- **Deleting.** Deleted habits are kept as "deleted" so every device learns about it; you get an
  Undo for a few seconds.
- **Older versions.** Habits saved by earlier versions are upgraded on the device the first time
  the new version opens (they become "Do it" habits, every day, any time of day). Nothing is lost.

## Backups

Two backups from the upgrade to version 2 stay on the original computer and are not in the
repository: `backup-v1-plain-js.zip` (the first version of the app) and
`backup-browser-data.json` (the habits saved in the browser before the upgrade).
