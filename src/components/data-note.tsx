import type { City } from "@/cities/types";
import { fullDate, isRawRecord } from "@/lib/describe";
import { SourceLink } from "./source-link";

type Props = {
  city: City;
  syncedAt: string;
  /** The public record of the one project this is about. */
  record?: string;
};

/** Where the facts come from, what they are not, and how old they are. */
export function DataNote({ city, syncedAt, record }: Props) {
  return (
    <footer className="space-y-1 text-small text-quiet">
      {city.note && <p>{city.note}</p>}
      <p>
        <SourceLink href={city.dataCredit.href}>{city.dataCredit.label}</SourceLink>, last updated{" "}
        {fullDate(syncedAt, city.timeZone)}. {record && (
          <SourceLink href={record}>See the record for this project{isRawRecord(record) && " (raw data)"}</SourceLink>
        )}
      </p>
      {city.addressCredit && <p>{city.addressCredit}</p>}
    </footer>
  );
}
