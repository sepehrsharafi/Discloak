import type { ComponentProps, ReactNode } from "react";
import type { City, ListedProject, ProjectKind } from "@/cities/types";
import { DataNote } from "@/components/data-note";
import { Notice } from "@/components/notice";
import { PanelLoading } from "@/components/panel-loading";
import type { Remote } from "@/lib/use-remote";
import { KindFilter } from "./kind-filter";
import { ProjectList } from "./project-list";

/** `total` is set for an area, and higher than what is listed when that is too much to show. */
export type Found = { syncedAt: string; projects: ListedProject[]; total?: number };

export const isTooMuch = ({ total = 0, projects }: Found) => total > projects.length;

/** Only this kind. One that is missing here shows everything instead of nothing. */
export function onlyKind(projects: ListedProject[], kind: ProjectKind | undefined) {
  const some = projects.filter((project) => project.kind === kind);
  return some.length > 0 ? some : projects;
}

type Props = Omit<ComponentProps<typeof ProjectList>, "projects"> & {
  city: City;
  found: Remote<Found>;
  /** Everything there is to list, and the part of it that shows. */
  projects: ListedProject[];
  shown: ListedProject[];
  kind?: ProjectKind;
  onKind: (kind: ProjectKind | undefined) => void;
  /** A way to a smaller area, for when there is too much in this one. */
  smaller: ComponentProps<typeof Notice>["action"];
  /** What to say when there is nothing. */
  empty: ReactNode;
  /** Stands between the counts and the list. */
  children?: ReactNode;
};

/** The projects in some part of a city, or what is keeping them. */
export function ProjectOverview({ city, found, projects, shown, kind, onKind, smaller, empty, children, ...list }: Props) {
  if (found.status === "failed") {
    return (
      <Notice title="The project list did not load." action={{ label: "Try again", onClick: found.retry }}>
        Your connection may have dropped for a moment.
      </Notice>
    );
  }
  if (found.status !== "ready") return <PanelLoading label="Loading what's changing" />;
  if (isTooMuch(found.data)) {
    return (
      <Notice title={`${found.data.total!.toLocaleString("en-US")} projects in this area.`} action={smaller}>
        That is too many to show at once.
      </Notice>
    );
  }
  if (projects.length === 0) return empty;
  return (
    <div className="space-y-5 motion-safe:animate-arrive">
      {/* The counts come first: they are the answer, and all a closed sheet has room for. */}
      <KindFilter projects={projects} value={kind} onChange={onKind} />
      {children}
      <ProjectList projects={shown} {...list} />
      <DataNote city={city} syncedAt={found.data.syncedAt} />
    </div>
  );
}
