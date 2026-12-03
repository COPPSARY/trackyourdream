# trackyourdream

A to-do app with a calendar, notes and Hiro, a personal agent that does the busywork.

## What it does

- **Quick add:** "call mom friday 5pm" becomes a to-do with a date
- **Calendar view** of your to-dos. Google Calendar and Tasks sync is built but switched off until Google verifies the app (`src/lib/features.ts`)
- **Hiro chat:** Ask mode answers, Agent mode makes changes
- **Images:** paste a screenshot of a list or message and Hiro adds the to-dos
- **Notes:** finish a note and Hiro pulls out decisions and action items
- **Keyboard shortcuts**, light and dark mode, a customisable mascot

Tasks, projects, notes, chat and settings are saved to your Supabase account and sync between devices. The browser keeps a copy so the app opens quickly and survives a dropped connection.

## Stack

Next.js 16 · React 19 · Tailwind CSS 4 · Supabase (auth and database) · Gemini

## Run locally

Needs Node.js 20.9 or newer.

```bash
npm install
cp .env.example .env.local   # then fill it in
npm run db:migrate           # creates the database tables
npm run dev                  # http://localhost:3000
```

### Fonts (optional)

The UI is designed for SF Pro Display, which Apple's licence does not allow us to redistribute. If you have a licence to use it, add `sf-pro-display-regular.otf` and `sf-pro-display-bold.otf` to `public/fonts/`. Without them the system font is used.

## Setup

1. **Supabase:** create a project. Under *Authentication → Providers → Google*, enable Google and paste your client ID and secret.
2. **Google Cloud:** enable the *Google Calendar API* and *Google Tasks API*. Create a *Web application* OAuth client with the redirect URI `https://<project-ref>.supabase.co/auth/v1/callback`.
3. **Supabase URLs:** under *Authentication → URL Configuration*, add `http://localhost:3000/auth/callback` to the redirect URLs.
4. **Gemini:** create an API key in Google AI Studio.
5. **Database:** run `npm run db:migrate` to create the tables.
6. **File storage:** run `supabase/migrations/0002_storage.sql` in the Supabase SQL editor (or `npm run db:migrate`). It sets up the private `tyd` bucket with a 50 MB limit.

## Deploy on Vercel

1. Go to [vercel.com/new](https://vercel.com/new) and import this repository.
2. Add these environment variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GEMINI_API_KEY`, `GEMINI_FAST_MODEL`. `DATABASE_URL` is not needed on Vercel.
3. Deploy, and note your address, for example `https://your-app.vercel.app`.
4. In Supabase, under *Authentication → URL Configuration*, set **Site URL** to that address and add `https://your-app.vercel.app/auth/callback` to the redirect URLs.
5. While the Google OAuth app is in *Testing*, only listed test users can sign in. To open it to everyone, publish the app. The Calendar and Tasks scopes require Google's verification.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm start` | Run the production build |
| `npm run lint` | Lint |
| `npm run db:migrate` | Apply SQL files in `supabase/migrations/` |

Product notes live in [SPEC.md](SPEC.md); it describes plans, including features not built yet.
