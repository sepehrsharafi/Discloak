import { motion } from "motion/react";
import { Icon } from "@/components/icon";
import { easeGlide } from "@/lib/motion";
import type { Point } from "./guide";
import type { Story } from "./stories";

type Props = { story: Story; /** Whether to name the owner already. */ behind: boolean; at: Point; onOpen: () => void };

/** Stands on the building site like a sign, and leads to it on the map. */
export function StoryLabel({ story, behind, at, onOpen }: Props) {
  const { place, floors, owner } = story;
  return (
    <motion.div
      style={{ left: at.x, top: at.y }}
      className="absolute"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
    >
      <motion.span
        aria-hidden
        className="absolute bottom-0 left-0 h-3 w-px origin-bottom bg-white tall:h-14 md:tall:h-20"
        initial={{ scaleY: 0 }}
        animate={{ scaleY: 1 }}
        transition={{ duration: 0.5, ease: easeGlide }}
      />
      <motion.button
        type="button"
        aria-label={`${floors} floors are coming to ${place.label}, ${place.district}.${owner ? ` Behind it: ${owner}.` : ""} Show it on the map`}
        onClick={onOpen}
        initial={{ y: 12 }}
        animate={{ y: 0 }}
        transition={{ duration: 0.6, ease: easeGlide }}
        className="group absolute bottom-3 left-0 w-66 -translate-x-1/2 rounded-2xl bg-surface px-4 py-3 text-left text-ink shadow-2xl shadow-midnight/40 tall:bottom-14 md:tall:bottom-20"
      >
        <span className="flex items-center justify-between">
          <span className="font-display text-title">{floors} floors</span>
          <Icon name="go" className="size-4 text-quiet transition-transform duration-300 ease-glide group-hover:translate-x-1" />
        </span>
        <span className="block text-small font-medium text-quiet">
          <span className="block">coming to {place.label}</span>
          <span className="block">{place.district}</span>
        </span>
        <motion.span
          className="block overflow-hidden"
          initial={false}
          animate={behind && owner ? { height: "auto", opacity: 1 } : { height: 0, opacity: 0 }}
          transition={{ duration: 0.35, ease: easeGlide }}
        >
          <span className="mt-3 block border-t border-line pt-2.5">
            <span className="block text-small font-medium text-quiet">Behind it</span>
            <span className="mt-0.5 block font-semibold">{owner}</span>
          </span>
        </motion.span>
      </motion.button>
    </motion.div>
  );
}
