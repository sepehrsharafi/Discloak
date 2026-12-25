import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import type { ReactElement } from "react";
import sharp from "sharp";
import type { Story } from "@/features/start/stories";
import type { SizeUnit } from "@/lib/size";
import { site } from "@/site.config";

export const shareImageSize = { width: 1200, height: 630 };

const { width: WIDTH, height: HEIGHT } = shareImageSize;
const COBALT = "#2a31ff";
const PINK = "#ff2478";
const INK = "#0c0d2b";
const QUIET = "#575a7b";
const TALLEST_TOWER = 400;
/** A page can change with every sync, so nobody should keep its image forever. */
const caching = { "cache-control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800" };

const font = () => readFile(path.join(process.cwd(), "assets/google-sans-flex/600.woff"));

const render = async (image: ReactElement) =>
  new ImageResponse(image, {
    ...shareImageSize,
    headers: caching,
    fonts: [{ name: "Google Sans Flex", data: await font(), weight: 600 }],
  });

const toUrl = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;

/** The names of a joined neighborhood can fill three lines. */
const headlineSize = (text: string) => (text.length <= 50 ? 72 : text.length <= 80 ? 58 : 46);

// The image renderer knows inline styles only, and wants "flex" on every box.

const Brand = () => (
  <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 34 }}>
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 40, height: 40, borderRadius: 20, background: "#fff" }}>
      <div style={{ display: "flex", width: 17, height: 17, borderRadius: 9, background: PINK }} />
    </div>
    {site.name}
  </div>
);

/** One line per floor. Where only the homes are known, windows that promise no height. The same as in skyline.tsx. */
function tower(width: number, height: number, size: number, unit: SizeUnit) {
  const line = (x: number, y: number, w: number, h: number) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${COBALT}"/>`;
  const steps = (length: number, step: number) => Array.from({ length: Math.ceil(length / step) }, (_, index) => index * step);
  const lines =
    unit === "floors"
      ? steps(height, height / size).map((y) => line(0, y, width, Math.min(2, height / size / 3)))
      : [...steps(height, 15).map((y) => line(0, height - y - 15, width, 4)), ...steps(width, 15).slice(1).map((x) => line(x - 4, 0, 4, height))];
  return toUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#fff"/>${lines.join("")}</svg>`);
}

type TowersImage = {
  /** A line above the headline, such as the city. */
  context?: string;
  headline: string;
  /** The one thing to know, below the headline. */
  note?: string;
  sizes?: number[];
  unit?: SizeUnit;
  /** Whether the first tower is what the page is about. */
  subject?: boolean;
};

/** A headline beside a few towers. */
export function shareImage({ context, headline, note, sizes = [], unit = "floors", subject = true }: TowersImage) {
  const biggest = Math.max(10, ...sizes);
  return render(
    <div style={{ display: "flex", width: "100%", height: "100%", background: COBALT, color: "#fff", padding: "0 64px", letterSpacing: "-0.035em" }}>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: sizes.length === 0 ? 1000 : subject ? 680 : 560, padding: "56px 0" }}>
        <Brand />
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          {context && <div style={{ display: "flex", fontSize: 32, opacity: 0.8 }}>{context}</div>}
          <div style={{ display: "flex", fontSize: headlineSize(headline), lineHeight: 1.02 }}>{headline}</div>
          {note && (
            <div style={{ display: "flex", alignSelf: "flex-start", marginTop: 8, padding: "12px 24px", borderRadius: 32, background: "#fff", color: INK, fontSize: 28, letterSpacing: "-0.02em" }}>
              {note}
            </div>
          )}
        </div>
      </div>
      <div style={{ display: "flex", flex: 1, alignItems: "flex-end", justifyContent: "flex-end", gap: 14 }}>
        {sizes.map((size, index) => {
          const main = subject && index === 0;
          const width = main ? 150 : subject ? 56 : 86;
          const height = Math.max(10, Math.round((size / biggest) * TALLEST_TOWER));
          return (
            <div key={index} style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
              <div style={{ display: "flex", fontSize: main ? 56 : 26, marginBottom: main ? 0 : 10 }}>{size.toLocaleString("en-US")}</div>
              {(main || (!subject && index === 0)) && (
                <div style={{ display: "flex", fontSize: main ? 26 : 22, marginTop: main ? 0 : -10, marginBottom: 12 }}>{size === 1 ? unit.slice(0, -1) : unit}</div>
              )}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img alt="" src={tower(width, height, size, unit)} width={width} height={height} style={{ opacity: subject && !main ? 0.65 : 1 }} />
            </div>
          );
        })}
      </div>
    </div>,
  );
}

/** How much of the width of the photo the image shows, and where in it the site should be. */
const CLOSENESS = 0.62;
const SPOT = { x: 0.78, y: 0.68 };

const clamp = (value: number, most: number) => Math.min(Math.max(value, 0), most);

/** A real building site from the start screen, seen from the air, with its sign on it. */
export async function photoShareImage({ headline, story, credit }: { headline: string; story: Story; credit?: string }) {
  const photo = sharp(await readFile(path.join(process.cwd(), "public", `${story.photos}-now.avif`)));
  const { width: across, height: down } = await photo.metadata();
  const corners = story.lot.flat();
  const middle = (axis: 0 | 1) => (Math.min(...corners.map((corner) => corner[axis])) + Math.max(...corners.map((corner) => corner[axis]))) / 2;
  const width = Math.round(across * CLOSENESS);
  const height = Math.round((width * HEIGHT) / WIDTH);
  const left = Math.round(clamp(middle(0) * across - SPOT.x * width, across - width));
  const top = Math.round(clamp(middle(1) * down - SPOT.y * height, down - height));

  const onImage = ([x, y]: number[]) => [((x * across - left) / width) * WIDTH, ((y * down - top) / height) * HEIGHT];
  const lot = story.lot.map((ring) => `M${ring.map((corner) => onImage(corner).map(Math.round).join(" ")).join("L")}Z`).join("");
  const [x] = onImage([middle(0), middle(1)]);
  const roof = Math.min(...corners.map((corner) => onImage(corner)[1]));

  const { place, floors, owner } = story;
  const CARD = 370;
  const words = await render(
    <div style={{ display: "flex", width: "100%", height: "100%", color: "#fff", letterSpacing: "-0.035em" }}>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 700, padding: "56px 0 56px 64px" }}>
        <Brand />
        <div style={{ display: "flex", fontSize: 72, lineHeight: 1.02 }}>{headline}</div>
      </div>
      <div style={{ display: "flex", position: "absolute", left: Math.round(x) - 1, bottom: Math.round(HEIGHT - roof), width: 2, height: 44, background: "#fff" }} />
      <div
        style={{
          display: "flex", flexDirection: "column", position: "absolute", width: CARD,
          left: clamp(x - CARD / 2, WIDTH - CARD - 40), bottom: Math.round(HEIGHT - roof) + 44,
          padding: "22px 28px", borderRadius: 28, background: "#fff", color: INK, letterSpacing: "-0.02em",
        }}
      >
        <div style={{ display: "flex", fontSize: 46, lineHeight: 1.1, letterSpacing: "-0.035em" }}>{floors} floors</div>
        <div style={{ display: "flex", fontSize: 24, color: QUIET }}>coming to {place.label}</div>
        {owner && (
          <div style={{ display: "flex", flexDirection: "column", marginTop: 14, paddingTop: 14, borderTop: "2px solid #dfe1f2" }}>
            <div style={{ display: "flex", fontSize: 21, color: QUIET }}>Behind it</div>
            <div style={{ display: "flex", fontSize: 26, lineHeight: 1.15 }}>{owner}</div>
          </div>
        )}
      </div>
      {credit && <div style={{ display: "flex", position: "absolute", right: 20, bottom: 12, fontSize: 15, letterSpacing: 0, opacity: 0.8 }}>{credit}</div>}
    </div>,
  );

  const shade = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">
    <linearGradient id="shade"><stop stop-color="${INK}" stop-opacity=".88"/><stop offset=".45" stop-color="${INK}" stop-opacity=".62"/><stop offset="1" stop-color="${INK}" stop-opacity=".3"/></linearGradient>
    <rect width="100%" height="100%" fill="url(#shade)"/>
    <path d="${lot}" fill="#ffe21f" fill-opacity=".92" stroke="#fff" stroke-width="4" stroke-linejoin="round"/></svg>`;
  // A photo as PNG would weigh over a megabyte, and WhatsApp leaves out anything that heavy.
  const image = await photo
    .extract({ left, top, width, height })
    .resize(WIDTH, HEIGHT)
    .modulate({ saturation: 0.25 })
    .composite([{ input: Buffer.from(shade) }, { input: Buffer.from(await words.arrayBuffer()) }])
    .jpeg({ quality: 80, mozjpeg: true })
    .toBuffer();
  return new Response(new Uint8Array(image), { headers: { "content-type": "image/jpeg", ...caching } });
}
