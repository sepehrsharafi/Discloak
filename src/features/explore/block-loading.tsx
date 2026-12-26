import { site } from "@/site.config";
import { PanelLoading } from "@/components/panel-loading";

/** The search field and the panel before JavaScript runs. In the same places as in `Block`, so nothing jumps. */
export function BlockLoading() {
  return (
    <>
      <div className="fixed inset-x-3 top-[calc(0.75rem+env(safe-area-inset-top))] h-12 rounded-3xl bg-surface shadow-lg shadow-midnight/20 md:hidden" />
      <div className="fixed inset-x-0 bottom-0 h-49 overflow-hidden rounded-t-4xl bg-surface px-5 pt-9 shadow-2xl shadow-midnight/20 md:inset-x-auto md:inset-y-4 md:left-4 md:h-auto md:w-88 md:rounded-4xl md:px-6 md:pt-5 lg:w-108">
        <p className="font-display text-lead max-md:hidden">{site.name}</p>
        <div className="mt-3 mb-5 h-12 rounded-3xl bg-wash max-md:hidden" />
        <PanelLoading label="Loading the map" />
      </div>
    </>
  );
}
