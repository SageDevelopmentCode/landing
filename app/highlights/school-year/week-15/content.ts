/**
 * Copy and photos for School Year Week 15 (November 30–December 4, 2026).
 * Rendered by app/highlights/_shared/WeekHighlightsPage.
 */
import type { WeekHighlight } from "@/app/highlights/_shared/types";

const BASE = "/assets/highlights/school_week_fifteen";

const WEEK_IMAGES: { src: string; caption: string }[] = [
  {
    src: `${BASE}/7986BF28-E392-46AC-AAB0-3EE857729A28.JPG`,
    caption: "Field Friday — finished robot cars and switches at the picnic table",
  },
  {
    src: `${BASE}/BEF47D31-8453-4315-8E22-8D3E54933148.JPG`,
    caption: "Whole-school circle on a striped blanket under the oak",
  },
  {
    src: `${BASE}/7325EA5E-FAD2-4171-AFD8-A89EF6854442.JPG`,
    caption: "Upper elementary — spider-web plan for a four-paragraph Christmas gift essay",
  },
  {
    src: `${BASE}/0F44C651-E16E-4E5A-87C8-B7D05E47BCA2.JPG`,
    caption: "Field Friday — screwdriver and kit parts for a small robot build",
  },
  {
    src: `${BASE}/BE39C62A-D464-44F7-87B8-F5F7D80C6874.JPG`,
    caption: "Lower elementary — coloring Kenya pages while studying culture and traditions",
  },
  {
    src: `${BASE}/8ACC45A4-1888-40BD-B4B7-BB67A9DA1240.JPG`,
    caption: "Primary — color-by-shape practice with circles, triangles, and rectangles",
  },
  {
    src: `${BASE}/F1CAF6D7-34D6-4892-99D1-D5609BC69584.JPG`,
    caption: "Cooking — copying the broccoli cheddar soup recipe line by line",
  },
  {
    src: `${BASE}/3D79119E-2445-400B-BADA-62BA02AEA9EA.JPG`,
    caption: "Primary — holiday read-aloud on tree-stump seats",
  },
  {
    src: `${BASE}/2BD89991-6BCD-4A14-91A7-D2316057DE76.JPG`,
    caption: "Primary — 2D shape hunt sheets beside lunchboxes under the trees",
  },
  {
    src: `${BASE}/867AA584-6613-4042-B494-FFAE430D1CAE.JPG`,
    caption: "Primary — coloring shape pages together at the picnic table",
  },
  {
    src: `${BASE}/D2862256-6113-492F-BF92-0D920DD613A1.JPG`,
    caption: "Upper elementary — -y word parts on the whiteboard, from hazy to full of having",
  },
  {
    src: `${BASE}/31445EB3-0129-47C4-AA1E-5EA4F2DF63EE.JPG`,
    caption: "Readers — whales, graphs, and ladybugs spread across the research table",
  },
  {
    src: `${BASE}/8C242E91-29A7-499B-A16E-9A8BA5FA0172.JPG`,
    caption: "Primary — wooden number boards and colored rods matched by quantity",
  },
  {
    src: `${BASE}/AE53847B-7A90-41EB-98CC-68DB91193FD4.JPG`,
    caption: "Outdoor snack on a gingham blanket in the yard",
  },
  {
    src: `${BASE}/602C3741-EDD4-40F3-93FC-51EACA2233EF.JPG`,
    caption: "Yard time — greeting the white rooster in the field",
  },
  {
    src: `${BASE}/6A671C8E-98F5-4B7D-8D36-14D42531C9F3.JPG`,
    caption: "Recess — friends at the wooden fort, one in a Santa hat",
  },
];

const PRIMARY_HIGHLIGHTS = [
  {
    emoji: "🏙️",
    label: "Postponed Plans",
    desc: "Weather and the parade opened a talk about what postponed means",
  },
  {
    emoji: "🔷",
    label: "City Shapes",
    desc: "2D and 3D shapes spotted in New York architecture",
  },
  {
    emoji: "📦",
    label: "Classroom City",
    desc: "Cardboard and Creation Station materials became a shared city",
  },
  {
    emoji: "🍡",
    label: "Marshmallow Geometry",
    desc: "Toothpicks and marshmallows built sides, edges, and corners",
  },
];

const LOWER_ELEMENTARY_HIGHLIGHTS = [
  {
    emoji: "🪙",
    label: "Nickels & Dimes",
    desc: "Four coins, skip counting by fives and tens, and the cent symbol",
  },
  {
    emoji: "📚",
    label: "Fiction & Nonfiction",
    desc: "Sorted books and titles by what makes a story or a fact",
  },
  {
    emoji: "🔥",
    label: "Thermal Energy",
    desc: "A closed-hand M&M melt showed how body heat works",
  },
  {
    emoji: "🌍",
    label: "Kenya & Egypt",
    desc: "Culture study plus a tissue-paper piñata",
  },
];

const UPPER_ELEMENTARY_HIGHLIGHTS = [
  {
    emoji: "📏",
    label: "Customary Length",
    desc: "Inches, feet, and yards with rulers and conversion charts",
  },
  {
    emoji: "📐",
    label: "Angle Practice",
    desc: "Missing and total angle measurements kept going",
  },
  {
    emoji: "🔤",
    label: "Word Parts",
    desc: "-ly, -y, -bio, and -graphy in words they could explain",
  },
  {
    emoji: "✍️",
    label: "Gift Essays",
    desc: "A spider-web plan became a four-paragraph Christmas gift essay",
  },
];

export const WEEK: WeekHighlight = {
  program: "school-year",
  badge: "School Year 2026–27 · Week 15",
  title: "Week 15 Highlights",
  dates: "November 30–December 4, 2026",
  intro:
    "Week fifteen opened new units after Thanksgiving break. Primary kept building on New York City — postponed plans, weather, and 2D and 3D shapes — then started a cardboard city and marshmallow geometry. Lower elementary learned nickels and dimes, sorted fiction from nonfiction, tested thermal energy with an M&M lab, and traveled to Kenya and Egypt. Upper elementary measured customary length, practiced angles, worked word parts, and drafted four-paragraph gift essays. Field Friday was Robot Builders, and broccoli cheddar soup warmed the cooking table.",
  learned: {
    badge: "What We Learned",
    heading: "City Shapes, Coins & New Units",
    sub: "Primary, lower elementary, and upper elementary opened December units with geometry, money, measurement, and writing — then built robots on Field Friday.",
  },
  groups: [
    {
      title: "Primary",
      subtitle: "Pre-K & Kindergarten",
      emoji: "🌱",
      tint: "coral",
      items: PRIMARY_HIGHLIGHTS,
    },
    {
      title: "Lower Elementary",
      subtitle: "1st & 2nd Grade",
      emoji: "✨",
      tint: "sage",
      items: LOWER_ELEMENTARY_HIGHLIGHTS,
    },
    {
      title: "Upper Elementary",
      subtitle: "3rd & 4th Grade",
      emoji: "📐",
      tint: "sky",
      items: UPPER_ELEMENTARY_HIGHLIGHTS,
    },
  ],
  beyond: {
    label: "Beyond Academics",
    items: [
      {
        emoji: "🤖",
        title: "Field Friday: Robot Builders",
        desc: "Kits, tools, and patience turned into solar and battery robots to take home.",
      },
      {
        emoji: "🥦",
        title: "Broccoli Cheddar Soup",
        desc: "Chopped vegetables, shredded cheese, and a warm lunch from the pressure cooker.",
      },
      {
        emoji: "🎄",
        title: "Holiday Making",
        desc: "Clay snowmen, rope-cone trees, piñatas, and friendship bracelets.",
      },
    ],
  },
  photos: {
    badge: "Photo Highlights",
    heading: "Moments from the Week",
    hint: "Click any photo to open the full gallery.",
  },
  images: WEEK_IMAGES,
  carouselCount: 8,
  cta: {
    badge: "Join Us",
    heading: "Interested in Sage Field for your family?",
    body:
      "Enrollment is open for School Year 2026–2027. Come see the campus for yourself — we'd love to meet your family.",
    primary: { label: "Enroll Now →", href: "/apply?tab=school-year" },
    secondary: { label: "Tour the Campus", href: "/tour" },
  },
};
