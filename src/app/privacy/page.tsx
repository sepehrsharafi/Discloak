import { satelliteProvider } from "@/cities/aerial";
import { PageSection, PageShell, Text } from "@/features/pages/page-shell";
import { pageThings, StructuredData } from "@/features/pages/structured-data";
import { pageMetadata } from "@/lib/page-metadata";
import { site } from "@/site.config";

export const ensureStatic = "navigation";

/** Has to change together with the text. */
const LAST_CHANGED = "December 26, 2026";

const question = `What does ${site.name} know about you?`;
const answer = "Very little. There are no accounts, no cookies, no ads and no tracking.";
const path = "/privacy";
const image = "/about/opengraph-image";

export const metadata = pageMetadata({ title: question, description: answer, path, alt: `What is ${site.name}?`, image });

export default function PrivacyPage() {
  return (
    <PageShell context="Privacy" question={question} answer={answer}>
      <StructuredData things={pageThings({ name: question, description: answer, crumbs: [{ name: "Privacy", path }], image })} />
      <PageSection title="What we don't do">
        <Text>
          <p>
            We don&apos;t save anything in your browser, we don&apos;t count or follow visitors, and we don&apos;t ask for your
            location. We never sell data.
          </p>
        </Text>
      </PageSection>
      <PageSection title="When you open a page">
        <Text>
          <p>
            Our host Vercel receives your IP address, the kind of browser you use, the time, and the page you asked for. On the
            map, that includes the address you are looking at. Without this, no page could reach you, and it helps to fend off
            attacks. Vercel keeps such records for a limited time. We don&apos;t use them to find out who you are.
          </p>
          <p>Vercel is an American company, so this can happen in the United States. Our database, at Neon, only holds public records.</p>
        </Text>
      </PageSection>
      <PageSection title="When you search an address">
        <Text>
          <p>
            What you type goes to our server. It asks the address service of the city or country, the U.S. Census Bureau, or
            Photon, a search for OpenStreetMap. They see our server and not you.
          </p>
          <p>Answers can stay on our server for a while, so the next search is faster. Who asked is not saved with them.</p>
        </Text>
      </PageSection>
      <PageSection title="When you look at the map and photos">
        <Text>
          <p>
            Your browser loads these straight from whoever provides them. They receive your IP address and see which part of the
            map or which photo you look at:
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li>OpenFreeMap, for the map</li>
            <li>the city, state or country, for photos from the air</li>
            {satelliteProvider && <li>{satelliteProvider}, for satellite photos</li>}
            <li>Wikimedia Commons, for photos of buildings</li>
          </ul>
          <p>Google only learns about you if you follow a link to Street View.</p>
        </Text>
      </PageSection>
      <PageSection title="If your name is in a record">
        <Text>
          <p>
            Records about land and lobbying are public, and some name people. We show companies and public bodies, and filter out
            private people before anything reaches the page. A filter can miss someone.
          </p>
          <p>
            To have a record corrected, ask the city or government that published it. Ours follows when we collect the records
            again.
          </p>
        </Text>
      </PageSection>
      <PageSection title="Your rights">
        <Text>
          <p>
            In the EU and the UK, the law lets you ask for the data about you, have it corrected or deleted, and object to its
            use. You can also complain to your data protection authority.
          </p>
          <p>
            The legal ground for all of this is our legitimate interest in a site that works and is safe, and in making public
            records easy to read (Article 6(1)(f) GDPR).
          </p>
          <p className="text-small text-quiet">Last changed on {LAST_CHANGED}.</p>
        </Text>
      </PageSection>
    </PageShell>
  );
}
