import type { Metadata } from "next";
import GardenRoot from "@/app/_garden/GardenRoot";
import TourPage from "./TourPage";
import { TOUR_SHARE, shareMetadata } from "@/app/lib/share-metadata";

export const metadata: Metadata = {
  title: TOUR_SHARE.title,
  description: TOUR_SHARE.description,
  ...shareMetadata(TOUR_SHARE),
};

export default function Page() {
  return (
    <GardenRoot>
      <TourPage />
    </GardenRoot>
  );
}
