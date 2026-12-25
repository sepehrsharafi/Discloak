import { expect, it, vi } from "vitest";
import type { ProjectPage } from "@/cities/project-store";
import { pagesAnswer } from "./area-view";

vi.mock("@/cities/project-store", () => ({}));

const page = (address: string, homes: number) => ({ slug: address, main: { address, homes } }) as ProjectPage;
const pages = [page("1 Main Street", 4), page("2 Main Street", 10)];

it("adds up the homes when every building is known", () => {
  expect(pagesAnswer(pages, 2)).toBe("2 new buildings with 14 homes are planned or under way. The biggest has 10 homes, at 2 Main Street.");
});

it("counts buildings of unknown size, and does not pass a part off as the whole", () => {
  expect(pagesAnswer(pages, 7_249)).toBe("7,249 new buildings are planned or under way. The biggest known one has 10 homes, at 2 Main Street.");
});
