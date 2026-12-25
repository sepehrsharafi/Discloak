import { Notice } from "@/components/notice";

/** In place of the map when it cannot start. The list beside it still works. */
export function MapFailed() {
  return (
    <div className="fixed inset-x-3 top-36 z-10 rounded-4xl bg-surface p-6 shadow-2xl shadow-midnight/20 md:top-4 md:right-4 md:left-100 lg:left-120">
      {/* Everything on this screen is in its address, so nothing gets lost. */}
      <Notice title="The map did not load." action={{ label: "Load again", onClick: () => window.location.reload() }}>
        Your connection may have dropped, or this browser cannot draw maps.
      </Notice>
    </div>
  );
}
