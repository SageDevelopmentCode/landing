import { notFound } from "next/navigation";
import GardenRoot from "@/app/_garden/GardenRoot";
import { SHARE_CARDS } from "../cards";

/** One link-preview card at full size, for scripts/export-share-cards.mjs. Development only. */
export default async function Page({ params }: { params: Promise<{ card: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const entry = SHARE_CARDS[(await params).card];
  if (!entry) notFound();
  return (
    <GardenRoot>
      <main data-image={entry.share.image}>{entry.card}</main>
    </GardenRoot>
  );
}
