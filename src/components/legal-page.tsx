import Link from "next/link";
import { Logo } from "@/components/logo";

const ISSUES = "https://github.com/COPPSARY/trackyourdream/issues";

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto min-h-dvh max-w-[720px] border-x border-border">
      <header className="border-b border-border px-5 py-4 sm:px-8">
        <Link href="/" className="inline-block"><Logo size={22} /></Link>
      </header>
      <main className="px-5 py-10 text-[16px] leading-7 sm:px-8 [&_a]:underline [&_h2]:mb-2 [&_h2]:mt-8 [&_h2]:text-[21px] [&_h2]:font-bold [&_li]:mt-1 [&_p]:mt-2 [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:pl-5">
        <h1 className="text-[34px] font-bold tracking-[-0.02em]">{title}</h1>
        <p className="text-muted">Last updated {updated}</p>
        {children}
      </main>
      <footer className="flex gap-4 border-t border-border px-5 py-4 text-[14px] text-muted sm:px-8">
        <Link href="/">Home</Link>
        <Link href="/privacy">Privacy</Link>
        <Link href="/terms">Terms</Link>
      </footer>
    </div>
  );
}

/** Set NEXT_PUBLIC_CONTACT_EMAIL to publish a contact address without putting it in the repo. */
export function Contact() {
  const email = process.env.NEXT_PUBLIC_CONTACT_EMAIL;
  return email ? <a href={`mailto:${email}`}>{email}</a> : <a href={ISSUES}>our GitHub issues page</a>;
}
