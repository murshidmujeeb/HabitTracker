# Habit Tracker

A habit tracker that installs like an app on any phone or computer (a Progressive Web App).
Add habits, check them off each day, and see your streaks and history. It works offline, and
with an account your habits sync across all your devices.

## Run it on this computer

```powershell
npm install
npm run dev
```

Then open http://localhost:8080. Keep port 8080: the habits you already saved in your browser live there.

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server with live reload, on port 8080 |
| `npm test` | Unit tests (streaks, stats, saving, sync merging) |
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
It's safe to run again.

## How it fits together

```
src/
  main.tsx              start-up: theme, sync, offline support
  App.tsx               tabs, sheets and messages
  screens/              Today, Progress, Settings
  sheets/               habit details + calendar, habit editor, new password
  components/           small building blocks (ring, tab bar, sheet, toast…)
  lib/
    store.ts            habits saved on the device (localStorage), upgrades older data
    stats.ts            streaks, completion rates, heat map
    sync.ts             accounts and syncing with Supabase
    dates.ts, emoji.ts, theme.ts, install.ts, hooks.ts
supabase/schema.sql     database tables and security rules
scripts/make-icons.ps1  redraws the app icons in public/icons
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

## Backups

Two backups from the upgrade to version 2 stay on the original computer and are not in the
repository: `backup-v1-plain-js.zip` (the first version of the app) and
`backup-browser-data.json` (the habits saved in the browser before the upgrade).
