import Link from "next/link";
import { satelliteProvider } from "@/cities/aerial";
import { SourceLink } from "@/components/source-link";
import { PageSection, PageShell, Text } from "@/features/pages/page-shell";
import { pageThings, StructuredData } from "@/features/pages/structured-data";
import { pageMetadata } from "@/lib/page-metadata";
import { site } from "@/site.config";

export const ensureStatic = "navigation";

const question = `Who runs ${site.name}?`;
const answer = `The person behind ${site.name} stays anonymous. It is not an official service of any city or government.`;
const path = "/legal";
const image = "/about/opengraph-image";

export const metadata = pageMetadata({ title: question, description: answer, path, alt: `What is ${site.name}?`, image });

export default function LegalPage() {
  return (
    <PageShell context="Legal notice" question={question} answer={answer}>
      <StructuredData things={pageThings({ name: question, description: answer, crumbs: [{ name: "Legal notice", path }], image })} />
      <PageSection title="What the records can't promise">
        <Text>
          <p>
            Everything about buildings comes from open records that cities and governments publish. Those can be wrong, late or
            incomplete, and a plan can still change. We take care, but we can&apos;t guarantee that everything here is right.
          </p>
          <p>
            Please ask the city before you decide anything important, such as buying a home. Nothing here is legal, financial
            or planning advice.
          </p>
          <p>
            Found a mistake in a record? The city that published it can correct it. Every project page links to its source.
          </p>
        </Text>
      </PageSection>
      <PageSection title="Whose data and photos these are">
        <Text>
          <p>
            <strong className="font-semibold">Projects:</strong> the open records of each city. <Link href="/about">All sources</Link>
          </p>
          <p>
            <strong className="font-semibold">Map:</strong> <SourceLink href="https://openfreemap.org">OpenFreeMap</SourceLink>,{" "}
            <SourceLink href="https://openmaptiles.org">© OpenMapTiles</SourceLink>, data from{" "}
            <SourceLink href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</SourceLink>
          </p>
          <p>
            <strong className="font-semibold">Photos from the air:</strong> the cities and states that publish them, named on the
            map and the project pages{satelliteProvider && `, and ${satelliteProvider} for satellite photos`}
          </p>
          <p>
            <strong className="font-semibold">Photos of buildings:</strong> Wikimedia Commons and Panoramax, with the author and
            the licence next to each one
          </p>
        </Text>
      </PageSection>
      <PageSection title="Links to other sites">
        <Text>
          <p>Many links lead to city records and other sites. Whoever runs those is responsible for what they say.</p>
        </Text>
      </PageSection>
    </PageShell>
  );
}
