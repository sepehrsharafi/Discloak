import Link from "next/link";
import { cities } from "@/cities";
import { SourceLink } from "@/components/source-link";
import { PageSection, PageShell, Text } from "@/features/pages/page-shell";
import { pageThings, StructuredData } from "@/features/pages/structured-data";
import { citiesWith, WorldSkyline } from "@/features/pages/world";
import { pageMetadata } from "@/lib/page-metadata";
import { joinList } from "@/lib/text";
import { site } from "@/site.config";

export const ensureStatic = "navigation";
export const instant = false;

const question = `What is ${site.name}?`;
const answer = `${site.name} shows what's being built around any address in ${cities.length} cities, and who's behind it. Type an address and see every new building, conversion and demolition nearby, from official open records.`;
const path = "/about";

export const metadata = pageMetadata({ title: question, description: answer, path, alt: `${site.name}: ${site.tagline}` });

/** Plain sentences that still make sense when someone quotes only one of them. */
const questions = [
  {
    question: "How do I find out what's being built near me?",
    answer: `Type your address on the start screen of ${site.name}. The map shows every new building, conversion and demolition around it that is proposed, approved or on its way, with floors, homes and stage where the city records them.`,
  },
  {
    question: "Where does the information come from?",
    answer: "From the open records that cities and governments publish themselves, mostly building permits and planning applications. Every project page links to its source and says when it was last updated.",
  },
  {
    question: "How up to date is it?",
    answer: `${site.name} collects the records of every city again about every two days. How new they are then depends on how fast the city itself publishes them.`,
  },
  {
    question: "Will everything on the map really be built?",
    answer: "No. A proposed building can still change or be turned down, and an approved one can be put on hold. That is why every project shows its stage.",
  },
  {
    question: "How can I see who is behind a building?",
    answer: `Open a project or an address, and ${site.name} looks up who owns the land. This works where ownership is public: ${joinList(citiesWith("owners"))}. Private people are never named, only companies and public bodies.`,
  },
  {
    question: "Does it show lobbying?",
    answer: `Yes, in ${joinList(citiesWith("lobbying"))}. There, ${site.name} also shows who was paid to influence the city about an address, from the city's own lobbying register.`,
  },
  {
    question: "How does it know when a building will be finished?",
    answer: "It is an estimate. It shows how long similar buildings in the same city usually took from their approval to the end, and leaves it out where the records don't say enough.",
  },
];

export default function AboutPage() {
  return (
    <PageShell context="About" question={question} answer={answer} skyline={<WorldSkyline />}>
      <StructuredData
        things={[
          ...pageThings({ type: "AboutPage", name: question, description: answer, crumbs: [{ name: "About", path }], image: `${path}/opengraph-image` }),
          {
            "@type": "FAQPage",
            "@id": `${site.url}${path}#questions`,
            mainEntity: questions.map((one) => ({
              "@type": "Question",
              name: one.question,
              acceptedAnswer: { "@type": "Answer", text: one.answer },
            })),
          },
        ]}
      />
      {questions.map((one) => (
        <PageSection key={one.question} title={one.question}>
          <p className="max-w-2xl text-lead text-pretty">{one.answer}</p>
        </PageSection>
      ))}
      <PageSection title="The sources">
        <ul className="gap-x-6 space-y-2 sm:columns-2">
          {cities.map(({ id, name, dataCredit }) => (
            <li key={id} className="break-inside-avoid">
              <Link href={`/${id}`} className="font-semibold">
                {name}
              </Link>
              <span className="block text-small text-quiet">
                <SourceLink href={dataCredit.href}>{dataCredit.label}</SourceLink>
              </span>
            </li>
          ))}
        </ul>
      </PageSection>
      <PageSection title="Privacy and legal">
        <Text>
          <p>
            <Link href="/privacy">What {site.name} knows about you</Link>
          </p>
          <p>
            <Link href="/legal">Legal notice</Link>
          </p>
        </Text>
      </PageSection>
    </PageShell>
  );
}
