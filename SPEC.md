# trackyourdream — Product & Design Spec

> A personal to-do app where the interface *is* an agent named **Hiro**. Linear-grade UX, Google Calendar sync, Telegram bot, autonomous nudges. So simple you actually use it.

## 1. Principles
1. **Capture in under 2 seconds.** `C` (or the FAB on mobile) → type → Enter. Nothing else is required.
2. **Keyboard first, mouse fast, touch friendly.** Everything has a shortcut; every shortcut is shown in a tooltip.
3. **Hiro does the busywork.** Natural language in, structured tasks out. Hiro also notices what you're ignoring.
4. **Dates are a shortcut menu, not a calendar.** Calendar picker is the last option, not the first.
5. **Calm, dense, light or dark.** Linear-like: 13px text, hairline borders, one accent color, no decoration without purpose.
6. **Never make the user wait (speed is the core UX).** The app must never break the user's rhythm. See §1.1.
7. **Hiro has a face.** A friendly blob mascot you can customize like a game avatar. See §4.8.1.

### 1.1 Speed contract (non-negotiable)
- **Local-first / optimistic everywhere.** Every mutation updates the UI in the same frame (`useOptimistic` + client store), then syncs in the background. No spinners for create/edit/complete/delete/reorder. Failures roll back with a toast + retry.
- **Budgets:** input → visual response **< 50 ms**; route change **< 100 ms** perceived; quick-add open **< 16 ms** (modal is pre-mounted, just toggled); tooltips follow §5; cold load LCP **< 1.2 s**.
- **Client cache:** tasks/projects/settings hydrated into an in-memory store (Zustand) + IndexedDB snapshot, so the app opens instantly with last-known data, then revalidates silently. Works offline; queued writes replay on reconnect.
- **Prefetch:** sidebar links prefetch on hover/focus (`router.prefetch`) and on viewport for mobile tabs; task detail data is already in the store, so opening is instant (no fetch).
- **No blocking on AI/network:** Hiro runs async. Quick-add parses locally (chrono-node) first; Hiro refinement (e.g. suggested project) arrives later as a non-blocking chip. Telegram/Calendar syncs are background-only.
- **No layout shift, no skeleton flashes:** show cached content immediately; only show skeletons if there is truly nothing cached, and delay them 150 ms.
- **Animations never block input** (≤150 ms, interruptible, transform/opacity only).
- **Virtualize** lists > 100 rows; keep bundles small (route-level code split, `motion` only where used).

## 2. Stack
- **Next.js 15 (App Router) + TypeScript**, Tailwind CSS v4
- **Auth & data:** **Supabase** (Postgres + Auth + RLS). Google sign-in handled by Supabase Auth (`@supabase/ssr`, PKCE, cookie sessions refreshed in `proxy.ts`); Calendar scope requested at sign-in. Schema + RLS in `supabase/migrations/`.
- **Local-first layer:** Zustand + localStorage/IndexedDB for instant UI; background sync to Supabase (optimistic writes, replay queue).
- **UI:** shadcn/ui + Radix, with **chanhdai.com/components** (shadcn registry) as the primary component source (hairline borders, striped dividers, grid-lined layout, mono accents), `lucide-react`, `motion`, `cmdk`, `next-themes` (light/dark/system)
- **Client state / speed:** Zustand store + IndexedDB snapshot (`idb-keyval`), optimistic mutations, background sync (§1.1)
- **Agent:** **Gemini only** (REST `generateContent` with function calling, key in `GEMINI_API_KEY`). Two tiers chosen by task kind, never by an extra routing call: **fast** = `gemini-3.5-flash-lite` for Q&A, quick replies, summaries; **decision** = `GEMINI_DECISION_MODEL` (default `gemini-3-flash-preview`) only for tasks that benefit from reasoning (triage, prioritising, rescheduling several tasks, "what should I focus on", weekly review, stale-task decisions). Automatic fallback chain on 429/503/404. Local rule-based parser keeps quick-add and basic commands working offline / with no key.
- **Telegram:** webhook route `/api/telegram` (grammY-free, raw Bot API via fetch)
- **Autonomy:** `/api/cron/hiro` endpoint (Vercel Cron / any scheduler) runs the nudge loop
- **Date parsing:** `chrono-node` for NL, own preset engine for pickers

## 3. Information Architecture
```
/                    Landing: Google login (left) + Hiro banner (right)
/app                 → redirect /app/inbox
/app/inbox           Unprocessed tasks (no date/project)
/app/today           Due today + overdue + Hiro's picks
/app/upcoming        Grouped by date (Tomorrow, This week, Next week, …)
/app/all             Every open task, grouped by status
/app/calendar        Week view w/ tasks + Google events
/app/task/[id]       Task detail (full page on mobile, side panel on desktop)
/app/hiro            Full-screen chat with Hiro + activity log
/app/settings        Profile, Hiro customization, Telegram, Calendar
```
Layout: **Sidebar (240px) | Main list | Optional detail panel (420px)**. Wider than Linear: main content max-width 960px, detail panel docks right at ≥1280px.

## 4. Pages

### 4.1 Landing (`/`)
Split screen, full height, grid-line framing (ref image 4).
- **Left (≈45%)**: logo mark + "trackyourdream", headline "Tell Hiro. It's handled.", one-line sub, **Continue with Google** button, tiny footer "No password. Syncs with Google Calendar."
- **Right (≈55%)**: Hiro **banner** — large panel with Hiro mascot blob + floating colored sibling blobs (see §4.8.1), a looping mock chat ("add dentist friday 3pm" → task card materializes with date chip), subtle gradient/grain. Purely decorative, pointer-reactive glow.
- Mobile: banner collapses to a top strip; login below.

### 4.2 App shell
- **Sidebar**: workspace/user switcher, Search (⌘K), Inbox (count), Today, Upcoming, All tasks, Calendar; "Projects" (collapsible, user-created, colored dot); "Hiro" entry w/ live status dot; bottom: Settings, Help (`?`). Collapsible with `[`. Mobile: becomes bottom tab bar (Inbox · Today · ＋ · Calendar · Hiro).
- **Header**: view title, filter/display menu, `+ New task` button (accent).
- **Hiro dock**: persistent input at bottom center (`/` or `⌘J` to focus): "Ask Hiro…". Responses stream in a popover; actions (created task, moved date) shown as undoable chips.

### 4.3 Task list
Row (36px high, Linear-style): `[priority icon] [status circle] Title  ········  [project] [due chip] [Hiro ✦ if touched]`.
- Hover row → quick actions (set date, priority, project, ⋯). All have tooltips.
- Statuses: Backlog, Todo, In progress, Done, Canceled. Click circle cycles Todo→Done; `S` opens status menu.
- Priority: None, Low, Medium, High, Urgent (`1-4`, `0`).
- Group by status/date/project (Display menu). Done tasks collapse.
- Keyboard: `J/K` or arrows to move, `Enter` open, `X` select, `E` edit title, `D` due date, `P` priority, `S` status, `⌘Enter` complete, `Backspace` delete (undo toast).
- Drag to reorder / drag onto sidebar project.

### 4.4 Quick add (`C`)
Modal with a single title input, focused. Below: chips row `[Status] [Priority] [Project] [Due date]` (all optional).
- **NL inline parsing**: "call mom tomorrow 5pm !high #family" → title "call mom", due tomorrow 17:00, priority high, project Family. Parsed tokens highlight in-input and appear in chips; Backspace removes the token.
- `Enter` creates, `⌘Enter` creates & opens, `Shift+Enter` creates & keeps modal open for next.
- Create-more toggle persisted.

### 4.5 Date picker (Linear-style)
Opened via chip, `D`, or from quick add. A command-style popover with a filter input at top. **Presets first**, calendar last.
```
Tomorrow                      Fri, Dec 4
Later today                   6:00 PM         (only before 6pm)
This weekend                  Sat, Dec 5
Next week (Monday)            Mon, Dec 7
End of this week              Fri, Dec 4
End of this month             Mon, Dec 31
End of this quarter           Wed, Dec 31
Next month                    Fri, Jan 1
In 3 days / In 1 week …       (typed: "3d", "2 weeks")
No date
Pick a date…  ▸               (opens calendar + optional time)
```
- Typing filters and parses NL ("dec 20", "next fri", "in 10 days") into a live top result.
- Right side of each row shows the resolved date. Selected row has check. Arrow keys + Enter.
- Time is a second optional step (`T` or "Add time").
- Overdue chips are red, today amber, ≤7d neutral+bright, further dim.

### 4.6 Task detail
Title (editable), description (markdown-lite), property bar (status, priority, project, due, reminder, Hiro autonomy).
- **Continue working** section (core feature): a pinned card **“Continue where you left off”** containing:
  - **Resources**: list of links (Google Docs, Figma, GitHub, Notion, any URL) with auto-fetched favicon + title; paste a URL anywhere in the task → auto-added.
  - **Last note** ("Where I stopped"): one short free text field, always visible.
  - **Resume button** `▶ Continue` → opens the first/primary link in a new tab and sets status to In progress, logs `lastWorkedAt`.
  - **Next step** (optional single line; Hiro can suggest).
- **Activity**: timeline (created, status changes, Hiro actions, reminders sent, comments).
- **Subtasks**: simple checklist.

### 4.7 Calendar
- Week view (day on mobile). Google events (read-only, muted, source color) + tasks with due date/time (accent, draggable to reschedule).
- Dragging a task to a time slot sets due time; optional "block time" creates a real Google Calendar event (toggle in settings: *Mirror scheduled tasks to Google Calendar*).
- Two-way: Google events pulled on load and every 10 min (incremental sync token); tasks with `mirror=true` pushed as events with `extendedProperties.private.tydTaskId`.

### 4.8 Hiro (agent)
**Persona & customization** (Settings → Hiro), all live-previewed:
| Setting | Options |
|---|---|
| Name | default "Hiro" |
| Avatar | glyph style + accent hue |
| Tone | Concise / Friendly / Direct / Coach / Custom prompt |
| Autonomy | **Ask first** · **Do & tell** (default) · **Silent** |
| Nudges | stale-task threshold (days), daily briefing time, quiet hours, max nudges/day |
| Permissions | toggles: create/edit/complete/delete tasks, edit calendar, send Telegram |
| Custom instructions | free text appended to system prompt |
| Model | Fast (Gemini 3.5 Flash Lite) · Decision model (used automatically when a task needs it; can force always-fast to save quota) |

#### 4.8.1 Hiro mascot & avatar builder
Reference: Grok Bot (soft organic **blob** bodies with two pill-shaped eyes, flat bold colors, minimal) and Duolingo's avatar builder (tabbed category picker with a big live preview, tiles you tap to swap parts, scattered accessory stickers as decoration).
- **Character**: Hiro is a **blob with two pill eyes** — no mouth; emotion is carried by eye shape, tilt, blob squash and tiny motion. Pure SVG, one `<Hiro />` component with props, rendered at any size (16px sidebar dot → 320px landing hero).
- **Customization (builder at Settings → Hiro, and first-run onboarding step)**: big live preview on top (tinted background), category tabs below, grid of tiles under it. Selecting a tile applies instantly (speed contract applies).
  | Tab | Options |
  |---|---|
  | Body | 8 blob silhouettes (round, cloud, heart, squircle, drop, lumpy, tall, wide) |
  | Color | 12 flat colors (teal, blue, purple, black, red, orange, green, pink, yellow, white, plus gradient pair, plus custom hex). Also sets app accent |
  | Eyes | pill (default), round, sleepy, sparkle, wink, wide-set, tilted, tiny |
  | Face extras | blush, freckles, glasses (round/square), brows |
  | Accessories | cap, headphones, bow, antenna, halo, leaf sprout, crown, scarf, none |
  | Background | solid, dots, grid, confetti, none (used on banner/avatar tile) |
  | Voice/Name | name field + tone preset (links to tone settings) |
  - Button "Surprise me" randomizes; "Reset"; changes are saved on the fly and persisted as JSON (`avatar` in `hiro_settings`). Same avatar is used in Telegram (rendered PNG via `/api/hiro/avatar.png`, set as bot-message sticker/profile image).
- **States / moods** (driven by agent status): idle (slow blink, subtle float), listening (eyes widen, lean toward input), thinking (eyes look sideways, gentle wobble), success (squash-bounce, eyes arc happy), nudge (small wave/tilt + dot badge), sleepy (quiet hours, eyes half-closed), error (eyes droop). All ≤ 150–400 ms, interruptible, respects `prefers-reduced-motion` (static poses only).
- **Where it appears**: landing banner (large, pointer-tracking eyes, floating sibling blobs in other colors like the Grok reference), sidebar Hiro item, chat dock, nudge cards, empty states, Telegram, favicon/PWA icon (user's chosen color).
- **Landing banner composition**: warm off-white (light) / near-black (dark) field, 5–6 oversized blobs in different colors cropped off the edges, one hero Hiro center-right with pointer-tracked eyes; clicking the hero cycles its look so visitors can play with it before logging in.

**Tools** the agent can call: `create_task`, `update_task`, `complete_task`, `delete_task`, `list_tasks`, `add_resource`, `set_note`, `schedule_reminder`, `list_calendar`, `create_event`, `summarize_day`.
Every mutation by Hiro is recorded in `activity` with `actor='hiro'` and is **undoable** for 30 s from the UI and via Telegram `/undo`.

**Autonomous loop** (cron, every 15 min):
1. *Due reminders*: send in-app + Telegram.
2. *Stale detection*: In-progress with no activity > N days → flag ("You started *X* 4 days ago — still on it?" w/ buttons Continue / Snooze / Drop).
3. *Overdue*: gently escalate (1st nudge day-of, then daily, capped).
4. *Auto status*: if a linked resource indicates movement (calendar event for task completed, task opened via Continue) → move Todo→In progress; with autonomy "Do & tell", Hiro marks tasks Done when user says so in chat or Telegram.
5. *Morning briefing* (configurable): today's tasks + calendar + one suggested focus.
6. *Weekly review* Friday afternoon.
Hiro flags appear as a ✦ badge on rows and in the Inbox as "Hiro suggests" cards (accept / dismiss).

### 4.9 Telegram bot
- Link flow: Settings → Telegram → "Connect" gives a one-time deep link `t.me/<bot>?start=<token>`; webhook binds `chat_id` to user.
- Free-text → routed to Hiro (same agent, same tools). Examples: "add buy milk tomorrow", "what's due today", "done with dentist", "push report to monday".
- Commands: `/today`, `/inbox`, `/add <text>`, `/undo`, `/snooze`, `/briefing`, `/mute 2h`.
- Reminders arrive with inline buttons: **Done · Snooze 1h · Tomorrow · Open**.
- Webhook verified with `X-Telegram-Bot-Api-Secret-Token`.

## 5. Tooltip system (a core UX element)
Tooltips on almost everything: icons, chips, due dates (full date + relative + weekday), priority, status, avatars, truncated titles, shortcuts.
- **Adaptive delay (Linear-like)**:
  - First tooltip when no tooltip was recently visible: **250 ms** delay.
  - If another tooltip closed within **~400 ms** ("warm" window), the next one opens at **0 ms** (instant), with no enter animation, only content swap.
  - Moving the pointer off all tooltipped elements for >400 ms resets to cold.
  - Frequency-weighted: per-tooltip-key hover count in `localStorage`; after 5 views, that tooltip's cold delay drops to 120 ms; after 20, to 60 ms (users who know the UI see hints faster, and the cold delay never reaches 0 to avoid flicker). Shortcuts-only tooltips for frequently used items stay compact.
  - Touch devices: no hover tooltips; long-press shows them (500 ms).
  - Disabled for 1 s after click/keypress on the trigger to avoid popping on action.
- Implementation: one global `TooltipProvider` with a state machine (`cold | warm`), single shared portal/positioner so moving between triggers animates position instead of remounting. Respects `prefers-reduced-motion`.
- Content format: `Label  [⌘K]` keycap on the right; secondary line in muted color.

## 6. Design system
- **Theme**: **Light, Dark and System** (default System). Toggle in sidebar footer + Settings + `⌘⇧L`; switch is instant with no flash (class set by inline script before paint, `next-themes`, `disableTransitionOnChange`). Every component is designed for both; no hard-coded colors, only CSS variables.

  | token | dark | light |
  |---|---|---|
  | bg | `#0B0B0D` | `#FAFAF9` |
  | surface | `#101013` | `#FFFFFF` |
  | elevated | `#16161A` | `#F4F4F2` |
  | border | `rgba(255,255,255,.07)` | `rgba(0,0,0,.08)` |
  | hover | `rgba(255,255,255,.04)` | `rgba(0,0,0,.04)` |
  | text | `#ECECEF` | `#18181B` |
  | muted | `#8A8A93` | `#6B6B73` |
  | dim | `#5C5C66` | `#9A9AA2` |
  | accent (Hiro default) | `#6E6AF0` | `#5B57E6` |
  | success / warn / danger | `#4CB782` `#F2C94C` `#EB5757` | `#2E9D68` `#C99A12` `#D6443F` |

  Status colors: Backlog dim, Todo muted, In progress warn, Done accent, Canceled dim. Popover shadows are stronger in light, borders carry depth in dark. Contrast ≥ 4.5:1 in both themes. The Hiro mascot color is the user's accent: changing it re-tints the app accent.
- **Component source**: **chanhdai.com/components** is the primary component library (installed via its shadcn registry: `npx shadcn@latest add @chanhdai/<name>`), on top of shadcn/ui + Radix. Use its components wherever one exists (e.g. tooltip, tabs, accordion, kbd, command, slide-to-unlock-style interactions, hairline/striped layout pieces); write custom components only for what the registry lacks (task row, date picker, mascot, avatar builder). Everything is re-skinned with our tokens so it works in light and dark.
- **Type**: Inter (UI, 13px base, 500 weight for titles), Geist Mono / JetBrains Mono for keycaps, IDs, dates in chips. Display headline on landing: Inter tight tracking.
- **Layout language** (chanhdai): 1px hairline borders, vertical guide rails framing the content column, diagonal-stripe separator bands between landing sections, small mono labels in caps.
- **Radius**: 6px controls, 10px panels. **Shadows**: none except popovers (`0 8px 30px rgba(0,0,0,.5)` + 1px border).
- **Motion**: 120–180 ms ease-out; list insertions spring; popovers scale .98→1; no motion for reduced-motion users.
- **Icons**: lucide, 16px, 1.5 stroke.
- **Empty states**: one line + one action, Hiro voice.
- **Mobile**: ≥44px touch targets, bottom tab bar, FAB quick add, sheets instead of popovers, swipe row left = done, right = snooze/date, detail as full page. Safe-area insets. PWA manifest + installable.

## 7. Data model (Drizzle)
```
users(id, email, name, image, createdAt)
accounts, sessions            -- Auth.js (google tokens incl. refresh_token)
projects(id, userId, name, color, sortOrder, archived)
tasks(id, userId, projectId?, title, description, status, priority,
      dueAt?, dueHasTime, remindAt?, completedAt?, sortOrder,
      lastWorkedAt?, resumeNote?, nextStep?, googleEventId?, mirror, createdBy('user'|'hiro'|'telegram'), createdAt, updatedAt)
resources(id, taskId, url, title, kind('doc'|'figma'|'github'|'link'…), faviconUrl, sortOrder, createdAt)
subtasks(id, taskId, title, done, sortOrder)
activity(id, userId, taskId?, actor('user'|'hiro'|'system'), type, payload json, undoneAt?, createdAt)
hiro_settings(userId, name, avatar json, tone, customPrompt, autonomy, model, staleDays, briefingTime, quietStart, quietEnd, maxNudgesPerDay, permissions json)
telegram_links(userId, chatId, token?, linkedAt, mutedUntil?)
nudges(id, userId, taskId, kind, sentAt, channel, resolvedAt?)
chat_messages(id, userId, role, content, toolCalls json, createdAt)
calendar_sync(userId, syncToken, lastSyncedAt)
```

## 8. API surface
- `POST /api/hiro/chat` (stream) · `POST /api/hiro/undo`
- `GET/POST/PATCH/DELETE /api/tasks` (+ `/api/tasks/[id]/resources`)
- `GET /api/calendar/events?from&to` · `POST /api/calendar/sync`
- `POST /api/telegram` (webhook) · `POST /api/telegram/link`
- `GET /api/cron/hiro` (secret-guarded)
- Server Actions for task mutations from UI with optimistic updates (`useOptimistic`).

## 9. Build order (milestones)
1. **M1 Foundation**: Next scaffold, tokens, fonts, Auth.js Google, DB + schema, landing page.
2. **M2 Core**: app shell/sidebar, task CRUD, list view, quick add w/ NL parsing, date picker, tooltip system, shortcuts, task detail + Continue section.
3. **M3 Hiro**: chat dock, tools, settings/customization, undo, activity log.
4. **M4 Integrations**: Google Calendar sync + calendar view, Telegram bot, cron nudges.
5. **M5 Polish**: mobile layout, PWA, empty states, a11y, perf pass.

## 10. Non-goals (v1)
Teams/sharing, attachments upload, recurring tasks (Hiro can re-create manually), native apps.

## 11. Acceptance checks
- Create a task with deadline from keyboard in ≤ 3 keystroke groups (`C`, text, `Enter`).
- Hovering sidebar items: first ≈250 ms, next instant.
- Landing renders login-left / Hiro-banner-right ≥ 1024 px, stacked below.
- Telegram message "add x tomorrow" creates a task visible in-app within 2 s.
- A task In progress for > staleDays yields exactly one nudge per day, max cap respected.
- Every Hiro mutation is visible in Activity and undoable.
- Lighthouse mobile a11y ≥ 95; all interactive elements reachable by keyboard.
