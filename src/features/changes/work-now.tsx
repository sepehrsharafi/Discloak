"use client";

import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import type { City, LatLon, WorkWindow } from "@/cities/types";
import { SelfCard } from "@/components/card";
import { Facts } from "@/components/facts";
import { clockTime, dayName, isNormalWorkTime, nextDay, NORMAL_HOURS, wallClock } from "@/lib/clock";
import { distanceBetween } from "@/lib/geo";
import { unfold } from "@/lib/motion";
import { useRemote } from "@/lib/use-remote";

type Site = { address: string; windows: WorkWindow[]; until?: string };

function useWallClock(timeZone: string) {
  const [now, setNow] = useState(() => wallClock(timeZone));
  useEffect(() => {
    const timer = setInterval(() => setNow(wallClock(timeZone)), 20_000);
    return () => clearInterval(timer);
  }, [timeZone]);
  return now;
}

/** Windows arrive sorted by start. Several permits at one site often overlap, so those become one. */
export function groupBySite(windows: WorkWindow[], now: string) {
  const sites = new Map<string, Site>();
  for (const window of windows) {
    const site = sites.get(window.siteAddress) ?? { address: window.siteAddress, windows: [] };
    const last = site.windows.at(-1);
    if (last && window.startsAt <= last.endsAt) {
      if (window.endsAt > last.endsAt) site.windows[site.windows.length - 1] = { ...last, endsAt: window.endsAt };
    } else {
      site.windows.push(window);
    }
    sites.set(window.siteAddress, site);
  }
  return [...sites.values()].map((site) => {
    const current = site.windows.find((window) => window.startsAt <= now && window.endsAt > now);
    return current ? { ...site, until: clockTime(current.endsAt) } : site;
  });
}

/** One line per day, or per run of days with the same hours: "Monday to Friday", "18:00–22:00". */
export function hoursByDay(windows: WorkWindow[], now: string) {
  const days = new Map<string, string[]>();
  for (const { startsAt, endsAt } of windows) {
    if (endsAt <= now) continue;
    const day = startsAt.slice(0, 10);
    days.set(day, [...(days.get(day) ?? []), `${clockTime(startsAt)}–${clockTime(endsAt)}`]);
  }

  const runs: { first: string; last: string; hours: string }[] = [];
  for (const [day, times] of days) {
    const hours = times.join(", ");
    const run = runs.at(-1);
    if (run && run.hours === hours && nextDay(run.last) === day) run.last = day;
    else runs.push({ first: day, last: day, hours });
  }

  const nameOf = (day: string) => (day === now.slice(0, 10) ? "Today" : dayName(day));
  return runs.map(({ first, last, hours }): [string, string] => [
    first === last ? nameOf(first) : `${nameOf(first)} to ${nameOf(last)}`,
    hours,
  ]);
}

function answer(sites: Site[], now: string, cityName: string) {
  if (isNormalWorkTime(now)) {
    return `Yes, until ${NORMAL_HOURS.to}. It is ${clockTime(now)} in ${cityName} now.`;
  }
  const working = sites.filter((site) => site.until);
  if (working.length === 0) return "No permission found for the sites nearby right now.";
  if (working.length === 1) return `Yes, ${working[0].address} has permission until ${working[0].until}.`;
  return `Yes, ${working.length} sites nearby have permission right now.`;
}

type Props = { city: City; place: LatLon; distance: number };

/** Night and weekend work, always in the city's own time. */
export function WorkNow({ city, place, distance }: Props) {
  const now = useWallClock(city.timeZone);
  const remote = useRemote<WorkWindow[]>(`/api/${city.id}/work?lat=${place.lat}&lon=${place.lon}`);

  const sites = useMemo(() => {
    if (remote.status !== "ready") return [];
    return groupBySite(remote.data.filter((window) => distanceBetween(place, window) <= distance), now);
  }, [remote, place, distance, now]);

  if (remote.status === "failed") {
    return <p className="text-small text-quiet">The list of night and weekend permits is not answering right now.</p>;
  }
  if (remote.status !== "ready" || sites.length === 0) return null;

  return (
    // The answer comes later than the list below it, which makes room instead of jumping.
    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} transition={unfold} className="overflow-hidden">
      <SelfCard
        summary={
          <>
            <span className="block font-semibold">Can they work right now?</span>
            <span className="block text-small text-quiet">{answer(sites, now, city.name)}</span>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-small text-quiet">Extra night and weekend permission, next 7 days</p>
          {sites.map((site) => (
            <section key={site.address}>
              <h3 className="mb-1 font-semibold">{site.address}</h3>
              <Facts items={hoursByDay(site.windows, now)} />
            </section>
          ))}
        </div>
      </SelfCard>
    </motion.div>
  );
}
