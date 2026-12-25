"use client";

import { useMotionValue } from "motion/react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { defaultCity } from "@/cities";
import { aerialOf } from "@/cities/aerial";
import type { LatLon, LinkedBuilding, LinkedBuildings, Place, ProjectKind } from "@/cities/types";
import { BackButton } from "@/components/back-button";
import { YouDot } from "@/components/you-dot";
import { Changes, type Found } from "@/features/changes/changes";
import { ProjectDetails } from "@/features/changes/project-details";
import { projectsHere } from "@/features/changes/projects-here";
import { AerialPhotos } from "@/features/map/aerial-photos";
import { AreaOutline } from "@/features/map/area-outline";
import { BuildingPicker } from "@/features/map/building-picker";
import { aroundArea, aroundCircle, type Padding } from "@/features/map/camera";
import { DrawArea } from "@/features/map/draw-area";
import { useMapFailed } from "@/features/map/map-context";
import { MapFailed } from "@/features/map/map-failed";
import { Miss } from "@/features/map/miss";
import { Night, useLightsReady } from "@/features/map/night";
import { ProjectMarks } from "@/features/map/project-marks";
import { Spot } from "@/features/map/spot";
import { TapAway } from "@/features/map/tap-away";
import { useInView } from "@/features/map/use-in-view";
import { AddressDetails } from "@/features/who/address-details";
import { MissingProject } from "@/features/who/missing-project";
import { PropertyRow } from "@/features/who/property-row";
import { Who } from "@/features/who/who";
import { readArea, writeArea } from "@/lib/area";
import { isNextDoor } from "@/lib/geo";
import { useWideScreen } from "@/lib/use-media";
import { useRemote } from "@/lib/use-remote";
import { AddressSearch } from "./address-search";
import { CityPicker } from "./city-picker";
import type { ScreenProps } from "./explorer";
import { Logo } from "./logo";
import { MapControls } from "./map-controls";
import { PanelLoading } from "./panel-loading";
import { Panel, type SheetStop, TopBar, useScreenHeight } from "./panel";
import { ProjectSheet, SHEET_SHARE } from "./project-sheet";
import { useClickedSpot } from "./use-clicked-spot";
import { useMapPadding } from "./use-map-padding";
import { useView } from "./use-view";
import type { Distance } from "./view-state";

/** What a new address starts with. */
const freshView = { project: undefined, owner: undefined, area: undefined, kind: undefined, lights: false } as const;

/** One address, and what is going on around it. */
export function Block({ arrival, onDrawn, onArrive }: ScreenProps) {
  const router = useRouter();
  const wide = useWideScreen();
  const screenHeight = useScreenHeight();
  const padding = useMapPadding();
  const mapFailed = useMapFailed();
  const { view, update, close } = useView();
  const city = view?.city ?? defaultCity;
  const years = city.photoYears;
  const [landedAt, setLandedAt] = useState<LatLon | null>(null);
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const [stop, setStop] = useState<SheetStop>("peek");
  const [cameFrom, setCameFrom] = useState<string>();
  const [drawing, setDrawing] = useState(false);
  /** How many of the linked buildings are lit so far, from 0 to 1. It changes all the time, so only the counter follows it. */
  const progress = useMotionValue(0);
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

  /** What is planned at the address itself. It has a place of its own above the list of what is around. */
  const here = useMemo(
    () => (found.status === "ready" && place && !place.isStreet && !area ? projectsHere(place, found.data.projects) : []),
    [found, place, area],
  );
  const within = useMemo(
    // Whatever has no distance lies in the drawn area.
    () =>
      found.status === "ready"
        ? found.data.projects.filter((p) => (p.distance ?? 0) <= (view?.distance ?? 0) && !here.includes(p))
        : [],
    [found, view?.distance, here],
  );
  const shown = useMemo(() => {
    const ofKind = within.filter((project) => project.kind === view?.kind);
    return ofKind.length > 0 ? ofKind : within;
  }, [within, view?.kind]);
  const marked = useMemo(() => [...here, ...shown], [here, shown]);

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
  const openProject = useCallback(
    (id: string) => {
      setCameFrom(id);
      update({ project: id, owner: undefined, lights: false });
    },
    [update],
  );
  const startDrawing = useCallback(() => {
    setHighlighted(null);
    setDrawing(true);
  }, []);
  const setDistance = useCallback((distance: Distance) => update({ distance }), [update]);
  const setKind = useCallback((kind: ProjectKind | undefined) => update({ kind }), [update]);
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
  const isDark = useNightColors(Boolean(night));
  useLightsReady(landed && Boolean(subject?.lotId) && city.supports.owners);

  if (!view || !place) return null;

  const look = showsPhotos ? "photo" : "map";
  const hasOwners = city.supports.owners || city.supports.lobbying;

  function openOwner() {
    setCameFrom(undefined);
    update({ owner: true });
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
        progress.set(0);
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
        // The entrance of the searched address itself can be far from the middle of its lot.
        project={here.includes(opened) ? { ...opened, distance: undefined } : opened}
        asOf={found.data.syncedAt}
        onClose={closeDetails}
        backLabel={area ? "Back to your area" : "Back to overview"}
      >
        {who}
      </ProjectDetails>
    );
  } else if (subject) {
    details = (
      <AddressDetails
        key={place.label}
        city={city}
        place={place}
        isQuiet={found.status === "ready" && here.length === 0}
        onClose={closeDetails}
      >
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
      floating={!wide}
      initialText={place.label}
      placeholder={unnamed ? "Finding the address…" : undefined}
      mark={<YouDot className={unnamed ? "animate-pulse" : undefined} />}
      onChoose={goTo}
      aside={wide ? undefined : cityPicker}
    />
  );

  return (
    <>
      <AerialPhotos years={aerial} position={position} visible={showsPhotos} sliding={slider} />
      <Spot
        place={place}
        distance={view.distance}
        padding={padding}
        landed={landed}
        arrival={arrival}
        searching={unnamed}
        look={night || area || drawing ? "none" : look}
        onDrawn={onDrawn}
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
          projects={marked}
          distance={view.distance}
          highlighted={highlighted ?? view.project ?? null}
          onHighlight={setHighlighted}
          onOpen={openProject}
        />
      )}
      {night && isDark && subject && (
        <Night
          origin={subject}
          buildings={night}
          padding={tighter}
          progress={progress}
          pointedAt={pointedAt}
          onPoint={setPointedAt}
          onGo={goToBuilding}
        />
      )}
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
        <TopBar arrival={arrival}>{search}</TopBar>
      )}
      <ProjectSheet id={isCovered ? (opened?.id ?? place.label) : undefined} label={subject?.address} onClose={closeDetails}>
        {details}
      </ProjectSheet>

      <Panel
        away={sheetAway}
        arrival={arrival}
        stop={stop}
        onStop={setStop}
        details={details && { id: opened?.id ?? place.label, content: details }}
        header={
          <>
            <div className="mb-3 flex items-center justify-between">
              <Logo />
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
        ) : (
          <div className="space-y-5">
            {area ? (
              <BackButton onClick={closeDetails}>{`Back to ${place.label}`}</BackButton>
            ) : (
              !place.isStreet && (
                <PropertyRow
                  city={city}
                  place={place}
                  project={found.status === "ready" ? (here[0] ?? null) : undefined}
                  onOpen={here[0] ? () => openProject(here[0].id) : openOwner}
                />
              )
            )}
            <Changes
              city={city}
              found={found}
              within={within}
              isBusyHere={here.length > 0}
              shown={shown}
              distance={view.distance}
              area={area}
              kind={view.kind}
              cameFrom={wide && !details ? cameFrom : undefined}
              highlighted={highlighted}
              onHighlight={setHighlighted}
              onOpen={openProject}
              onDistance={setDistance}
              onKind={setKind}
              onDraw={startDrawing}
            />
            {/* On a phone the map has no room for it. */}
            {!wide && <Logo />}
          </div>
        )}
      </Panel>

      {landed && !night && !drawing && (
        <MapControls
          city={city}
          place={place}
          home={{ bounds: home, label: area ? "your area" : place.label }}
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

/**
 * Turns the whole page dark, for as long as this screen is the one showing.
 * Says when the fade has begun: the page stands still for a moment before that,
 * and nothing else should be moving by then.
 */
function useNightColors(night: boolean) {
  const [isDark, setIsDark] = useState(false);
  useEffect(() => {
    if (!night) return;
    let current = true;
    const turn = (dark: boolean) => fadeTo(() => document.documentElement.toggleAttribute("data-night", dark));
    turn(true).then(() => current && setIsDark(true));
    return () => {
      current = false;
      setIsDark(false);
      void turn(false);
    };
  }, [night]);
  return isDark;
}

/** The browser fades from a picture of the panels to the new ones, instead of coloring every element anew in each frame. */
async function fadeTo(change: () => void) {
  if (!document.startViewTransition) return change();
  // Without a fade, such as in a hidden tab, the change itself still happens.
  await document.startViewTransition(change).ready.catch(() => {});
}
