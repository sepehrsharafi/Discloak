import { cacheLife } from "next/cache";
import { cutView } from "@/photos/panorama";
import { downloadPanorama, isPanorama } from "@/photos/street-photos";
import { problem } from "../../lookup";

/** A view never changes once it exists, so nobody has to fetch it twice. */
const FOREVER = "public, max-age=31536000, immutable";

/** As text, since that is what the cache can hold. */
async function viewAsText(server: string, id: string, yaw: number) {
  "use cache";
  cacheLife("max");
  return (await cutView(await downloadPanorama(server, id), yaw)).toString("base64");
}

export async function GET(request: Request) {
  const search = new URL(request.url).searchParams;
  const [server, id, yaw] = [search.get("server") ?? "", search.get("id") ?? "", Number(search.get("yaw") ?? NaN)];
  if (!isPanorama(server, id) || !Number.isInteger(yaw) || yaw < 0 || yaw > 360) {
    return problem(400, "Missing or invalid parameters");
  }
  try {
    const view = Buffer.from(await viewAsText(server, id, yaw), "base64");
    return new Response(view, { headers: { "Content-Type": "image/jpeg", "Cache-Control": FOREVER } });
  } catch (error) {
    console.error(error);
    return problem(502, "The photo service is not answering");
  }
}
