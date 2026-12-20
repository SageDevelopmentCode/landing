export interface WeekEntry {
  week: number;
  dates: string;
  theme: string;
  href?: string;
  coverImage?: string;
}

export const SCHOOL_YEAR_WEEKS: WeekEntry[] = [
  {
    week: 16,
    dates: "Dec 7–11",
    theme: "Gingerbread Stories, Koi Ponds & Santa's Workshop",
    href: "/highlights/school-year/week-16",
    coverImage:
      "/assets/highlights/school_week_sixteen/D3EFBB58-C7C7-419D-983E-D9F2674FE4CB.JPG",
  },
  {
    week: 15,
    dates: "Nov 30–Dec 4",
    theme: "City Shapes, Coins & Robot Builders",
    href: "/highlights/school-year/week-15",
    coverImage:
      "/assets/highlights/school_week_fifteen/7986BF28-E392-46AC-AAB0-3EE857729A28.JPG",
  },
  {
    week: 13,
    dates: "Nov 9–13",
    theme: "Science Labs, Writing & Race Car Field Friday",
    href: "/highlights/school-year/week-13",
    coverImage:
      "/assets/highlights/school_week_thirteen/E9592AC5-43E4-4FE2-A6DC-4252DEA66F3B.JPG",
  },
  {
    week: 12,
    dates: "Nov 2–6",
    theme: "Gratitude, New Units & Autumn Adventure",
    href: "/highlights/school-year/week-12",
    coverImage:
      "/assets/highlights/school_week_twelve/4C91BE96-1DAA-442A-9D31-D18B017CBACC.JPG",
  },
  {
    week: 11,
    dates: "Oct 26–30",
    theme: "October Wrap-Up & Halloween Field Friday",
    href: "/highlights/school-year/week-11",
    coverImage:
      "/assets/highlights/school_week_eleven/2D1BA87C-3BA1-4596-857A-D62FFFD3AEF6.JPG",
  },
  {
    week: 10,
    dates: "Oct 19–23",
    theme: "Speed, Soup & Fairytale Kingdom",
    href: "/highlights/school-year/week-10",
    coverImage:
      "/assets/highlights/school_week_ten/E9C8665F-3A5D-4D42-BBEE-A304AE89650C 2.JPG",
  },
  {
    week: 9,
    dates: "Oct 12–16",
    theme: "Summerween & Little Scientists",
    href: "/highlights/school-year/week-9",
    coverImage:
      "/assets/highlights/school_week_nine/EF809D8C-9404-455C-B3B8-5EBCEBC0C6E4.JPG",
  },
  {
    week: 8,
    dates: "Oct 5–9",
    theme: "Recycling, Fractions & Wizard Academy",
    href: "/highlights/school-year/week-8",
    coverImage:
      "/assets/highlights/school_week_eight/75DB2D5E-0D14-4F2B-9A8E-F3BB46011A8C.JPG",
  },
  {
    week: 7,
    dates: "Sep 28–Oct 2",
    theme: "October Inquiry & Camping Adventures",
    href: "/highlights/school-year/week-7",
    coverImage:
      "/assets/highlights/school_week_seven/81893DBE-4D91-4B49-B3B6-70F6E5CE5C48.JPG",
  },
  {
    week: 6,
    dates: "Sep 21–25",
    theme: "Fall Wonder & At the Zoo",
    href: "/highlights/school-year/week-6",
    coverImage:
      "/assets/highlights/school_week_six/CFFE7C16-F58B-4392-A325-165B53D36776.JPG",
  },
  {
    week: 5,
    dates: "Sep 14–18",
    theme: "Eggs, Ants & Desert Discovery",
    href: "/highlights/school-year/week-5",
    coverImage:
      "/assets/highlights/school_week_five/96D93AFA-3B3B-4959-A75F-DD9624B41C29.JPG",
  },
  {
    week: 4,
    dates: "Sep 7–11",
    theme: "Chickens, Tornadoes & Dot Day",
    href: "/highlights/school-year/week-4",
    coverImage:
      "/assets/highlights/school_week_four/01C20017-202A-4B7C-ADA0-34086EC915F2.JPG",
  },
  {
    week: 3,
    dates: "Aug 31–Sep 4",
    theme: "Making, Science & Wild West Friday",
    href: "/highlights/school-year/week-3",
    coverImage:
      "/assets/highlights/school_week_three/BC3C9DF3-4ECB-4F82-B635-FA1455F6A791.JPG",
  },
  {
    week: 2,
    dates: "Aug 24–28",
    theme: "Gardening, Growing & Construction Zone",
    href: "/highlights/school-year/week-2",
    coverImage:
      "/assets/highlights/school_week_two/C789A2F8-D5D0-48AE-9C6C-153410CB374F.JPG",
  },
  {
    week: 1,
    dates: "Aug 17–21",
    theme: "First Week of School",
    href: "/highlights/school-year/week-1",
    coverImage:
      "/assets/highlights/school_week_one/B5E9BAE4-8895-4A91-BE6A-E8D0232594E0 2.JPG",
  },
];

export const SUMMER_WEEKS: WeekEntry[] = [
  {
    week: 1,
    dates: "May 26–29",
    theme: "Welcome to Summer",
    href: "/highlights/summer/week-1",
    coverImage:
      "/assets/highlights/summer_week_one/C8EAD2FA-0FB2-4D59-A079-493C09298ABF.JPG",
  },
  {
    week: 2,
    dates: "Jun 1–4",
    theme: "Mystery Camp Escape Challenge",
    href: "/highlights/summer/week-2",
    coverImage: "/assets/highlights/summer_week_two/A0AA3C22-7657-4E63-A3FD-7AB6CD3B85E0.JPG",
  },
  {
    week: 3,
    dates: "Jun 9–13",
    theme: "Beach Day Bash",
    href: "/highlights/summer/week-3",
    coverImage: "/assets/highlights/summer_week_three/FE28F7EF-5568-4F11-9C62-E44AC6209D53.JPG",
  },
  {
    week: 4,
    dates: "Jun 16–20",
    theme: "STEM Adventure Friday & Strawberry Jam",
    href: "/highlights/summer/week-4",
    coverImage: "/assets/highlights/summer_week_four/C4EB78AE-3AE3-4DB4-BAF4-DA09B3A7E941 2.JPG",
  },
  {
    week: 5,
    dates: "Jun 22–25",
    theme: "Safari Adventure & Animal Architects",
    href: "/highlights/summer/week-5",
    coverImage: "/assets/highlights/summer_week_five/077864BA-405A-4468-8A16-0FB0AFBC8CB0.JPG",
  },
  {
    week: 6,
    dates: "Jun 29–Jul 2",
    theme: "Cooking, Word Problems & Halfway There",
    href: "/highlights/summer/week-6",
    coverImage: "/assets/highlights/summer_week_six/1A73BC70-CEC1-4979-8576-39585C31DB07.JPG",
  },
  { week: 7, dates: "Jul 6–9", theme: "Dino Hunt" },
  { week: 8, dates: "Jul 13–16", theme: "Pirate Adventure" },
  { week: 9, dates: "Jul 20–23", theme: "You are a Superhero!" },
  {
    week: 10,
    dates: "Jul 27–30",
    theme: "Space Explorers: Mission to the Stars",
  },
  { week: 11, dates: "Aug 3–6", theme: "Down on the Farm" },
  {
    week: 12,
    dates: "Aug 10–13",
    theme: "Finale of Camp",
    href: "/highlights/summer/week-12",
    coverImage:
      "/assets/highlights/summer_week_twelve/8C3B1791-0B49-4B7E-B069-C746C7CF6F65.JPG",
  },
];

export const LIVE_SUMMER_WEEKS = SUMMER_WEEKS.filter((entry) => !!entry.href);
