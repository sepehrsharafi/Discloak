"use client";

import { useMotionValue, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { aerialCredit, aerialOf } from "@/cities/aerial";
import type { City, LatLon, Place, ProjectKind } from "@/cities/types";
import { Notice } from "@/components/notice";
import { YouDot } from "@/components/you-dot";
import { type Found, isTooMuch, onlyKind, ProjectOverview } from "@/features/changes/project-overview";
import { AerialPhotos } from "@/features/map/aerial-photos";
import { BuildingPicker } from "@/features/map/building-picker";
import { centeredOn, closeIn, prepare, settle, visibleCorners } from "@/features/map/camera";
import { useMap, useMapFailed } from "@/features/map/map-context";
import { Miss } from "@/features/map/miss";
import { Pin } from "@/features/map/pin";
import { ProjectMarks } from "@/features/map/project-marks";
import { boundsOf, readArea, roundOut, writeArea } from "@/lib/area";
import { contains } from "@/lib/geo";
import { useWideScreen } from "@/lib/use-media";
import { type Remote, useRemote } from "@/lib/use-remote";
import type { ScreenProps } from "./explorer";
import { type Arrival, NEIGHBORHOOD, OPENING_TIME, startOf } from "@/lib/journey";
import { Logo } from "./logo";
import { MapControls } from "./map-controls";
import { MapFrame } from "./map-frame";
import { useClickedSpot } from "./use-clicked-spot";
import { useMapPadding } from "./use-map-padding";
import { browseHref, viewHref } from "@/lib/view-state";

/** From farther away there are too many projects to show. */
const TOO_FAR = 13;

/** Back and forward work, because every step is a real address. */
const goTo = (href: string) => window.history.pushState(null, "", href);

/** Looking around in a city without an address: whatever part of it the map shows is what the panel is about. */
export function Browse({ city, arrival, onDrawn, onArrive }: ScreenProps & { city: City }) {
  const wide = useWideScreen();
  const padding = useMapPadding();
  const map = useMap();
  const mapFailed = useMapFailed();
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const [kind, setKind] = useState<ProjectKind>();
  const [satellite, setSatellite] = useState(false);
  const [slider, setSlider] = useState(false);
  const [clicked, setClicked] = useState<LatLon | null>(null);
  const position = useMotionValue(city.photoYears.length - 1);

  useCityInView(city, arrival, onDrawn, onArrive);
  const area = useVisibleArea(city, arrival);
  const found = useLatest(useProjectsIn(city, area), city);

  const projects = useMemo(() => (area && found.status === "ready" ? found.data.projects : []), [area, found]);
  const shown = useMemo(() => onlyKind(projects, kind), [projects, kind]);
  const closer = {
    label: "Zoom in",
    onClick: () => map?.easeTo({ zoom: Math.max(NEIGHBORHOOD, map.getZoom() + 1), ...settle }),
  };

  const open = useCallback((place: Place) => goTo(viewHref({ city, place })), [city]);
  const missed = useClickedSpot(city.id, clicked, open, () => setClicked(null));
  const openProject = useCallback(
    (id: string) => {
      const project = projects.find((candidate) => candidate.id === id);
      if (project) goTo(viewHref({ city, place: { ...project, label: project.address }, project: id }));
    },
    [city, projects],
  );

  const aerial = slider ? city.photoYears : aerialOf(city);
  const showsPhotos = slider || (satellite && aerial.length > 0);

  return (
    <>
      <AerialPhotos years={aerial} position={position} visible={showsPhotos} sliding={slider} />
      {!arrival && !slider && <BuildingPicker city={city} onPick={setClicked} />}
      {!arrival && !slider && (
        <ProjectMarks
          projects={shown}
          // There is no circle here, so they come one after the other.
          distance={1}
          highlighted={highlighted}
          onHighlight={setHighlighted}
          onOpen={openProject}
        />
      )}
      {clicked && <Searching at={clicked} />}
      {missed && <Miss at={missed.at}>{missed.reason}</Miss>}

      <MapFrame
        city={city}
        onCity={(next) => {
          setSlider(false);
          setClicked(null);
          goTo(browseHref(next));
        }}
        search={{ mark: <YouDot />, onChoose: open }}
        photoCredit={showsPhotos ? aerialCredit(city, slider) : undefined}
        arrival={arrival}
        away={slider}
      >
        <div className="space-y-5">
          {area ? (
            <ProjectOverview
              city={city}
              found={found}
              projects={projects}
              shown={shown}
              kind={kind}
              onKind={setKind}
              highlighted={highlighted}
              onHighlight={setHighlighted}
              onOpen={openProject}
              smaller={closer}
              empty={
                <Notice title="All quiet in this area.">
                  Nothing is being built, torn down or converted here right now. Move the map to look somewhere else.
                </Notice>
              }
            >
              <p className="text-quiet">Move the map to look around, or click a building to see what is going on next to it.</p>
            </ProjectOverview>
          ) : (
            <Notice title={`This is ${city.name} from far away.`} action={closer}>
              Move closer to see what is being built.
            </Notice>
          )}
          {!wide && <Logo />}
        </div>
      </MapFrame>

      {!arrival && !mapFailed && (
        <MapControls
          city={city}
          place={startOf(city)}
          padding={padding}
          satellite={showsPhotos}
          onSatellite={setSatellite}
          slider={slider}
          position={position}
          onSlider={setSlider}
        />
      )}
    </>
  );
}

/** Brings the map to the city: behind the start screen, at once on a first visit, or on a flight from another city. */
function useCityInView(city: City, arrival: Arrival, onDrawn: () => void, onArrive: () => void) {
  const map = useMap();
  const still = useReducedMotion() ?? false;
  const padding = useMapPadding();
  const shownCity = useRef<City>(null);

  const place = useEffectEvent(() => {
    if (!map) return;
    const start = startOf(city);
    const camera = centeredOn(start, NEIGHBORHOOD, padding);
    const cameFrom = shownCity.current;
    shownCity.current = city;
    if (arrival === "hidden") return prepare(map, camera, start, onDrawn);
    if (arrival === "opening") return closeIn(map, camera, start, still ? 0 : OPENING_TIME, onArrive);
    const { lat, lng: lon } = map.getCenter();
    // Whoever comes back from an address carries on where they were.
    if (cameFrom === city || (contains(city.bounds, { lat, lon }) && map.getZoom() >= TOO_FAR)) return;
    if (cameFrom) map.flyTo({ ...camera, duration: 2000 });
    else map.jumpTo(camera);
  });

  useEffect(() => {
    const move = place();
    return () => move?.unsubscribe();
  }, [map, city, arrival]);
}

/** The corners of the part of the map that nothing covers, once it has come to rest. Null from too far away. */
function useVisibleArea(city: City, arrival: Arrival) {
  const map = useMap();
  const padding = useMapPadding();
  const last = useRef<string | null>(null);
  return useSyncExternalStore(
    useCallback(
      (notify: () => void) => {
        const moves = map?.on("moveend", notify);
        return () => moves?.unsubscribe();
      },
      [map],
    ),
    () => {
      // On the way in, what will show can load ahead.
      if (!map || arrival) {
        const { center, zoom } = centeredOn(startOf(city), NEIGHBORHOOD, padding);
        const [lon, lat] = center as [number, number];
        return writeArea(visibleCorners({ lat, lon }, zoom!, padding));
      }
      // Asked again in the middle of a move, it stays with what it said before.
      if (map.isMoving()) return last.current;
      const { lat, lng: lon } = map.getCenter();
      last.current = map.getZoom() < TOO_FAR ? null : writeArea(visibleCorners({ lat, lon }, map.getZoom(), padding));
      return last.current;
    },
    () => null,
  );
}

/**
 * The projects in the part of the map that shows. Asks for a little more than
 * that, so a small move of the map has its answer already.
 */
function useProjectsIn(city: City, area: string | null): Remote<Found> {
  const corners = useMemo(() => readArea(area), [area]);
  const around = useRemote<Found>(corners && `/api/${city.id}/area?corners=${writeArea(roundOut(corners))}`);
  // What shows may still be few enough, when what lies around it is not.
  const isCrowded = around.status === "ready" && isTooMuch(around.data);
  const exact = useRemote<Found>(isCrowded ? `/api/${city.id}/area?corners=${area}` : null);
  const answer = isCrowded ? exact : around;
  const data = answer.status === "ready" ? answer.data : null;
  const inside = useMemo(() => {
    if (!data || !corners || isTooMuch(data)) return data;
    const bounds = boundsOf(corners);
    return { syncedAt: data.syncedAt, projects: data.projects.filter((project) => contains(bounds, project)) };
  }, [data, corners]);
  return inside ? { status: "ready", data: inside } : answer;
}

/** Keeps the last answer up while the next one loads, so the panel never blinks while someone moves the map. */
function useLatest(found: Remote<Found>, city: City): Remote<Found> {
  const [latest, setLatest] = useState<{ city: City; found: Remote<Found> } | null>(null);
  if (found.status === "ready" && (latest?.found.status !== "ready" || latest.found.data !== found.data)) {
    setLatest({ city, found });
  }
  return found.status === "loading" && latest?.city === city ? latest.found : found;
}

/** The dot on a building someone clicked, while its address is being looked up. */
function Searching({ at }: { at: LatLon }) {
  return (
    <Pin lat={at.lat} lon={at.lon} className="pointer-events-none z-4">
      <span aria-hidden className="absolute inset-0 rounded-full bg-pink motion-safe:animate-ping" />
      <YouDot className="relative size-5 ring-4 ring-white" />
      <span className="sr-only">Finding the address</span>
    </Pin>
  );
}
