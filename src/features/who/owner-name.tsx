import type { Owner } from "@/cities/types";
import { Notice } from "@/components/notice";
import { SourceLink } from "@/components/source-link";
import type { Remote } from "@/lib/use-remote";

type Props = {
  owner: Remote<Owner | null>;
  hasLot: boolean;
};

export function OwnerName({ owner, hasLot }: Props) {
  const look = "font-display text-title text-balance wrap-anywhere";
  if (!hasLot) return <p className={look}>No owner record for this spot</p>;
  if (owner.status === "failed") {
    return (
      <Notice title="The owner records are not answering." action={{ label: "Try again", onClick: owner.retry }}>
        This is the city&apos;s own service. It usually comes back quickly.
      </Notice>
    );
  }
  if (owner.status !== "ready") return <div aria-busy className="h-14 animate-pulse rounded-2xl bg-wash" />;
  if (!owner.data) return <p className={look}>No owner on record</p>;
  if (owner.data.kind === "private") return <p className={look}>Privately owned</p>;
  return (
    <>
      <p className={look}>{owner.data.name}</p>
      <p className="mt-1 text-small text-quiet">
        {owner.data.kind === "public_body" ? "Public body" : "Company"}, from{" "}
        <SourceLink href={owner.data.sourceUrl}>public land records</SourceLink>
      </p>
    </>
  );
}
