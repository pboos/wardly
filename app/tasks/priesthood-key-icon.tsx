export function PriesthoodKeyIcon({ mark }: { mark: "A" | "M" }) {
  return (
    <svg
      className="size-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <g transform="translate(-0.3 -1)">
        <path d="M11.5 4.3a5.2 5.2 0 1 1 1 8.1L5.2 20H2.5v-3.5l2.4-.1v-2.5l2.6-.2 3.2-3.2a5.2 5.2 0 0 1 .8-6.2Z" />
        <circle cx="16" cy="6.4" r="1" fill="currentColor" stroke="none" />
      </g>
      <path d={mark === "A"
        ? "M14.4 21.5l3.3-7.7h.6l3.3 7.7m-5.8-2.6h4.6"
        : "M14 21.5v-7.6l3.8 4.4 3.8-4.4v7.6"} />
    </svg>
  );
}
