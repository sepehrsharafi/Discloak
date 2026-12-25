import { type RefObject, useEffect, useRef, useState } from "react";
import type { Cloak } from "./cloak";
import type { Story } from "./stories";

/** First what is coming, then who is behind it. Nothing shows while one story makes room for the next. */
export type Beat = "none" | "coming" | "behind";

/** How long each part stays, in milliseconds. The first is quickly read, and the second leaves time for both. */
const STAYS = { coming: 1700, behind: 4400 };
/** By then everything about a story has come to rest, in milliseconds. */
const AT_REST = 1200;

type Options = {
  /** Those of the city someone picked. Another list starts from its beginning. */
  stories: Story[];
  cloak: RefObject<Cloak | null>;
  /** Changes with every new cloak, which knows nothing of the story yet. */
  losses: number;
  still: boolean;
  /** Set once someone is on the way to the map. */
  over: boolean;
  /** Called once the first story is there and nothing of it moves, or when it will not come. */
  onReady: () => void;
};

/** Tells the stories one after the other, until someone pauses them. Without movement, only the first one shows, with everything there is to it. */
export function useTelling({ stories, cloak, losses, still, over, onReady }: Options) {
  const [told, setTold] = useState({ stories, losses, index: 0 });
  const [beat, setBeat] = useState<Beat>("none");
  /** The server cannot know who prefers no movement, so there is nothing to pause until the first story is there. */
  const [started, setStarted] = useState(false);
  /** Nobody has decided yet while this is null. */
  const [chosen, setChosen] = useState<boolean | null>(null);
  const playing = chosen ?? !still;
  /** Someone has pressed pause. Without movement it is something else: then the first story shows as a whole. */
  const frozen = chosen === false;
  /** How long the current part still stays. */
  const left = useRef(0);
  const story = told.stories[told.index];

  if (told.stories !== stories || told.losses !== losses) {
    setTold({ stories, losses, index: told.stories === stories ? told.index : 0 });
    setBeat("none");
  }

  // Comes before the next one, because a new city shows itself in spite of a pause.
  useEffect(() => {
    if (frozen) cloak.current?.pause();
    else cloak.current?.resume();
  }, [cloak, frozen]);

  useEffect(() => {
    let gone = false;
    (cloak.current?.show(story) ?? Promise.reject(new Error("There is no cloak")))
      .then(() => {
        if (gone) return;
        setStarted(true);
        setBeat("coming");
      })
      // The page works without its stories.
      .catch(() => !gone && onReady());
    return () => {
      gone = true;
    };
  }, [cloak, losses, story, still, onReady]);

  // Whatever is heavy starts only now, or the first card would stutter in.
  useEffect(() => {
    if (beat !== (story.owner ? "behind" : "coming")) return;
    const timer = setTimeout(onReady, AT_REST);
    return () => clearTimeout(timer);
  }, [beat, story, onReady]);

  const nextIndex = (stories.indexOf(story) + 1) % stories.length;

  // One story ahead, so nobody waits for its photos, and never more than that.
  useEffect(() => {
    if (playing && beat === "coming") cloak.current?.prepare(stories[nextIndex]);
  }, [cloak, playing, beat, stories, nextIndex]);

  useEffect(() => {
    if (beat === "none") return;
    // Without an owner there is only a beginning, which gets the time of both.
    left.current = beat === "coming" && !story.owner ? STAYS.behind : STAYS[beat];
  }, [beat, story]);

  useEffect(() => {
    if (over || frozen || beat === "none") return;
    const next = () => {
      if (beat === "coming" && story.owner) setBeat("behind");
      else if (playing) {
        setBeat("none");
        setTold({ stories, losses, index: nextIndex });
      }
    };
    const since = performance.now();
    const timer = setTimeout(next, playing ? left.current : 0);
    return () => {
      clearTimeout(timer);
      // After a pause it goes on with what is left.
      left.current = Math.max(0, left.current - (performance.now() - since));
    };
  }, [beat, stories, losses, story, nextIndex, over, playing, frozen]);

  useEffect(() => {
    if (beat === "behind") cloak.current?.light();
  }, [cloak, beat]);

  return { story, beat, started, playing, setPlaying: setChosen };
}
