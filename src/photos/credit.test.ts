import { expect, it } from "vitest";
import { authorName } from "./credit";

it("finds the name in what authors write about themselves", () => {
  expect(authorName('<a href="//commons.wikimedia.org/wiki/User:Jo">Jo Example</a> ( <a href="#">talk</a> )')).toBe("Jo Example");
  expect(authorName("No machine-readable author provided. Jo.example assumed (based on copyright claims).")).toBe("Jo.example");
  expect(authorName("The original uploader was Jo Example at French Wikipedia .")).toBe("Jo Example");
  expect(authorName("This illustration was made by Jo Example . Please credit this with : © Jo Example")).toBe("Jo Example");
  expect(authorName("Thank you to indicate this credit line next to the image in case of reuse: Credit: Jo - CC BY-SA")).toBe("Jo");
});

it("uses the credit an author asks for", () => {
  expect(authorName("Jo", "© Jo Example / Wikimedia Commons")).toBe("Jo Example");
});

it("never cuts a word in half or repeats itself", () => {
  expect(authorName("Unknown author<span>Unknown author</span>")).toBe("Unknown author");
  expect(authorName("Metropolitan Transportation Authority of the State of New York")).toBe(
    "Metropolitan Transportation Authority of the State of New York",
  );
  expect(authorName("Jo Example (if there is an issue with this image, contact me on my talk page, I will know about it faster)")).toBe("Jo Example");
  expect(authorName("One two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen")).toMatch(/ (?:twelve|thirteen|fourteen)…$/);
  expect(authorName()).toBe("Unknown author");
});
