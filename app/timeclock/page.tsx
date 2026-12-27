import type { Metadata } from "next";
import PortalShell from "@/app/parent/_garden/PortalShell";
import TimeclockClient from "./TimeclockClient";

export const metadata: Metadata = {
  title: "Employee Time Clock - Sage Field",
  description: "Clock in and out to track your daily work time.",
  alternates: { canonical: "/timeclock" },
  robots: { index: false, follow: false },
};

// PortalShell, not GardenShell: a staff kiosk has no use for the site navbar,
// footer, enrollment popup or SMS button.
export default function TimeclockPage() {
  return (
    <PortalShell>
      <TimeclockClient />
    </PortalShell>
  );
}
