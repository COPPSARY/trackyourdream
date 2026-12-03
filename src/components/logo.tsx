import { cn } from "@/lib/utils";

/** Brand mark "Converge": every cut heads to one point. Monochrome: black on light, white on dark. */
export const MARK_PATH = "M8 8H92V92H85.33L66 34L73.03 92H20.3L66 34L8 81.45V34H66L8 23.45Z";

export function LogoMark({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="8 8 84 84" width={size} height={size} fill="currentColor" aria-hidden className={cn("shrink-0", className)}>
      <path d={MARK_PATH} />
    </svg>
  );
}

/** The one brand lockup: mark + lowercase wordmark in the bold weight. Hiro stays the agent, not the logo. */
export function Logo({ size = 20, className, wordmark = true }: { size?: number; className?: string; wordmark?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-black dark:text-white", className)}>
      <LogoMark size={size} />
      {wordmark ? <span className="truncate text-[16px] font-bold leading-none tracking-[-0.02em]">trackyourdream</span> : <span className="sr-only">trackyourdream</span>}
    </span>
  );
}
