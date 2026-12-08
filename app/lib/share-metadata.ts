import type { Metadata } from "next";

/** What people see when a page's link is texted or posted. */
export type Share = {
  title: string;
  description: string;
  path: string;
  /** 1200×630 JPG made by `npm run og:export`. Rename it when the design changes: apps cache by URL. */
  image: string;
  alt: string;
};

export const HOME_SHARE: Share = {
  title: "Sage Field Private School: Outdoor-Based Microschool in Round Rock TX",
  description:
    "Sage Field Private School is an outdoor-based private microschool in Round Rock, Texas. We are a small-group, outdoor-centered education that fosters curiosity, confidence, and wisdom — a structured drop-off program without the rigidity of traditional school.",
  path: "/",
  image: "/assets/og/home.jpg",
  alt: "Welcome to Sage Field! A small, outdoor-focused private microschool in Round Rock, Texas.",
};

export const APPLY_SHARE: Share = {
  title: "Apply to Sage Field: School Year and Homeschool Drop-In",
  description:
    "Start your application to Sage Field in Round Rock, Texas. Enrolling now for School Year 2026–2027 and the Homeschool Drop-In Program, ages 4–11.",
  path: "/apply",
  image: "/assets/og/apply.jpg",
  alt: "Enroll Now to a Program! School Year 2026–2027 and Homeschool Drop-In at Sage Field.",
};

export const TOUR_SHARE: Share = {
  title: "Book a Private Tour of Sage Field in Round Rock, TX",
  description:
    "Join us for a private, 45-minute tour of our outdoor campus. Walk the space, meet Ms. Sabrina, and feel the Sage Field difference for yourself.",
  path: "/tour",
  image: "/assets/og/tour.jpg",
  alt: "See Where Your Child Will Thrive. Book a free, private, 45-minute tour of Sage Field.",
};

/** Canonical, Open Graph and Twitter tags for one page. */
export function shareMetadata({ title, description, path, image, alt }: Share) {
  return {
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: path,
      siteName: "Sage Field Private School",
      images: [{ url: image, width: 1200, height: 630, alt }],
      locale: "en_US",
      type: "website",
    },
    twitter: { card: "summary_large_image", title, description, images: [{ url: image, alt }] },
  } satisfies Metadata;
}
