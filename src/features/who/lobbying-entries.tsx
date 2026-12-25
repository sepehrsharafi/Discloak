import type { Lobbying } from "@/cities/types";
import { SelfCard } from "@/components/card";
import { Facts } from "@/components/facts";
import { SourceLink } from "@/components/source-link";
import { dollars, yearsText } from "@/lib/describe";
import { capitalize } from "@/lib/text";

/** One line per lobbying firm, with the rest a click away. */
export function LobbyingEntries({ entries }: { entries: Lobbying[] }) {
  if (entries.length === 0) return <p>No lobbying records name this address or company.</p>;
  return (
    <>
      <p>
        {entries.some((entry) => entry.totalPaid > 0)
          ? "Payments to lobbying firms, as reported to the city."
          : "Firms that lobbied for this address or company in recent years, as registered with the city."}
      </p>
      <ul className="mt-3 space-y-2">
        {entries.map((entry) => (
          <li key={`${entry.firm} ${entry.client}`}>
            <Entry entry={entry} />
          </li>
        ))}
      </ul>
    </>
  );
}

function Entry({ entry }: { entry: Lobbying }) {
  const { client, firm, years, totalPaid, about, officesContacted, sites, matchedBy, sourceUrl } = entry;
  // A payment is for everything in the same filings, not for this address alone.
  const when = yearsText(years) + (totalPaid > 0 && sites.length > 0 ? ", for this and other sites" : "");
  // Some organizations lobby for themselves, and some cities do not ask for amounts.
  let who = totalPaid > 0 ? `Paid to ${firm} by ${client}, ${when}` : `Lobbied for ${client}, ${when}`;
  if (!client) who = `Lobbied about this address, ${when}. The filings do not say for whom.`;
  else if (client === firm) who = `${totalPaid > 0 ? "Spent by" : "Lobbied by"} ${client} itself, ${when}`;
  return (
    <SelfCard
      summary={
        <>
          <span className="block font-semibold">{totalPaid > 0 ? dollars(totalPaid) : firm}</span>
          <span className="block text-small text-quiet">{who}</span>
        </>
      }
    >
      <Facts
        items={[
          ["About", capitalize(about)],
          ["Offices listed", officesContacted.length > 0 && <Lines key="offices" items={officesContacted} />],
          [totalPaid > 0 ? "Also covers" : "Also named", sites.length > 0 && <Lines key="sites" items={sites} />],
          ["By year", totalPaid > 0 && <Lines key="years" items={years.map((y) => `${y.year}: ${dollars(y.paid)}`)} />],
          ["Found by", matchedBy === "address" ? "Address" : "Company name"],
          ["Source", <SourceLink key="source" href={sourceUrl}>City lobbying filings</SourceLink>],
        ]}
      />
    </SelfCard>
  );
}

function Lines({ items }: { items: string[] }) {
  return (
    <ul>
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}
