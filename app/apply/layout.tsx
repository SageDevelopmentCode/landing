import type { Metadata } from "next";
import { APPLY_SHARE, shareMetadata } from "@/app/lib/share-metadata";

export const metadata: Metadata = {
  title: "Apply - Sage Field | School Year & Homeschool Programs",
  description:
    "Apply to Sage Field Private School's School Year 2026–2027 or Homeschool Drop-In program. An outdoor-based private microschool for children ages 4-11 in Round Rock, Texas. Small groups, hands-on learning, and a structured drop-off program.",
  keywords: [
    "apply to private school Round Rock",
    "microschool application Texas",
    "enroll in Sage Field",
    "homeschool drop-in program Round Rock",
    "school year 2026 enrollment",
    "alternative school admissions",
    "nature-based school application",
    "outdoor-based school application",
  ],
  ...shareMetadata(APPLY_SHARE),
};

export default function ApplyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
