import Link from "next/link";
import { site } from "@/site.config";

/** The name, which leads back to the start screen. */
export const Logo = () => (
  <Link href="/" className="font-display text-body md:text-lead">
    {site.name}
  </Link>
);
