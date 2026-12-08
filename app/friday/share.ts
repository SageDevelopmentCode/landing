import type { Share } from "@/app/lib/share-metadata";
import { FUN_FRIDAY_DROPIN_CENTS } from "@/shared/billing/school-year";
import { CRAFT_LIST, EVENT } from "./components/workshop/data";

/**
 * Link preview for this week's Field Friday. For a new theme, point the imports
 * at it and give `image` a new file name, then run `npm run og:export friday`.
 */
export const FRIDAY_SHARE: Share = {
  title: `${EVENT.title}: Field Friday, ${EVENT.shortDate} at Sage Field`,
  description: `Join us ${EVENT.weekdayDate} for ${CRAFT_LIST}. Ages ${EVENT.ages}, ${EVENT.dropOff} to ${EVENT.pickUp}, $${FUN_FRIDAY_DROPIN_CENTS / 100} per child. No enrollment required.`,
  path: "/friday",
  image: "/assets/og/friday-workshop.jpg",
  alt: `${EVENT.title}, Field Friday on ${EVENT.shortDate} at Sage Field`,
};
