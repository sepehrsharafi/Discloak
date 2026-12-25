/** A real photo of one exact building. */
export type BuildingPhoto = {
  src: string;
  /** "2018", or "2018-04-15" where the day is known. */
  takenOn: string;
  /** Who took it, and under which licence it may be shown. */
  credit: string;
  licence: string;
  /** Where the original and its full credit can be found. */
  pageUrl: string;
};
