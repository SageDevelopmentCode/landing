import type { Metadata } from "next";
import GardenRoot from "@/app/_garden/GardenRoot";
import LinksPage from "./LinksPage";

export const metadata: Metadata = {
  title: "Links · Sage Field Private Microschool",
  description:
    "Apply, book a free tour or Shadow Day, see weekly highlights, and connect with Sage Field Private Microschool in Round Rock, TX.",
};

export default function Page() {
  return (
    <GardenRoot>
      <LinksPage />
    </GardenRoot>
  );
}
