import { Icon } from "./icon";

/** The one way back there is, always in the same place. */
export function BackButton({ children, onClick }: { children: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="-ml-1 flex max-w-full items-center gap-1 text-small font-semibold text-quiet transition-colors hover:text-ink"
    >
      <Icon name="back" className="size-4" />
      <span className="truncate">{children}</span>
    </button>
  );
}
