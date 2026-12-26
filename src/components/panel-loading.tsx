import { clsx } from "clsx";

const Block = ({ className }: { className: string }) => <div className={clsx("rounded-2xl bg-wash", className)} />;

/** The shape of what is about to fill the panel. */
export function PanelLoading({ label }: { label: string }) {
  return (
    <div role="status" className="animate-pulse space-y-5">
      <span className="sr-only">{label}</span>
      <Block className="h-16" />
      <Block className="h-11 rounded-full" />
      <div className="space-y-2">
        <Block className="h-22" />
        <Block className="h-22" />
        <Block className="h-22" />
      </div>
    </div>
  );
}
