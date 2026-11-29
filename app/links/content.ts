import { CONTACT, SOCIAL } from "@/app/_home/content";

/**
 * Copy for the /links (link-in-bio) page. Facts come from the program content
 * files (school year, homeschool, shadow, tour) and the home page CONTACT/SOCIAL;
 * update those first if a detail changes.
 */

export type LinkTint = "mint" | "butter" | "sky" | "peach" | "lav";

export type LinkItem = {
  emoji: string;
  title: string;
  subtitle: string;
  href: string;
};

export type LinkGroup = {
  id: string;
  label: string;
  emoji: string;
  pill: "sage" | "butter" | "sky" | "coral" | "lav";
  tint: LinkTint;
  links: LinkItem[];
};

export const HEADER = {
  name: "Sage Field Private",
  nameHighlight: "Microschool",
  subtitle: "Round Rock, TX · Ages 4–11",
  address: "2760 Gattis School Rd",
  mapsHref: CONTACT.mapsHref,
};

export const FEATURED = {
  apply: {
    emoji: "📋",
    title: "Start Your Application",
    subtitle: "Apply for enrollment today",
    href: "/apply",
  },
  tour: {
    emoji: "🗓️",
    title: "Schedule a Free Tour",
    subtitle: "Private · ~45 minutes · No pressure",
    href: "/tour",
  },
} satisfies Record<string, LinkItem>;

export const LINK_GROUPS: LinkGroup[] = [
  {
    id: "enrollment",
    label: "Enrollment",
    emoji: "🌱",
    pill: "sage",
    tint: "mint",
    links: [
      {
        emoji: "📚",
        title: "2026–2027 School Year",
        subtitle: "Aug 17, 2026 – Mar 2027 · Up to 4 days/week",
        href: "/school-year-2026-2027",
      },
      {
        emoji: "🏡",
        title: "Homeschool Drop-In Days",
        subtitle: "1–3 days/week · Flexible schedule",
        href: "/homeschool",
      },
    ],
  },
  {
    id: "visit",
    label: "Visit Us",
    emoji: "👋",
    pill: "butter",
    tint: "butter",
    links: [
      {
        emoji: "👀",
        title: "Try a Shadow Day",
        subtitle: "$20 · Full school day · Mon–Thu",
        href: "/shadow",
      },
    ],
  },
  {
    id: "learn",
    label: "Learn More",
    emoji: "💡",
    pill: "sky",
    tint: "sky",
    links: [
      { emoji: "🏫", title: "Our Story & Mission", subtitle: "What makes Sage Field different", href: "/about" },
      { emoji: "💰", title: "Tuition & Program Costs", subtitle: "All programs and add-ons", href: "/tuition" },
      { emoji: "❓", title: "Frequently Asked Questions", subtitle: "Common questions answered", href: "/faq" },
      { emoji: "🌿", title: "Our Approach to Learning", subtitle: "Child-led, nature-based education", href: "/educational-philosophy" },
      { emoji: "📬", title: "Send Us a Message", subtitle: "Get in touch with our team", href: "/contact" },
      { emoji: "📞", title: "Call or Text Us", subtitle: CONTACT.phoneDisplay, href: CONTACT.phoneHref },
    ],
  },
];

export const HIGHLIGHTS = {
  label: "Highlights",
  emoji: "📸",
  latestNote: "our newest recap ✨",
  program: "School Year 2026–27",
  moreCount: 4,
  allLabel: "See all highlights →",
  allHref: "/highlights",
};

export const SOCIALS = {
  label: "Follow Us",
  emoji: "💛",
  handle: "@sagefield.co",
  links: [
    { name: "Instagram", href: SOCIAL.instagram, bg: "#E4405F", shadow: "#B8314B" },
    { name: "Facebook", href: SOCIAL.facebook, bg: "#1877F2", shadow: "#1059BD" },
  ],
} as const;

export const ACCOUNT = {
  emoji: "🔑",
  title: "Parent & Teacher Login",
  subtitle: "Access your dashboard",
  href: "/login",
};

export const FOOTER = {
  email: CONTACT.email,
  copyright: "Sage Field Private School",
};
