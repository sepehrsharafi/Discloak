import type { Lobbying } from "@/cities/types";
import type { Remote } from "@/lib/use-remote";
import { LobbyingEntries } from "./lobbying-entries";
import { Loading, NotAnswering, Section } from "./section";

type Props = { lobbying: Remote<Lobbying[]> };

export function LobbyingSection({ lobbying }: Props) {
  return (
    <Section title="Lobbying">
      <LobbyingAnswer lobbying={lobbying} />
    </Section>
  );
}

/** The entries, or what is keeping them. */
export function LobbyingAnswer({ lobbying }: Props) {
  if (lobbying.status === "failed") return <NotAnswering what="The lobbying records" onRetry={lobbying.retry} />;
  if (lobbying.status !== "ready") return <Loading />;
  return <LobbyingEntries entries={lobbying.data} />;
}
