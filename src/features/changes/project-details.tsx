"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import type { ListedProject } from "@/cities/types";
import { button } from "@/components/button";
import { Facts } from "@/components/facts";
import { KindGlyph } from "@/components/kind-glyph";
import { SourceLink } from "@/components/source-link";
import { Details } from "@/features/explore/details";
import { LivePhoto } from "@/features/photo/live-photo";
import { StreetViewLink } from "@/features/photo/street-view-link";
import { approvalLabel, finishRange, homesText, isRawRecord, kindLabels, monthAndYear, stageLabel } from "@/lib/describe";
import { sizeOf } from "@/lib/size";

type Props = {
  project: ListedProject;
  /** When the records were last updated. */
  asOf: string;
  onClose: () => void;
  /** Where closing leads. */
  backLabel: string;
  /** Who is behind it, where the city says so. */
  children?: ReactNode;
};

/** Everything about one project: beside the map, or on a phone in a card of its own. */
export function ProjectDetails({ project, asOf, onClose, backLabel, children }: Props) {
  const { city, address, lat, lon, kind, homes, distance, filedOn, permittedOn, pageSlug, sourceUrl } = project;
  const finish = finishRange(project, asOf);
  const size = sizeOf(project);

  return (
    <Details
      title={address}
      subtitle={
        <>
          <KindGlyph kind={kind} className="size-2.5 shrink-0" />
          {kindLabels[kind]}
          {distance !== undefined && `, ${distance} m away`}
        </>
      }
      onClose={onClose}
      backLabel={backLabel}
    >
      <div className="flex items-center gap-4 rounded-2xl bg-wash p-4">
        {size && (
          <p className="shrink-0">
            <span className="font-display text-title">{size.value}</span>{" "}
            <span className="text-small text-quiet">{size.unit}</span>
          </p>
        )}
        <p className="min-w-0 font-medium">
          {stageLabel(project)}
          {size?.unit.startsWith("floor") && homes ? <span className="block text-small text-quiet">{homesText(homes)}</span> : null}
        </p>
      </div>
      <LivePhoto city={city} address={address} lat={lat} lon={lon} />
      <StreetViewLink lat={lat} lon={lon} className="w-full" />
      <Facts
        items={[
          ["Filed", filedOn && monthAndYear(filedOn)],
          [approvalLabel(city), permittedOn && monthAndYear(permittedOn)],
          ["Usual finish", finish && `${finish.from} to ${finish.to}`],
          ["Source", <SourceLink key="source" href={sourceUrl}>{isRawRecord(sourceUrl) ? "City record (raw data)" : "City record"}</SourceLink>],
        ]}
      />
      {children}
      {pageSlug && (
        // Only one project is open at a time, so its page can be fetched ahead.
        <Link prefetch href={`/${city}/${pageSlug}`} className={button("secondary", "w-full")}>
          Full page
        </Link>
      )}
    </Details>
  );
}
