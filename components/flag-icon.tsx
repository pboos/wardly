import type { UiLanguageFlag } from "@/lib/i18n/locales";
import { cn } from "@/lib/utils";

function FlagShapes({ flag }: { flag: UiLanguageFlag }) {
  switch (flag) {
    case "GB":
      return (
        <>
          <rect width="60" height="40" fill="#012169" />
          <path d="M0 0L60 40M60 0L0 40" stroke="#fff" strokeWidth="8" />
          <path d="M0 0L60 40M60 0L0 40" stroke="#C8102E" strokeWidth="3" />
          <path d="M30 0V40M0 20H60" stroke="#fff" strokeWidth="12" />
          <path d="M30 0V40M0 20H60" stroke="#C8102E" strokeWidth="7" />
        </>
      );
    case "DE":
      return (
        <>
          <rect width="60" height="40" fill="#FFCE00" />
          <rect width="60" height="26.67" fill="#DD0000" />
          <rect width="60" height="13.33" fill="#000" />
        </>
      );
    case "FR":
      return (
        <>
          <rect width="60" height="40" fill="#EF4135" />
          <rect width="40" height="40" fill="#fff" />
          <rect width="20" height="40" fill="#0055A4" />
        </>
      );
    case "IT":
      return (
        <>
          <rect width="60" height="40" fill="#CE2B37" />
          <rect width="40" height="40" fill="#fff" />
          <rect width="20" height="40" fill="#009246" />
        </>
      );
    case "ES":
      return (
        <>
          <rect width="60" height="40" fill="#AA151B" />
          <rect y="10" width="60" height="20" fill="#F1BF00" />
        </>
      );
    case "PT":
      return (
        <>
          <rect width="60" height="40" fill="#DA291C" />
          <rect width="24" height="40" fill="#046A38" />
          <circle cx="24" cy="20" r="8" fill="#FFE900" />
          <path d="M20 15H28V21A4 4 0 0 1 20 21Z" fill="#fff" />
          <path d="M21.5 16.5H26.5V21A2.5 2.5 0 0 1 21.5 21Z" fill="#DA291C" />
        </>
      );
  }
}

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
