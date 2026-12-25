const paths = {
  search: "M9 15A6 6 0 1 0 9 3a6 6 0 0 0 0 12Zm4.5-1.5L17 17",
  down: "m5 8 5 5 5-5",
  back: "m11.5 5-5 5 5 5",
  close: "m5 5 10 10M15 5 5 15",
  check: "m4 10.5 4 4 8-9",
  layers: "m10 3 7 3.8-7 3.8-7-3.8L10 3Zm-7 7.6 7 3.8 7-3.8",
  map: "m3 5.2 4.7-1.9 4.6 1.9L17 3.3v11.5l-4.7 1.9-4.6-1.9L3 16.7V5.2Zm4.7-1.9v11.5m4.6-9.6v11.5",
  history: "M4.2 7.2A6.5 6.5 0 1 1 3.5 10M3.6 3.6v3.8h3.8M10 6.6V10l2.4 1.6",
  street: "M7 3 3.5 17M13 3l3.5 14M10 3.5v1.5m0 3.5v2m0 3.5v3",
  draw: "m4 16 .8-3.4 8.4-8.4a1.6 1.6 0 0 1 2.3 0l.3.3a1.6 1.6 0 0 1 0 2.3l-8.4 8.4L4 16Z",
  target: "M10 15a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0-10V2m0 16v-3m5-5h3M2 10h3",
};

/** Simple line icons, drawn in the color of the text around them. */
export function Icon({ name, className = "size-5" }: { name: keyof typeof paths; className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 20 20"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 fill-none stroke-current stroke-2 ${className}`}
    >
      <path d={paths[name]} />
    </svg>
  );
}
