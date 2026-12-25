import { expect, it } from "vitest";
import { isRealPhoto } from "./real-photo";

it.each([
  "175 Park Avenue photomontage, Long Island City view.jpg",
  "One_Tower_rendering_2019.jpg",
  "City Hall postcard 1910.jpg",
  "Bank lobby.jpg",
  "Carte postale Rue de Rivoli.jpg",
])("%s is not a photo of the building", (file) => expect(isRealPhoto(file)).toBe(false));

it.each(["277parkave.jpg", "Lever House 390 Park Avenue.jpg", "Plantation House 2019.jpg", "Mapleton Hall.jpg"])(
  "%s is",
  (file) => expect(isRealPhoto(file)).toBe(true),
);

it.each(["C.P.R. station, Montreal, about 1901 (2865647038).jpg", "Stade.27.2.1926.hockey.jpg", "Sandycombe_Lodge_1814.jpg"])(
  "%s was taken long ago",
  (file) => expect(isRealPhoto(file)).toBe(false),
);

it.each(["Rebbe's_Tomb.JPG", "Baths_sign_2023.jpg", "Sculpture on 199 Church Street.jpg", "Staircase 67 Spencer Street.jpg"])(
  "%s shows only a part",
  (file) => expect(isRealPhoto(file)).toBe(false),
);

it("does not take the number of a photo for a year", () => {
  expect(isRealPhoto("Main Street IMG_1876.jpg")).toBe(true);
  expect(isRealPhoto("DSC_1945.jpg")).toBe(true);
  expect(isRealPhoto("1675 York Avenue at 88th Street.jpg")).toBe(true);
});

it("leaves out pictures whose photographer is not known", () => {
  expect(isRealPhoto("Theatre.jpg", "Unknown author")).toBe(false);
  expect(isRealPhoto("Theatre.jpg", "Jo Example")).toBe(true);
});
