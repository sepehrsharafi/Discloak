import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import type { SizeUnit } from "@/lib/size";
import { site } from "@/site.config";

export const shareImageSize = { width: 1200, height: 630 };

const COBALT = "#2a31ff";
const TALLEST_TOWER = 440;

/** A headline beside a few towers. The first tower is the subject. */
export async function shareImage(headline: string, sizes: number[] = [], unit: SizeUnit = "floors") {
  const biggest = Math.max(10, ...sizes);
  const font = await readFile(path.join(process.cwd(), "assets/google-sans-flex/600.woff"));

  // The image renderer knows inline styles only, and wants "flex" on every box.
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: COBALT, color: "#fff", padding: "0 64px", letterSpacing: "-0.035em" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: sizes.length ? 690 : 1000, padding: "56px 0" }}>
          <div style={{ display: "flex", fontSize: 30 }}>{site.name}</div>
          <div style={{ display: "flex", fontSize: headline.length > 50 ? 62 : 72, lineHeight: 1 }}>{headline}</div>
        </div>
        <div style={{ display: "flex", flex: 1, alignItems: "flex-end", justifyContent: "flex-end", gap: 14 }}>
          {sizes.map((size, index) => (
            <div key={index} style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
              <div style={{ display: "flex", fontSize: index ? 26 : 52, marginBottom: index ? 10 : 0 }}>{size.toLocaleString("en-US")}</div>
              {index === 0 && <div style={{ display: "flex", fontSize: 26, marginBottom: 12 }}>{size === 1 ? unit.slice(0, -1) : unit}</div>}
              <div
                style={{
                  display: "flex",
                  width: index ? 56 : 150,
                  height: Math.max(10, (size / biggest) * TALLEST_TOWER),
                  background: "#fff",
                  opacity: index ? 0.65 : 1,
                }}
              />
            </div>
          ))}
        </div>
      </div>
    ),
    { ...shareImageSize, fonts: [{ name: "Google Sans Flex", data: font, weight: 600 }] },
  );
}
