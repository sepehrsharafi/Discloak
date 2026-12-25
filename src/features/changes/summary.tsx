import type { ListedProject, ProjectKind } from "@/cities/types";
import { RollingNumber } from "@/components/rolling-number";
import { biggestOf, sizeOf } from "@/lib/size";
import { joinList, plural } from "@/lib/text";

/** Closer than this, the project is the searched address itself. */
const RIGHT_HERE = 10;

type Props = {
  projects: ListedProject[];
  /** How far around the address they are. Missing in a drawn area. */
  distance?: number;
};

/** The one sentence that sums up the whole view. */
export function Summary({ projects, distance }: Props) {
  const fresh = projects.filter((project) => project.kind === "new_building");
  const single = fresh.length === 1;
  const biggest = biggestOf(fresh);
  const size = biggest && sizeOf({ [biggest.unit]: biggest.item[biggest.unit] });

  return (
    <p className="text-lead font-medium text-balance">
      {fresh.length === 0 ? (
        <>
          No new buildings are planned {distance === undefined ? "in this area" : `within ${distance} m`}, but there {projects.length === 1 ? "is" : "are"}{" "}
          {othersIn(projects)}.
        </>
      ) : (
        <>
          <RollingNumber value={fresh.length} /> new {single ? "building is" : "buildings are"} planned or under way{" "}
          {distance === undefined ? "in this area" : <>within <Meters value={distance} /></>}.
        </>
      )}
      {size && (
        <>
          {" "}
          {single ? "It" : "The biggest"} has <RollingNumber value={size.value} /> {size.unit}
          <Away distance={biggest.item.distance} />.
        </>
      )}
    </p>
  );
}

function Away({ distance }: { distance?: number }) {
  if (distance === undefined) return null;
  return distance <= RIGHT_HERE ? ", right here" : <>, <Meters value={distance} /> away</>;
}

function othersIn(projects: ListedProject[]) {
  const names: [ProjectKind, string][] = [["conversion", "major conversion"], ["demolition", "demolition"]];
  return joinList(
    names.flatMap(([kind, name]) => {
      const count = projects.filter((project) => project.kind === kind).length;
      return count ? plural(count, name) : [];
    }),
  );
}

/** The number and its unit never end up on different lines. */
function Meters({ value }: { value: number }) {
  return (
    <span className="whitespace-nowrap">
      <RollingNumber value={value} /> m
    </span>
  );
}
