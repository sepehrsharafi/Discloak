/** The motions everything shares, so the whole site has one feel. */

/** Panels, sheets and things that change shape. */
export const glide = { type: "spring", visualDuration: 0.35, bounce: 0.1 } as const;
/** Small things that answer a touch. */
export const snap = { type: "spring", visualDuration: 0.22, bounce: 0.15 } as const;

export const easeGlide = [0.22, 1, 0.36, 1] as const;
/** Every card opens and closes like this. */
export const unfold = { duration: 0.3, ease: easeGlide } as const;
