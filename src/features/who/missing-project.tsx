import { Notice } from "@/components/notice";
import { PanelLoading } from "@/features/explore/panel-loading";
import type { Remote } from "@/lib/use-remote";

type Props = {
  /** The list the project should be in. */
  nearby: Remote<unknown>;
  onBack: () => void;
};

/** In place of the owner while the project of a link is not there. Another building's owner would be wrong. */
export function MissingProject({ nearby, onBack }: Props) {
  if (nearby.status === "failed") {
    return (
      <Notice title="The project did not load." action={{ label: "Try again", onClick: nearby.retry }}>
        Your connection may have dropped for a moment.
      </Notice>
    );
  }
  if (nearby.status !== "ready") return <PanelLoading label="Loading the project" />;
  return (
    <Notice title="This project is no longer listed." action={{ label: "See what's changing here", onClick: onBack }}>
      It may have been finished or withdrawn.
    </Notice>
  );
}
