import { CalendarDays, Check, ImagePlus, Keyboard, MessageCircle, NotebookPen, Palette, Zap } from "lucide-react";
import { signInWithGoogle, signInAsGuest } from "./actions";
import { Hiro } from "@/components/hiro/hiro";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/app/theme-toggle";
import { cn } from "@/lib/utils";

const FEATURES = [
  { icon: Zap, title: "Type it, it's added", text: "“call mom friday 5pm” becomes a to-do with a date. No forms, no waiting." },
  { icon: CalendarDays, title: "Calendar view", text: "See your to-dos by date. Google Calendar sync is coming soon." },
  { icon: MessageCircle, title: "Ask or Agent", text: "Ask Hiro about your week, or let Hiro add and reschedule things for you." },
  { icon: ImagePlus, title: "Snap a to-do list", text: "Paste a screenshot or photo of a message and Hiro pulls out what you need to do." },
  { icon: NotebookPen, title: "Notes that turn into tasks", text: "Finish a meeting note and Hiro picks out the decisions and action items." },
  { icon: Keyboard, title: "Keyboard first", text: "Jump anywhere and do anything without taking your hands off the keys." },
];

const ERRORS: Record<string, string> = {
  guest: "Guest login is off. Enable anonymous sign-ins in Supabase, or use Google.",
  google: "Google sign-in isn't set up in Supabase yet (Authentication → Providers → Google).",
};

export default async function Landing({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;

  return (
    <div className="min-h-dvh overflow-x-clip">
      <header className="sticky top-0 z-20 border-b border-border bg-bg/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1040px] items-center gap-5 border-x border-border px-5 sm:px-8">
          <Logo size={22} />
          <a href="#features" className="ml-auto text-[15px] text-muted hover:text-text max-sm:hidden">What it does</a>
          <div className="max-sm:ml-auto"><ThemeToggle /></div>
        </div>
      </header>

      <main>
        <Band />

        <Row>
          <div className="px-5 py-14 text-center sm:px-8 sm:py-20">
            <Hiro size={72} className="mx-auto mb-5" />
            <h1 className="text-[40px] font-bold leading-[1.05] tracking-[-0.03em] sm:text-[60px]">Tell Hiro. It&apos;s handled.</h1>
            <p className="mx-auto mt-4 max-w-[46ch] text-[18px] leading-7 text-muted">
              trackyourdream is a to-do list with a calendar view, notes and a personal agent that does the busywork, so you never lose your rhythm.
            </p>
            <div className="mt-8 flex justify-center"><SignIn /></div>
            <p className="mx-auto mt-3 max-w-[46ch] text-[13px] text-dim">Signing in with Google shares only your name, email address and profile picture, used to create your account. <a href="/privacy" className="underline">Privacy Policy</a></p>
            {error && <p role="alert" className="mt-3 text-[14px] text-danger">{ERRORS[error] ?? "Sign-in failed. Try again."}</p>}
          </div>
        </Row>

        <Row note="this is the app" side="left">
          <div className="p-3 sm:p-5"><AppPreview /></div>
        </Row>

        <Band />

        <Row id="features" note="everything in one place" side="right">
          <h2 className="border-b border-border px-5 py-3 text-[34px] font-bold tracking-[-0.02em] sm:px-8">
            What it does<sup className="ml-1 text-[15px] font-normal text-muted">({FEATURES.length})</sup>
          </h2>
          <ul className="grid gap-px bg-border sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <li key={f.title} className="bg-bg px-5 py-6 sm:px-7">
                <f.icon className="size-5 text-accent" strokeWidth={1.75} />
                <h3 className="mt-3 text-[18px] font-bold">{f.title}</h3>
                <p className="mt-1 text-[15px] leading-6 text-muted">{f.text}</p>
              </li>
            ))}
          </ul>
        </Row>

        <Band />

        <Row>
          <div className="flex flex-col items-center px-5 py-14 text-center">
            <Palette className="size-5 text-accent" strokeWidth={1.75} />
            <h2 className="mt-3 text-[30px] font-bold tracking-[-0.02em]">Make Hiro yours.</h2>
            <p className="mt-2 text-muted">Pick a shape, a color and a face. Light or dark.</p>
            <div className="my-7 flex flex-wrap items-end justify-center gap-5">
              <Hiro size={56} avatar={{ body: "cloud", color: "teal" }} animate={false} />
              <Hiro size={56} avatar={{ body: "lumpy", color: "orange" }} animate={false} />
              <Hiro size={72} />
              <Hiro size={56} avatar={{ body: "heart", color: "red" }} animate={false} />
              <Hiro size={56} avatar={{ body: "wide", color: "blue" }} animate={false} />
            </div>
            <SignIn />
          </div>
        </Row>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-[1040px] flex-wrap gap-x-5 gap-y-2 border-x border-border px-5 py-5 text-[14px] text-dim sm:px-8">
          <span className="mr-auto">trackyourdream</span>
          <a href="/privacy" className="text-muted hover:text-text">Privacy Policy</a>
          <a href="/terms" className="text-muted hover:text-text">Terms of Service</a>
        </div>
      </footer>
    </div>
  );
}

/** One framed row of the page grid, with an optional note in the margin on wide screens. */
function Row({ children, id, note, side }: { children: React.ReactNode; id?: string; note?: string; side?: "left" | "right" }) {
  return (
    <section id={id} className="scroll-mt-14 border-b border-border">
      <div className="relative mx-auto max-w-[1040px] border-x border-border">
        {note && (
          <p aria-hidden className={cn("absolute top-8 w-[130px] text-[15px] italic leading-5 text-muted max-[1339px]:hidden", side === "left" ? "right-full mr-4 -rotate-6 text-right" : "left-full ml-4 rotate-6")}>
            {note}
            <span className={cn("block text-[26px] not-italic", side === "left" ? "pr-1" : "pl-1")}>{side === "left" ? "↘" : "↙"}</span>
          </p>
        )}
        {children}
      </div>
    </section>
  );
}

function Band() {
  return (
    <div aria-hidden className="border-b border-border">
      <div className="stripes mx-auto h-8 max-w-[1040px] border-x border-border" />
    </div>
  );
}

function SignIn() {
  return (
    <div className="flex w-full max-w-[300px] flex-col gap-2">
      <form action={signInWithGoogle}>
        <button type="submit" className="flex h-11 w-full items-center justify-center gap-2.5 rounded-lg bg-text text-[16px] font-bold text-bg transition-[transform,opacity] hover:opacity-90 active:scale-[0.99]">
          <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
            <path fill="#4285F4" d="M23 12.3c0-.8-.1-1.5-.2-2.2H12v4.2h6.2a5.3 5.3 0 0 1-2.3 3.5v2.9h3.7c2.2-2 3.4-4.9 3.4-8.4Z" />
            <path fill="#34A853" d="M12 24c3.1 0 5.7-1 7.6-2.8l-3.7-2.9c-1 .7-2.3 1.1-3.9 1.1-3 0-5.5-2-6.4-4.7H1.8v3A12 12 0 0 0 12 24Z" />
            <path fill="#FBBC05" d="M5.6 14.7a7.2 7.2 0 0 1 0-4.6v-3H1.8a12 12 0 0 0 0 10.6l3.8-3Z" />
            <path fill="#EA4335" d="M12 4.8c1.7 0 3.2.6 4.4 1.7l3.3-3.3A12 12 0 0 0 1.8 7.1l3.8 3C6.5 6.8 9 4.8 12 4.8Z" />
          </svg>
          Continue with Google
        </button>
      </form>
      {process.env.NODE_ENV !== "production" && (
        <form action={signInAsGuest}>
          <button type="submit" className="h-9 w-full rounded-lg text-[14px] text-muted hover:bg-hover hover:text-text">Continue as guest (dev only)</button>
        </form>
      )}
    </div>
  );
}

const NAV = ["Today", "Calendar", "Inbox", "Notes", "Upcoming"];
const TASKS = [
  { title: "Submit assignment 2", due: "Today, 5:00 PM", done: false },
  { title: "Team standup notes", due: "Today", done: false },
  { title: "Book dentist", due: "Friday", done: false },
  { title: "Reply to Dr. Lim", due: "Done", done: true },
];

/** A static picture of the real layout, drawn in HTML so it follows light and dark. */
function AppPreview() {
  return (
    <div role="img" aria-label="The app: navigation on the left, today's to-dos in the middle, chat with Hiro on the right" className="pointer-events-none grid select-none overflow-hidden rounded-xl border border-border-strong bg-bg text-left shadow-pop md:grid-cols-[170px_1fr_250px]">
      <div className="space-y-1 border-r border-border bg-surface p-3 max-md:hidden">
        <div className="mb-3 rounded-lg bg-accent px-3 py-2 text-[14px] font-bold text-accent-fg">+ New task</div>
        {NAV.map((n, i) => (
          <div key={n} className={cn("rounded-md px-3 py-1.5 text-[14px]", i === 0 ? "bg-accent-soft font-bold" : "text-muted")}>{n}</div>
        ))}
      </div>

      <div className="space-y-2.5 p-4">
        <div className="mb-3 text-[22px] font-bold">Today</div>
        {TASKS.map((t) => (
          <div key={t.title} className="flex items-center gap-3 rounded-xl border border-border bg-surface px-3 py-2.5">
            <span className={cn("grid size-5 shrink-0 place-items-center rounded-md border", t.done ? "border-accent bg-accent text-accent-fg" : "border-border-strong")}>
              {t.done && <Check className="size-3.5" strokeWidth={3} />}
            </span>
            <span className={cn("truncate text-[15px]", t.done && "text-dim line-through")}>{t.title}</span>
            <span className="ml-auto shrink-0 text-[12px] text-muted">{t.due}</span>
          </div>
        ))}
        <div className="grid grid-cols-5 gap-1.5 pt-2">
          {[["Mon", "#039be5"], ["Tue", "#33b679"], ["Wed", ""], ["Thu", "#f6bf26"], ["Fri", "#8e24aa"]].map(([d, c]) => (
            <div key={d} className="h-16 rounded-lg border border-border bg-surface p-1.5 text-[12px] text-muted">
              {d}
              {c && <div className="mt-2 h-3 rounded" style={{ background: c }} />}
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2.5 border-border bg-surface p-3 max-md:border-t md:border-l">
        <div className="flex flex-col items-center gap-1 pb-1">
          <Hiro size={52} animate={false} />
          <span className="text-[14px] font-bold">Hiro</span>
        </div>
        <div className="ml-auto w-fit max-w-[90%] rounded-xl bg-accent px-3 py-2 text-[14px] text-accent-fg">add book dentist friday</div>
        <div className="w-fit max-w-[90%] rounded-xl bg-elevated px-3 py-2 text-[14px]">
          Added it.
          <div className="mt-1 flex items-center gap-1 text-[13px] text-muted"><Check className="size-3.5" />Added “Book dentist”</div>
        </div>
        <div className="mt-auto rounded-lg border border-border-strong px-3 py-2 text-[14px] text-dim">Tell Hiro what to do…</div>
      </div>
    </div>
  );
}
