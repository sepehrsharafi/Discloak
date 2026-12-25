import type { ProjectKind } from "@/cities/types";

/**
 * A shape for each kind, so color is never the only signal: solid is arriving,
 * hollow is leaving, half is changing.
 */
export function KindGlyph({ kind, className = "size-3" }: { kind: ProjectKind; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 20 20" className={className}>
      {kind === "new_building" && <circle cx="10" cy="10" r="9" className="fill-rise" />}
      {kind === "demolition" && (
        <circle cx="10" cy="10" r="7" strokeWidth="4" className="fill-surface stroke-orange" />
      )}
      {kind === "conversion" && (
        <>
          <circle cx="10" cy="10" r="8" strokeWidth="2" className="fill-surface stroke-rise" />
          <path d="M2 10a8 8 0 0 0 16 0Z" className="fill-rise" />
        </>
      )}
    </svg>
  );
}
