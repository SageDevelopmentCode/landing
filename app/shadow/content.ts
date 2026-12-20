/**
 * Copy and data for the Shadow Day page, carried over verbatim from the
 * previous app/shadow/page.tsx.
 */
import { BookOpen, Heart, Leaf, Users } from "lucide-react";
import type { FaqItem } from "@/app/_garden/types";


// ─── Image Arrays ─────────────────────────────────────────────────────────────

export const WEEK15_IMAGES = [
  "/assets/highlights/school_week_fifteen/7986BF28-E392-46AC-AAB0-3EE857729A28.JPG",
  "/assets/highlights/school_week_fifteen/BEF47D31-8453-4315-8E22-8D3E54933148.JPG",
  "/assets/highlights/school_week_fifteen/7325EA5E-FAD2-4171-AFD8-A89EF6854442.JPG",
  "/assets/highlights/school_week_fifteen/0F44C651-E16E-4E5A-87C8-B7D05E47BCA2.JPG",
  "/assets/highlights/school_week_fifteen/BE39C62A-D464-44F7-87B8-F5F7D80C6874.JPG",
  "/assets/highlights/school_week_fifteen/8ACC45A4-1888-40BD-B4B7-BB67A9DA1240.JPG",
  "/assets/highlights/school_week_fifteen/F1CAF6D7-34D6-4892-99D1-D5609BC69584.JPG",
  "/assets/highlights/school_week_fifteen/3D79119E-2445-400B-BADA-62BA02AEA9EA.JPG",
  "/assets/highlights/school_week_fifteen/2BD89991-6BCD-4A14-91A7-D2316057DE76.JPG",
  "/assets/highlights/school_week_fifteen/867AA584-6613-4042-B494-FFAE430D1CAE.JPG",
  "/assets/highlights/school_week_fifteen/D2862256-6113-492F-BF92-0D920DD613A1.JPG",
  "/assets/highlights/school_week_fifteen/31445EB3-0129-47C4-AA1E-5EA4F2DF63EE.JPG",
  "/assets/highlights/school_week_fifteen/8C242E91-29A7-499B-A16E-9A8BA5FA0172.JPG",
  "/assets/highlights/school_week_fifteen/AE53847B-7A90-41EB-98CC-68DB91193FD4.JPG",
  "/assets/highlights/school_week_fifteen/602C3741-EDD4-40F3-93FC-51EACA2233EF.JPG",
  "/assets/highlights/school_week_fifteen/6A671C8E-98F5-4B7D-8D36-14D42531C9F3.JPG",
];

export const WEEK16_IMAGES = [
  "/assets/highlights/school_week_sixteen/D3EFBB58-C7C7-419D-983E-D9F2674FE4CB.JPG",
  "/assets/highlights/school_week_sixteen/8AF71738-4396-457E-AE33-BE869AF1F1B7.JPG",
  "/assets/highlights/school_week_sixteen/375DA1B8-0895-4A3C-BC25-DA8D14FC1638.JPG",
  "/assets/highlights/school_week_sixteen/DC569183-EDB5-4DA1-88C6-C2B13841814E.JPG",
  "/assets/highlights/school_week_sixteen/2EA5CDA9-EE5A-41FB-B248-4520894E641D.JPG",
  "/assets/highlights/school_week_sixteen/E50B5E0A-2506-4CB6-A14F-E3D869AF03BB.JPG",
  "/assets/highlights/school_week_sixteen/7E9FF8E0-7241-49F9-A294-EB43018FDD3D.JPG",
  "/assets/highlights/school_week_sixteen/7E4C56F3-028C-46EA-A1F2-2D998CA47EAE.JPG",
  "/assets/highlights/school_week_sixteen/7F70E2F8-ED20-4B5B-AE88-A6C7A2250608.JPG",
  "/assets/highlights/school_week_sixteen/EDF2EAF8-363A-459B-AD63-D66E47C96B90.JPG",
  "/assets/highlights/school_week_sixteen/AE91DCE6-1B40-4A85-9216-EF38C62E083A.JPG",
  "/assets/highlights/school_week_sixteen/FB75A7FE-8D8F-4820-ACEE-908C2289A66A.JPG",
  "/assets/highlights/school_week_sixteen/F9526C10-B76E-4C1A-BBA3-C5079C550DD3.JPG",
  "/assets/highlights/school_week_sixteen/4DEC33D5-89AF-402A-9DBA-BA46BC125347.JPG",
  "/assets/highlights/school_week_sixteen/6EFD7265-7ECE-48F9-AF90-9760026F4C23.JPG",
  "/assets/highlights/school_week_sixteen/ECDDCB64-5E46-444B-88DC-133E1E4F7BF2.JPG",
  "/assets/highlights/school_week_sixteen/ECD1DCF8-A417-41E9-BB19-E50B775CA7D1.JPG",
  "/assets/highlights/school_week_sixteen/FD583E47-F90B-4572-8899-6DFA8FD6021B.JPG",
  "/assets/highlights/school_week_sixteen/8E103B94-7E30-4991-866C-45C376B76862.JPG",
  "/assets/highlights/school_week_sixteen/62BBA0E7-541A-49DF-8AEB-9C226C8DC9A2.JPG",
  "/assets/highlights/school_week_sixteen/62C491F3-A6B4-4D7C-B2CA-2E85075B452C.JPG",
  "/assets/highlights/school_week_sixteen/2DE657B7-4371-4C73-82A3-DEA8DFC31D61.JPG",
  "/assets/highlights/school_week_sixteen/FEBF1ADE-918F-4FAA-8839-13CCFCE0BBF1.JPG",
];

export const CAROUSEL_IMAGES = [...WEEK15_IMAGES, ...WEEK16_IMAGES];

export const GALLERY_INITIAL_COUNT = 9;

// ─── Week 15 Highlights ───────────────────────────────────────────────────────

export const WEEK15_PRIMARY_HIGHLIGHTS = [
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

export const WEEK15_LOWER_ELEM_HIGHLIGHTS = [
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

export const WEEK15_UPPER_ELEM_HIGHLIGHTS = [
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

// ─── Week 16 Highlights ───────────────────────────────────────────────────────

export const WEEK16_PRIMARY_HIGHLIGHTS = [
  {
    emoji: "🍪",
    label: "Gingerbread Man",
    desc: "A new story opened talk about how tales are built",
  },
  {
    emoji: "🎨",
    label: "Homemade Play-Doh",
    desc: "Simple ingredients became shapes they created themselves",
  },
  {
    emoji: "💛",
    label: "Character Feelings",
    desc: "Gingerbread faces helped name emotions in the story",
  },
  {
    emoji: "🤝",
    label: "Community Helpers",
    desc: "Story helpers led to gratitude as the holidays arrived",
  },
];

export const WEEK16_LOWER_ELEM_HIGHLIGHTS = [
  {
    emoji: "🪙",
    label: "Mixed Coins",
    desc: "Dimes, nickels, and pennies sorted greatest to least",
  },
  {
    emoji: "🌍",
    label: "Three Countries",
    desc: "Writing about Saudi Arabia, Japan, and Australia",
  },
  {
    emoji: "🔦",
    label: "Light Energy",
    desc: "A dark box, a flashlight, and a clear look at hidden objects",
  },
  {
    emoji: "🐟",
    label: "Koi Ponds",
    desc: "Watercolor, oil pastel, and Japanese koi fish art",
  },
];

export const WEEK16_UPPER_ELEM_HIGHLIGHTS = [
  {
    emoji: "✍️",
    label: "Body Paragraphs",
    desc: "Topic sentence, three details, and a closing line",
  },
  {
    emoji: "🎄",
    label: "Christmas Essays",
    desc: "Where they would go in the world for Christmas",
  },
  {
    emoji: "🔤",
    label: "Word Parts",
    desc: "-phon, -scope, non-, and over- in new words",
  },
  {
    emoji: "⛄",
    label: "Melted Snowmen",
    desc: "Paint, cut, and glue led into weather and climates",
  },
];

// ─── Who It's For ─────────────────────────────────────────────────────────────

export const WHO_ITS_FOR = [
  {
    icon: BookOpen,
    headline: "Your child sits in a classroom all day",
    body: "At Sage Field, mornings are real academics — reading, writing, and math at your child's actual level. Afternoons are nature, cooking, animals, and art. It's a full school day, just built differently.",
  },
  {
    icon: Leaf,
    headline: "You want real learning, not just busy work",
    body: "We teach by ability, not grade. A 7-year-old and a 9-year-old can sit together and each work at the level where they actually are. No one gets left behind. No one gets bored waiting.",
  },
  {
    icon: Users,
    headline: "You want your child to actually be known",
    body: "With about 10 kids per class and mixed ages, there's no hiding. Every child has a name, a role, and a relationship with the teacher. Come see what that actually looks like in a day.",
  },
  {
    icon: Heart,
    headline: "Traditional school hasn't felt right",
    body: "Whether it's the pace, the structure, the size, or just the feeling — if your child hasn't thrived yet, a shadow day will tell you more than any website can.",
  },
];

// ─── Packing List ─────────────────────────────────────────────────────────────

export const PACKING_LIST = [
  { emoji: "🧴", item: "Sunscreen (applied before drop-off)" },
  { emoji: "👕", item: "Change of clothes" },
  { emoji: "💧", item: "Water bottle, labeled" },
  { emoji: "🦟", item: "Bug spray" },
  { emoji: "🥪", item: "Snack + lunch from home" },
];

// ─── Activities & Risks (for Agreement) ──────────────────────────────────────

export const ACTIVITIES = [
  "Climbing trees, logs, rocks, play structures, and natural features",
  "Running, balancing, jumping, hiking, and exploring uneven terrain",
  "Outdoor games and physical activities",
  "Gardening and nature-based activities",
  "Interaction with insects, wildlife, plants, and natural materials",
  "Cooking and food preparation activities",
  "Use of age-appropriate tools, utensils, and equipment under supervision",
  "Water play activities",
  "Animal interactions",
  "Arts, crafts, building projects, and other hands-on learning experiences",
];

export const RISKS = [
  "Slips, trips, falls, and collisions",
  "Cuts, scrapes, bruises, splinters, burns, and minor injuries",
  "Sprains, fractures, and other physical injuries",
  "Exposure to weather conditions including heat, cold, rain, wind, and sun",
  "Exposure to insects, including bees, wasps, mosquitoes, ants, ticks, and chiggers",
  "Contact with plants, soil, mud, and natural environments",
  "Allergic reactions",
  "Risks associated with cooking activities and use of cooking equipment",
  "Risks associated with supervised use of tools and equipment",
  "Risks associated with interactions with animals",
  "Risks arising from participation in active outdoor play and exploration",
];

// ─── FAQ ──────────────────────────────────────────────────────────────────────

export const SHADOW_FAQS = [
  {
    question: "Why does a shadow day cost $20?",
    answer:
      "The $20 fee ensures we can give every visiting child real teacher attention, materials, and a full outdoor experience — not a rushed tour. It also means we can keep the class environment exactly as it would be on any normal school day.",
    highlight: true,
  },
  {
    question: "What should my child bring?",
    answer:
      "Comfortable clothes they can get dirty in, closed-toe shoes (they'll be outdoors), a water bottle, a packed lunch, sunscreen already applied, and bug spray. We'll confirm specifics when we confirm your booking.",
    highlight: false,
  },
  {
    question: "What ages and grades can shadow?",
    answer:
      "Shadow days are open to children ages 4–11 (Pre-K through roughly 5th grade). Each child spends the day with their closest age group at Sage Field.",
    highlight: false,
  },
  {
    question: "What if the day doesn't feel like a fit?",
    answer:
      "That's completely fine. Ms. Sabrina will still spend time with you at pickup sharing honest observations about what she noticed and where your child might thrive. There's no pressure — just a real conversation.",
    highlight: false,
  },
];

export const SHADOW_FAQ_ITEMS: FaqItem[] = SHADOW_FAQS.map(({ question, answer }) => ({ question, answer }));

// ─── Page copy ───────────────────────────────────────────────────────────────

export const PHOTO_ALT = "Students at Sage Field";

export const HERO = {
  /** "Let Your Child Live a Day Here." */
  before: "Let Your Child",
  highlight: "Live a Day Here.",
  body: "Your child deserves to feel what learning can feel like. A Shadow Day is a full school day at Sage Field — real lessons, real outdoor time, real lunch with classmates. Not a tour. An experience.",
  pills: [
    { emoji: "📅", label: "Mon–Thu Only" },
    { emoji: "🕗", label: "Full Day 9AM–3PM" },
    { emoji: "👧", label: "Ages 4–11" },
    { emoji: "💰", label: "$20 Shadow Day" },
    { emoji: "📍", label: "Round Rock TX" },
  ],
  cta: "Book a Shadow Day →",
  secondary: "See a Day in Action",
  photos: [
    "/assets/highlights/school_week_sixteen/D3EFBB58-C7C7-419D-983E-D9F2674FE4CB.JPG",
    "/assets/highlights/school_week_fifteen/7986BF28-E392-46AC-AAB0-3EE857729A28.JPG",
    "/assets/highlights/school_week_sixteen/8AF71738-4396-457E-AE33-BE869AF1F1B7.JPG",
  ],
};

export const RECAP = {
  badge: "Weeks 15 & 16 in Review",
  heading: "A Glimpse of What Kids Do Here",
  sub: "Weeks fifteen and sixteen — city shapes, coins, gift essays, and Robot Builders meet gingerbread stories, koi ponds, Christmas essays, loaded baked potato soup, and Santa's Workshop Field Friday.",
  showFewer: "Show fewer photos",
  seeAll: (n: number) => `See all ${n} photos →`,
  week15: "Week 15",
  week16: "Week 16",
  bands: [
    { emoji: "🌱", title: "Primary", subtitle: "Pre-K & Kindergarten", tint: "coral" as const, week15: WEEK15_PRIMARY_HIGHLIGHTS, week16: WEEK16_PRIMARY_HIGHLIGHTS },
    { emoji: "✨", title: "Lower Elementary", subtitle: "1st & 2nd Grade", tint: "sage" as const, week15: WEEK15_LOWER_ELEM_HIGHLIGHTS, week16: WEEK16_LOWER_ELEM_HIGHLIGHTS },
    { emoji: "📐", title: "Upper Elementary", subtitle: "3rd & 4th Grade", tint: "sky" as const, week15: WEEK15_UPPER_ELEM_HIGHLIGHTS, week16: WEEK16_UPPER_ELEM_HIGHLIGHTS },
  ],
  links: [
    { label: "View Full Week 15 Recap →", href: "/highlights/school-year/week-15" },
    { label: "View Full Week 16 Recap →", href: "/highlights/school-year/week-16" },
  ],
};

export const WHO = {
  badge: "Is This Right for Us?",
  heading: "Shadow Days Are Made for These Families",
  sub: "You don't need to be sold. You need to see it.",
};

export const FORM = {
  badge: "Reserve Your Spot",
  heading: "Book Your Shadow Day",
  sub: "Takes 60 seconds. $20 holds your spot.",
  yourInfo: "Your Info",
  parentName: { label: "Parent / guardian name", placeholder: "Your full name" },
  email: { label: "Email", placeholder: "you@email.com" },
  phone: { label: "Phone", placeholder: "(512) 000-0000" },
  yourChild: "Your Child",
  childrenSuffix: "ren",
  perChild: "$20 per child",
  child: "Child",
  remove: "Remove",
  childName: { label: "Name", placeholder: "First and last name" },
  childAge: { label: "Age", placeholder: "Select age" },
  ages: [4, 5, 6, 7, 8, 9, 10, 11],
  ageSuffix: "years old",
  addChild: "+ Add Another Child",
  total: (n: number, total: number) => `${n} children · $${total} total`,
  preferredDay: "Preferred Shadow Day",
  dayChip: "Full Day · 9:00 AM – 3:00 PM",
  bitMore: "A Bit More",
  referral: {
    label: "How did you hear about us?",
    placeholder: "Select one",
    options: [
      { value: "friend", label: "Friend / Word of Mouth" },
      { value: "instagram", label: "Instagram" },
      { value: "facebook", label: "Facebook" },
      { value: "google", label: "Google" },
      { value: "nextdoor", label: "Nextdoor" },
      { value: "other", label: "Other" },
    ],
  },
  notes: {
    label: "Anything we should know?",
    placeholder: "Allergies, medical needs, sensitivities, or anything that helps us take great care of your child",
  },
  emergency: "Emergency Contact",
  emergencyName: { label: "Emergency contact name", placeholder: "Name if you can't be reached" },
  emergencyPhone: { label: "Emergency contact phone", placeholder: "(512) 000-0000" },
  confirm: "Before we confirm your spot",
  consents: {
    consentOutdoor: "I give permission for my child to participate in outdoor activities and to have sunscreen applied if needed",
    consentPhoto: "I'm okay with photos of my child being taken and shared on Sage Field's social media",
    interestedInEnrollment: "I'd love to learn more about joining Sage Field regularly",
  },
  agreement: {
    title: "Shadow Day Agreement",
    signed: "Signed — ready to submit",
    required: "Required before submitting",
    view: "View",
    sign: "Review & Sign →",
    locked: "Fill in required fields above to unlock the agreement",
  },
  submitting: "Submitting…",
  submit: (total: number) => `Book My Shadow Day — $${total} →`,
};

export const PACKING = {
  badge: "Day-of Checklist",
  heading: "What to Pack for Your Shadow Day",
  questions: "Questions? Text or call us: (512) 677-5872",
};

export const FAQ_HEADER = {
  badge: "Common Questions",
  heading: "Before You Book",
  sub: "Everything families ask before their child's shadow day.",
};

export const BOTTOM_CTA = {
  badge: "Shadow Day · $20",
  heading: "Ready to see if this is the right fit?",
  body: "Let your child be the judge. Book a shadow day and see what learning feels like when it's built around how they actually think.",
  cta: "Book Your Shadow Day — $20 →",
  note: "$20 shadow day fee",
};

export const STICKY = {
  title: "Shadow Day · $20",
  sub: "Mon–Thu · 9 AM–3 PM",
  cta: "Book Now →",
};

export const SUCCESS = {
  heading: "You're booked!",
  body: "Your shadow day at Sage Field is confirmed. We'll reach out shortly to confirm your date and share everything you need to know.",
  email: "Check your email — a confirmation with details is on its way.",
  back: "Back to Home",
};
