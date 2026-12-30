import type { UiLanguageFlag } from "@/lib/i18n/locales";
import { cn } from "@/lib/utils";
import { FlagShapes } from "@/components/flag-shapes";

/** Decorative 3:2 flag; the adjacent text carries the meaning. */
export function FlagIcon({
  flag,
  className,
}: {
  flag: UiLanguageFlag;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-3.5 w-[21px] shrink-0 overflow-hidden rounded-[2px] ring-1 ring-border",
        className,
      )}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 60 40"
        className="size-full"
        aria-hidden="true"
        focusable="false"
        preserveAspectRatio="none"
      >
        <FlagShapes flag={flag} />
      </svg>
    </span>
  );
}
