import { SourceLink } from "@/components/source-link";
import type { BuildingPhoto } from "@/photos/types";

type Props = { photo: BuildingPhoto; address: string; onLoad?: () => void };

/** The photo with its year and the credit its licence asks for. */
export function PhotoFigure({ photo, address, onLoad }: Props) {
  return (
    <figure>
      {/* Photos come ready-made from their own servers, in the right size. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={photo.src}
        alt={`${address} in ${photo.takenOn.slice(0, 4)}`}
        onLoad={onLoad}
        className="aspect-3/2 w-full rounded-xl bg-line object-cover"
      />
      <figcaption className="mt-1.5 text-fine text-quiet">
        This address in {photo.takenOn.slice(0, 4)}. <SourceLink href={photo.pageUrl}>{photo.credit}</SourceLink>,{" "}
        {photo.licence}
      </figcaption>
    </figure>
  );
}
