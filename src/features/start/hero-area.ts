/** The piece of the city in a photo, in pixels of the closest zoom it is taken from. */
export const PHOTO = { width: 3280, height: 2050 };
/** Where in it the building site is, as shares of the width and the height. The words need the room on its left. */
export const SITE_SPOT = { x: 0.66, y: 0.46 };
/** How much of the width a phone gets, around the site. It could not show more, and gets this much sharper. */
export const TALL_SHARE = 0.378;
export const TALL_START = SITE_SPOT.x - TALL_SHARE / 2;
