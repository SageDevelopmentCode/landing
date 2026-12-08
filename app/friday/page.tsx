import type { Metadata } from "next";
import GardenRoot from "@/app/_garden/GardenRoot";
import FridayPage from "./FridayPage";
import { shareMetadata } from "@/app/lib/share-metadata";
import { FRIDAY_SHARE } from "./share";

export const metadata: Metadata = {
  title: FRIDAY_SHARE.title,
  description: FRIDAY_SHARE.description,
  ...shareMetadata(FRIDAY_SHARE),
};

export default function Page() {
  return (
    <GardenRoot>
      <FridayPage />
    </GardenRoot>
  );
}
