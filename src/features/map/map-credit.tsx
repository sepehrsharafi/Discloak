const link = "underline-offset-2 hover:underline";

/** Who made the map, which their licences ask to say right on it. On a phone it stands above the closed sheet. */
export function MapCredit({ photos }: { /** Whose photos lie on it, if any. */ photos?: string }) {
  return (
    <p className="fixed right-1 bottom-50 z-1 max-w-[calc(100vw-0.5rem)] rounded-full bg-surface/75 px-2 text-fine text-ink md:bottom-1">
      {photos && `${photos} · `}
      <a href="https://openfreemap.org" target="_blank" rel="noreferrer" className={link}>
        OpenFreeMap
      </a>{" "}
      <a href="https://openmaptiles.org" target="_blank" rel="noreferrer" className={link}>
        © OpenMapTiles
      </a>{" "}
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className={link}>
        © OpenStreetMap
      </a>
    </p>
  );
}
