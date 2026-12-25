"use client";

import { motion, useMotionValue } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { defaultCity } from "@/cities";
import { aerialOf } from "@/cities/aerial";
import type { LatLon, LinkedBuilding, LinkedBuildings, Place } from "@/cities/types";
import { BackButton } from "@/components/back-button";
import { YouDot } from "@/components/you-dot";
import { Changes, type Found } from "@/features/changes/changes";
import { ProjectDetails } from "@/features/changes/project-details";
import { AerialPhotos } from "@/features/map/aerial-photos";
import { AreaOutline } from "@/features/map/area-outline";
import { BuildingPicker } from "@/features/map/building-picker";
import { aroundArea, aroundCircle, type Padding } from "@/features/map/camera";
import { DrawArea } from "@/features/map/draw-area";
import { useMapFailed } from "@/features/map/map-context";
import { MapFailed } from "@/features/map/map-failed";
import { Miss } from "@/features/map/miss";
import { Night } from "@/features/map/night";
import { ProjectMarks } from "@/features/map/project-marks";
import { Spot } from "@/features/map/spot";
import { TapAway } from "@/features/map/tap-away";
import { useInView } from "@/features/map/use-in-view";
import { StreetViewLink } from "@/features/photo/street-view-link";
import type { Point } from "@/features/start/guide";
import { AddressDetails } from "@/features/who/address-details";
import { AddressRow } from "@/features/who/address-row";
import { MissingProject } from "@/features/who/missing-project";
import { Who } from "@/features/who/who";
import { readArea, writeArea } from "@/lib/area";
import { isNextDoor } from "@/lib/geo";
import { useMedia, useWideScreen } from "@/lib/use-media";
import { useRemote } from "@/lib/use-remote";
import { site } from "@/site.config";
import { AddressSearch } from "./address-search";
import { CityPicker } from "./city-picker";
import { MapControls } from "./map-controls";
import { PanelLoading } from "./panel-loading";
import { Panel, sheetHeights, type SheetStop, useScreenHeight } from "./panel";
import { ProjectSheet, SHEET_SHARE } from "./project-sheet";
import { useClickedSpot } from "./use-clicked-spot";
import { useView } from "./use-view";

/** What a new address starts with. */
const freshView = { project: undefined, owner: undefined, area: undefined, kind: undefined, lights: false } as const;

type Props = {
  /** Where the pink dot left the start screen, while the map is still on its way. */
  departure: Point | null;
  /** Whether the start screen is still opening on top of the map. */
  opening: boolean;
  onArrive: () => void;
};

export function Block({ departure, opening, onArrive }: Props) {
  const router = useRouter();
  const wide = useWideScreen();
  /** Where the panel gets its full width. Matches Tailwind's `lg`. */
  const roomy = useMedia("(width >= 64rem)");
  const screenHeight = useScreenHeight();
  const { peek } = sheetHeights(screenHeight);
  const mapFailed = useMapFailed();
  const { view, update, close } = useView();
  const city = view?.city ?? defaultCity;
  const years = city.photoYears;
  const [landedAt, setLandedAt] = useState<LatLon | null>(null);
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const [stop, setStop] = useState<SheetStop>("peek");
  const [cameFrom, setCameFrom] = useState<string>();
  const [drawing, setDrawing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [pointedAt, setPointedAt] = useState<LinkedBuilding | null>(null);

  const place = view?.place;
  const [lat, lon] = [place?.lat, place?.lon];
  /** A spot someone clicked is there at once. Its address follows. */
  const unnamed = place?.label === "";
  const area = view?.area;
  const corners = useMemo(() => readArea(area ?? null), [area]);
  const nearbyUrl = place && !unnamed ? `/api/${city.id}/nearby?lat=${place.lat}&lon=${place.lon}` : null;
  /** Everything in the drawn area, or else around the address. */
  const found = useRemote<Found>(area ? `/api/${city.id}/area?corners=${area}` : nearbyUrl);

  const opened = found.status === "ready" ? found.data.projects.find((p) => p.id === view?.project) : undefined;
  /** The address that is open. None while the project of a link is not there, or it would be the wrong one. */
  const openAddress = view?.owner && place && !unnamed ? { ...place, address: place.label } : undefined;
  const subject = view?.project ? opened : openAddress;
  const linked = useRemote<LinkedBuildings | null>(
    view?.lights && subject?.lotId ? `/api/${city.id}/linked?lot=${subject.lotId}` : null,
  );

  const yearIndex = years.findIndex((photo) => photo.year === view?.year);
  const slider = yearIndex >= 0;
  const aerial = slider ? years : aerialOf(city);
  const satellite = Boolean(view?.satellite) && aerial.length > 0;
  const showsPhotos = slider || satellite;
  const position = useMotionValue(slider ? yearIndex : years.length - 1);

  // An open slider starts at the year in the address, also after going back to another city.
  useEffect(() => {
    if (slider) position.jump(yearIndex);
    // From then on it moves by itself, and the address follows.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [city, slider, position]);

  useEffect(() => {
    if (!view) router.replace("/");
  }, [view, router]);

  const land = useCallback(() => {
    if (lat !== undefined && lon !== undefined) setLandedAt({ lat, lon });
    onArrive();
  }, [lat, lon, onArrive]);

  const within = useMemo(
    // Whatever has no distance lies in the drawn area.
    () => (found.status === "ready" ? found.data.projects.filter((p) => (p.distance ?? 0) <= (view?.distance ?? 0)) : []),
    [found, view?.distance],
  );
  const shown = useMemo(() => {
    const ofKind = within.filter((project) => project.kind === view?.kind);
    return ofKind.length > 0 ? ofKind : within;
  }, [within, view?.kind]);

  const padding = useMemo(
    (): Padding =>
      wide
        ? { top: 40, right: 40, bottom: 120, left: roomy ? 488 : 400 }
        : { top: 72, right: 16, bottom: peek + 16, left: 16 },
    [wide, roomy, peek],
  );
  /** A phone has less room for the map while something is open. */
  const tighter = useMemo(
    (): Padding => (wide ? padding : { ...padding, bottom: Math.round(screenHeight * SHEET_SHARE) }),
    [wide, padding, screenHeight],
  );
  /** Whether something is open in a card on top of the map, as on a phone. */
  const isCovered = Boolean(subject) && !wide && !slider && !drawing;
  const sheetAway = slider || isCovered || drawing;

  const around = useMemo(
    () => aroundCircle({ lat: lat ?? 0, lon: lon ?? 0 }, view?.distance ?? 0),
    [lat, lon, view?.distance],
  );
  const home = useMemo(() => (corners ? aroundArea(corners) : around), [corners, around]);

  /** Makes another address the one to look at. */
  const goTo = useCallback(
    (next: Place) => {
      setPointedAt(null);
      setDrawing(false);
      update({ ...freshView, place: next });
    },
    [update],
  );
  const goToBuilding = useCallback(
    ({ address, ...building }: LinkedBuilding) => goTo({ ...building, label: address }),
    [goTo],
  );

  /** Whether the last address is one step back. It is not when a link leads straight to a spot without a name. */
  const canGoBack = useRef(false);
  const goToClicked = useCallback(
    (point: LatLon) => {
      if (!unnamed) canGoBack.current = true;
      goTo({ label: "", district: "", ...point });
    },
    [goTo, unnamed],
  );
  const missed = useClickedSpot(city.id, unnamed ? place : null, goTo, () => {
    // Back to the last address, which a click never replaces in the history.
    if (canGoBack.current) window.history.back();
    else router.replace("/");
  });

  const landed = Boolean(place && landedAt && isNextDoor(landedAt, place));
  // Any earlier, it would cut the flight short.
  useInView(landed && !slider ? subject : undefined, tighter);
  const night = landed && linked.status === "ready" ? (linked.data?.buildings ?? null) : null;
  useNightColors(Boolean(night));

  if (!view || !place) return null;

  const look = showsPhotos ? "photo" : "map";
  const hasOwners = city.supports.owners || city.supports.lobbying;

  function openProject(id: string) {
    setCameFrom(id);
    update({ project: id, owner: undefined, lights: false });
  }
  function openOwner() {
    setCameFrom(undefined);
    update({ owner: true });
  }
  function startDrawing() {
    setHighlighted(null);
    setDrawing(true);
  }
  function closeDetails() {
    setHighlighted(null);
    close();
  }

  const who = hasOwners && subject && (
    <Who
      city={city}
      subject={subject}
      lights={{ on: Boolean(night), progress }}
      onLights={(on) => {
        setProgress(0);
        setPointedAt(null);
        update({ lights: on, year: undefined });
      }}
      onPoint={setPointedAt}
      onGo={goToBuilding}
    />
  );
  let details = null;
  if (opened && found.status === "ready") {
    details = (
      <ProjectDetails
        key={opened.id}
        project={opened}
        asOf={found.data.syncedAt}
        onClose={closeDetails}
        backLabel={area ? "Back to your area" : "Back to overview"}
      >
        {who}
      </ProjectDetails>
    );
  } else if (subject) {
    details = (
      <AddressDetails key={place.label} city={city} place={place} onClose={closeDetails}>
        {who}
      </AddressDetails>
    );
  }

  const cityPicker = (
    <CityPicker
      value={city}
      // A new city has no searched address yet, so it opens where something is going on.
      onChange={(next) => {
        setDrawing(false);
        update({ ...freshView, city: next, place: next.examples[0], year: undefined });
      }}
      className={wide ? undefined : "h-12 pr-4 text-small whitespace-nowrap text-quiet"}
    />
  );
  const search = (
    <AddressSearch
      city={city}
      key={`${lat},${lon}`}
      floating={!wide}
      initialText={place.label}
      placeholder={unnamed ? "Finding the address…" : undefined}
      mark={<YouDot className={unnamed ? "animate-pulse" : undefined} />}
      onChoose={goTo}
      aside={wide ? undefined : cityPicker}
    />
  );
  const logo = (
    <Link href="/" className="font-display text-body md:text-lead">
      {site.name}
    </Link>
  );

  return (
    <>
      <AerialPhotos years={aerial} position={position} visible={opening || showsPhotos} sliding={slider} />
      <Spot
        place={place}
        distance={view.distance}
        padding={padding}
        landed={landed}
        dotOnItsWay={Boolean(departure)}
        searching={unnamed}
        look={night || area || drawing ? "none" : look}
        onArrive={land}
      />
      {landed && corners && (
        <AreaOutline
          corners={corners}
          home={home}
          before={around}
          padding={padding}
          look={night || drawing ? "none" : look}
        />
      )}
      {/* A drawn area stays until someone leaves it, and not because of a click on the map. */}
      {landed && !night && !slider && !isCovered && !area && <BuildingPicker city={city} onPick={goToClicked} />}
      {/* At night, a tap on the map picks one of the lights. */}
      {isCovered && !night && (
        <TapAway
          onTap={() => {
            closeDetails();
            // Whoever taps the map wants the map, not the list it came from.
            setStop("peek");
          }}
        />
      )}
      {missed && <Miss at={missed.at}>{missed.reason}</Miss>}
      {landed && !night && !slider && !drawing && (
        <ProjectMarks
          projects={shown}
          distance={view.distance}
          highlighted={highlighted ?? view.project ?? null}
          onHighlight={setHighlighted}
          onOpen={openProject}
        />
      )}
      {night && subject && (
        <Night
          origin={subject}
          buildings={night}
          padding={tighter}
          onProgress={setProgress}
          pointedAt={pointedAt}
          onPoint={setPointedAt}
          onGo={goToBuilding}
        />
      )}
      {departure && !mapFailed && <TravelingDot from={departure} padding={padding} />}
      {mapFailed && <MapFailed />}

      {drawing && (
        <DrawArea
          onDrawn={(drawn) => {
            setDrawing(false);
            setCameFrom(undefined);
            setHighlighted(null);
            setStop("peek");
            update({ ...freshView, area: writeArea(drawn) });
          }}
          onCancel={() => setDrawing(false)}
        />
      )}

      {!wide && !drawing && (
        <div className="fixed inset-x-3 top-[calc(0.75rem+env(safe-area-inset-top))] z-30">{search}</div>
      )}
      <ProjectSheet id={isCovered ? (opened?.id ?? place.label) : undefined} label={subject?.address} onClose={closeDetails}>
        {details}
      </ProjectSheet>

      <Panel
        away={sheetAway}
        takesFocus={Boolean(departure)}
        stop={stop}
        onStop={setStop}
        header={
          <>
            <div className="mb-3 flex items-center justify-between">
              {logo}
              {cityPicker}
            </div>
            {search}
          </>
        }
      >
        {unnamed ? (
          <PanelLoading label="Finding the address" />
        ) : view.project && !opened ? (
          <MissingProject nearby={found} onBack={closeDetails} />
        ) : wide && details ? (
          details
        ) : (
          // A phone shows the details in a card of their own, and keeps the overview for later.
          <div className="space-y-5">
            {area ? (
              <BackButton onClick={closeDetails}>{`Back to ${place.label}`}</BackButton>
            ) : hasOwners ? (
              <AddressRow city={city} place={place} onOpen={openOwner} />
            ) : (
              // Without owners the address has no details of its own to put this in.
              <StreetViewLink lat={place.lat} lon={place.lon} className="w-full" />
            )}
            <Changes
              city={city}
              found={found}
              within={within}
              shown={shown}
              view={view}
              cameFrom={wide ? cameFrom : undefined}
              highlighted={highlighted}
              onHighlight={setHighlighted}
              onOpen={openProject}
              onDistance={(distance) => update({ distance })}
              onKind={(kind) => update({ kind })}
              onDraw={startDrawing}
            />
            {/* On a phone the map has no room for it. */}
            {!wide && logo}
          </div>
        )}
      </Panel>

      {landed && !night && !drawing && (
        <MapControls
          city={city}
          place={place}
          home={home}
          homeLabel={area ? "your area" : place.label}
          padding={padding}
          satellite={satellite}
          onSatellite={(on) => update({ satellite: on })}
          slider={slider}
          position={position}
          onOpenSlider={() => {
            position.jump(0);
            update({ year: years[0].year });
          }}
          onCloseSlider={() => update({ year: undefined })}
          onYear={(year) => update({ year })}
          onDraw={startDrawing}
        />
      )}
    </>
  );
}

/** Turns the whole page dark, for as long as this screen is the one showing. */
function useNightColors(night: boolean) {
  useEffect(() => {
    if (!night) return;
    const root = document.documentElement;
    root.dataset.night = "";
    return () => {
      delete root.dataset.night;
    };
  }, [night]);
}

/** The dot that leaves the search field and leads the camera to its place on the map. */
function TravelingDot({ from, padding }: { from: Point; padding: Padding }) {
  const x = (padding.left + window.innerWidth - padding.right) / 2;
  const y = (padding.top + window.innerHeight - padding.bottom) / 2;
  return (
    <motion.div
      initial={{ x: from.x, y: from.y }}
      animate={{ x, y }}
      transition={{ type: "spring", visualDuration: 1.8, bounce: 0.1 }}
      className="pointer-events-none fixed top-0 left-0 z-30"
    >
      <YouDot className="size-5 -translate-1/2 ring-4 ring-white" />
    </motion.div>
  );
}
