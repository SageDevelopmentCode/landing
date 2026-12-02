"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Calendar,
  Clock,
  MapPin,
  CheckCircle,
  AlertCircle,
  Loader2,
  ChevronDown,
} from "lucide-react";
import Navbar from "@/app/components/Navbar";
import Footer from "@/app/components/Footer";
import WaitlistDialog from "@/app/components/WaitlistDialog";
import { submitRSVP } from "@/app/actions/rsvp";
import FloatingSMSButton from "@/app/components/FloatingSMSButton";
import MeetTheTeamSection from "@/app/components/MeetTheTeamSection";
import { formatPhone } from "@/app/utils/formatPhone";

const programs = [
  {
    badge: "Summer 2026",
    badgeColor: "bg-badge-bg",
    title: "Summer 2026 Program",
    dates: "May 26 – Aug 13, 2026",
    details: [
      "Ages 4–11",
      "Mon–Thu",
      "12 Weeks",
      "~10 children per class",
      "Field Fridays",
    ],
    description:
      "Twelve weeks of themed adventures, hands-on projects, nature play, art, and academic enrichment in a small, nurturing group.",
    href: "/summer-2026",
    image: "/assets/ImageFive.jpg",
    dateBg: "bg-primary/10",
    dateText: "text-primary",
  },
  {
    badge: "School Year",
    badgeColor: "bg-primary/10",
    title: "School Year 2026–2027",
    dates: "August 17, 2026 – May 27, 2027",
    details: [
      "Ages 4–11",
      "Mon-Thu",
      "6-month commitment",
      "~10 children per class",
      "Field Fridays",
      "Aftercare",
    ],
    description:
      "A full school-year microschool experience blending Montessori, Waldorf, and Reggio-inspired methods with TEKS-aligned academics.",
    href: "/school-year-2026-2027",
    image: "/assets/ImageTwo.jpg",
    dateBg: "bg-lavender/40",
    dateText: "text-purple-700",
  },
  {
    badge: "Homeschool",
    badgeColor: "bg-emerald-100",
    title: "Homeschool Drop-In",
    dates: "Available for Both Programs",
    details: [
      "Ages 4–11",
      "1–5 Days/Week",
      "Field Fridays",
      "Flexible Scheduling",
    ],
    description:
      "Flexible drop-in program for homeschool families — choose 1 to 3 days per week with ability-based learning, enrichments, and Friday Field Days.",
    href: "/homeschool",
    image: "/assets/After1.png",
    dateBg: "bg-emerald-50",
    dateText: "text-emerald-700",
    ctaLabel: "Request Info",
  },
];

const whoCards = [
  {
    title: "Families with children ages 4–11",
    description:
      "Our programs are designed for curious learners in the early and elementary years.",
  },
  {
    title: "Parents exploring alternatives to traditional school",
    description:
      "If you've been searching for something different, come see what we've built.",
  },
  {
    title: "Families curious about outdoor-based education",
    description:
      "Outdoor, hands-on microschool learning at the heart of everything we do.",
  },
  {
    title: "Families considering Summer 2026 or School Year 2026-2027",
    description:
      "Learn about enrollment options and find the right fit for your family.",
  },
  {
    title: "Homeschool families looking for enrichment",
    description:
      "Drop-in options for art, music, homesteading, and more — more consistent and affordable than piecing together separate extracurricular programs.",
  },
];

const expectations = [
  { emoji: "🌿", text: "Tour the outdoor space and classroom environment" },
  { emoji: "👋", text: "Meet Sage Field educators and ask questions" },
  { emoji: "📚", text: "See daily rhythms and curriculum in action" },
  { emoji: "👨‍👩‍👧", text: "Connect with other like-minded families" },
  {
    emoji: "📋",
    text: "Learn about enrollment for Summer 2026 & School Year 2026-2027",
  },
];

const kidsStations = [
  {
    emoji: "🌳",
    title: "Nature Building Station",
    items: ["Sticks & twine", "Pinecones", "Wood pieces", "Leaves"],
  },
  {
    emoji: "🎨",
    title: "Creative Craft Area",
    items: [
      "Paint rocks",
      "Leaf rubbings",
      "Nature crowns",
      "Wooden medallions",
    ],
  },
  {
    emoji: "🏃",
    title: "Free Play Area",
    items: ["Balance logs", "Stepping stones", "Slackline", "Mud kitchen"],
  },
];

const faqs = [
  {
    q: "Do I need to bring anything if I want to enroll at the open house?",
    a: "Nope — nothing at all! If you decide you'd like to enroll on the spot, we'll walk you through a short online application right there and you can pay the enrollment fee using our devices.",
  },
  {
    q: "Is the open house free to attend?",
    a: "Yes, completely free! Come as you are — no cost, no commitment. It's just a chance to meet us, see the space, and ask all your questions in person.",
  },
  {
    q: "Do I need to RSVP, or can I just show up?",
    a: "RSVPs are appreciated so we can plan snacks and seating, but walk-ins are always welcome. The more the merrier!",
  },
  {
    q: "Can I bring siblings or other family members?",
    a: "Absolutely. Bring the whole family! We'd love to meet everyone. Kids are welcome to explore the activity stations while parents chat with the team.",
  },
  {
    q: "What age range is Sage Field for?",
    a: "Our programs are designed for children ages 4–11. We currently offer a Summer 2026 program, a School Year 2026–2027 program, and a Homeschool Drop-In option.",
  },
  {
    q: "What programs are available for enrollment?",
    a: "We offer three programs: Summer 2026 (May 26–Aug 13, Mon–Thu, ages 4–11), School Year 2026–2027 (Aug 17, 2026–May 27, 2027, Mon–Thu, ages 4–11), and Homeschool Drop-In (flexible weekly sessions). You can apply for one or more at the same time.",
  },
];

export default function OpenHousePage() {
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    adultsAttending: "1",
    childrenAttending: "0",
    notes: "",
  });
  const scrollToRSVP = (e: React.MouseEvent) => {
    e.preventDefault();
    document.getElementById("rsvp")?.scrollIntoView({ behavior: "smooth" });
  };

  const [contactOpen, setContactOpen] = useState(false);
  const [isWaitlistOpen, setIsWaitlistOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<{
    type: "success" | "error" | null;
    message: string;
  }>({ type: null, message: "" });

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;
    if (name === "phone") {
      setFormData((prev) => ({ ...prev, phone: formatPhone(value) }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSubmitStatus({ type: null, message: "" });

    try {
      const result = await submitRSVP({
        name: formData.name,
        email: formData.email,
        phone: formData.phone || undefined,
        adultsAttending: parseInt(formData.adultsAttending),
        childrenAttending: parseInt(formData.childrenAttending),
        notes: formData.notes || undefined,
      });

      if (result.success) {
        setSubmitStatus({ type: "success", message: result.message });
        setFormData({
          name: "",
          email: "",
          phone: "",
          adultsAttending: "1",
          childrenAttending: "0",
          notes: "",
        });
      } else {
        setSubmitStatus({ type: "error", message: result.message });
      }
    } catch {
      setSubmitStatus({
        type: "error",
        message: "An unexpected error occurred. Please try again.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClass =
    "w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:border-primary focus:outline-none transition-colors font-body text-gray-900 placeholder:text-gray-500 disabled:bg-gray-100 disabled:cursor-not-allowed";

  return (
    <div className="min-h-screen bg-welcome-bg">
      <Navbar />

      {/* ── Hero ── */}
      <section className="pt-32 pb-16 px-6 sm:px-12 lg:px-16">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          {/* Left */}
          <div>
            <motion.span
              className="inline-block px-5 py-2 bg-badge-bg text-black text-sm font-semibold rounded-full mb-6"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: "easeOut" as const }}
            >
              Open House · April 25
            </motion.span>

            <motion.h1
              className="text-4xl md:text-5xl font-bold font-heading text-gray-800 leading-tight mb-5"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.6,
                delay: 0.1,
                ease: "easeOut" as const,
              }}
            >
              Come See Sage Field in Person
            </motion.h1>

            <motion.p
              className="text-lg text-gray-500 font-body leading-relaxed mb-8"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.6,
                delay: 0.2,
                ease: "easeOut" as const,
              }}
            >
              Tour our outdoor space, meet our educators, and discover what
              makes Sage Field different. Bring the whole family — we&apos;d
              love to show you around.
            </motion.p>

            <motion.a
              href="#rsvp"
              onClick={scrollToRSVP}
              className="inline-block px-8 py-4 bg-primary text-white font-semibold rounded-lg hover:bg-primary-hover transition-colors duration-200 font-body"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.6,
                delay: 0.3,
                ease: "easeOut" as const,
              }}
            >
              Reserve My Spot
            </motion.a>
          </div>

          {/* Right – photo mosaic */}
          <motion.div
            className="grid grid-cols-2 gap-3"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2, ease: "easeOut" as const }}
          >
            <div className="col-span-2 relative h-56 rounded-2xl overflow-hidden shadow-md">
              <Image
                src="/assets/After1.png"
                alt="Sage Field outdoor space"
                fill
                className="object-cover"
                priority
              />
            </div>
            <div className="relative h-40 rounded-2xl overflow-hidden shadow-md">
              <Image
                src="/assets/After2.png"
                alt="Sage Field classroom environment"
                fill
                className="object-cover"
                priority
              />
            </div>
            <div className="relative h-40 rounded-2xl overflow-hidden shadow-md">
              <Image
                src="/assets/After3.png"
                alt="Sage Field learning area"
                fill
                className="object-cover"
                priority
              />
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── Event Details Strip ── */}
      <section className="pb-14 px-6 sm:px-12 lg:px-16">
        <div className="max-w-4xl mx-auto">
          <motion.div
            className="bg-white rounded-xl shadow-sm border border-gray-100 px-6 py-5 flex flex-col sm:flex-row gap-6 justify-around"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, ease: "easeOut" as const }}
          >
            <div className="flex items-center gap-3">
              <Calendar className="w-5 h-5 text-primary flex-shrink-0" />
              <div>
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide font-body">
                  Date
                </p>
                <p className="text-sm font-bold text-gray-800 font-body">
                  April 25, 2026
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Clock className="w-5 h-5 text-primary flex-shrink-0" />
              <div>
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide font-body">
                  Time
                </p>
                <p className="text-sm font-bold text-gray-800 font-body">
                  2:00 PM – 4:00 PM
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <MapPin className="w-5 h-5 text-primary flex-shrink-0" />
              <div>
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide font-body">
                  Location
                </p>
                <a
                  href="https://www.google.com/maps/search/?api=1&query=2760+Gattis+School+Rd,+Round+Rock,+TX+78664"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-bold text-gray-800 font-body hover:text-primary transition-colors"
                >
                  2760 Gattis School Rd, Round Rock, TX 78664
                </a>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── Who It's For ── */}
      <section className="pb-16 px-6 sm:px-12 lg:px-16">
        <div className="max-w-5xl mx-auto">
          <motion.div
            className="text-center mb-10"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, ease: "easeOut" as const }}
          >
            <h2 className="text-3xl md:text-4xl font-bold font-heading text-gray-800">
              Who Should Come?
            </h2>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {whoCards.map((card, i) => (
              <motion.div
                key={card.title}
                className="bg-white rounded-xl p-5 shadow-sm border border-gray-100"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{
                  duration: 0.4,
                  delay: i * 0.1,
                  ease: "easeOut" as const,
                }}
              >
                <h3 className="text-base font-bold text-gray-800 font-heading mb-1">
                  {card.title}
                </h3>
                <p className="text-sm text-gray-500 font-body leading-relaxed">
                  {card.description}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Our Approach ── */}
      <section className="pb-16 px-6 sm:px-12 lg:px-16">
        <div className="max-w-5xl mx-auto">
          <motion.div
            className="text-center mb-10"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, ease: "easeOut" as const }}
          >
            <h2 className="text-3xl md:text-4xl font-bold font-heading text-gray-800">
              Our Approach
            </h2>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              {
                image: "/assets/ImageFive.jpg",
                emoji: "📅",
                title: "4 Days a Week, Plus Optional Fridays",
                body: "Core learning runs Monday through Thursday. Fridays are optional Field Days — all-fun, no-pressure activities for families who want more.",
              },
              {
                image: "/assets/ImageNine.jpg",
                emoji: "🌿",
                title: "Learning Happens Outside",
                body: "Lessons are primarily outdoors — movement, hands-on activities, and play are core to how we teach, not extras tacked on at the end of the day.",
              },
              {
                image: "/assets/ImageSeven.jpg",
                emoji: "🌱",
                title: "Inspired by Montessori, Waldorf & Reggio",
                body: "We blend proven methods — hands-on experiential learning, emotional regulation, and artistic and musical creativity — alongside TEKS-aligned academics.",
              },
              {
                image: "/assets/ImageTen.jpg",
                emoji: "❤️",
                title: "Whole-Child Focus",
                body: "We prioritize emotional regulation, social development, and project-based learning in small groups of ~10 kids — so every child feels seen and connected, not just educated.",
              },
            ].map((card, i) => (
              <motion.div
                key={card.title}
                className="bg-white rounded-xl overflow-hidden shadow-sm border border-gray-100"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{
                  duration: 0.4,
                  delay: i * 0.1,
                  ease: "easeOut" as const,
                }}
              >
                <div className="relative h-40 w-full">
                  <Image
                    src={card.image}
                    alt={card.title}
                    fill
                    className="object-cover"
                  />
                </div>
                <div className="p-6">
                  <div className="text-3xl mb-3">{card.emoji}</div>
                  <h3 className="text-base font-bold text-gray-800 font-heading mb-2">
                    {card.title}
                  </h3>
                  <p className="text-sm text-gray-600 font-body leading-relaxed">
                    {card.body}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── What to Expect ── */}
      <section className="pb-16 px-6 sm:px-12 lg:px-16">
        <div className="max-w-5xl mx-auto">
          <motion.div
            className="text-center mb-10"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, ease: "easeOut" as const }}
          >
            <h2 className="text-3xl md:text-4xl font-bold font-heading text-gray-800 mb-3">
              What to Expect on April 25th
            </h2>
            <p className="text-gray-500 font-body">
              While kids explore, you get to breathe.
            </p>
          </motion.div>

          <div className="bg-white rounded-2xl p-8 shadow-sm border border-gray-100 space-y-4 mb-6">
            {expectations.map((item, i) => (
              <motion.div
                key={item.text}
                className="flex items-start gap-4"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{
                  duration: 0.4,
                  delay: i * 0.1,
                  ease: "easeOut" as const,
                }}
              >
                <span className="text-2xl shrink-0">{item.emoji}</span>
                <p className="text-base text-gray-700 font-body leading-relaxed pt-0.5">
                  {item.text}
                </p>
              </motion.div>
            ))}
          </div>

          {/* Cards: horizontal scroll on mobile, stacked on sm+ */}
          <div className="overflow-x-auto flex snap-x snap-mandatory gap-4 pb-4 [&::-webkit-scrollbar]:hidden [scrollbar-width:none] sm:overflow-visible sm:block sm:space-y-4">
            {/* Kids Activity Stations — display:contents on mobile so cards are direct flex children */}
            <div className="contents sm:grid sm:grid-cols-3 sm:gap-4">
              {kidsStations.map((station, i) => (
                <motion.div
                  key={station.title}
                  className="w-[80%] flex-shrink-0 snap-start sm:w-auto bg-white rounded-xl p-5 shadow-sm border border-gray-100"
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{
                    duration: 0.4,
                    delay: i * 0.1,
                    ease: "easeOut" as const,
                  }}
                >
                  <div className="text-3xl mb-3">{station.emoji}</div>
                  <h3 className="text-base font-bold text-gray-800 font-heading mb-3">
                    {station.title}
                  </h3>
                  <ul className="space-y-1">
                    {station.items.map((item) => (
                      <li
                        key={item}
                        className="text-sm text-gray-500 font-body flex items-start gap-2"
                      >
                        <span className="text-primary mt-0.5">·</span>
                        {item}
                      </li>
                    ))}
                  </ul>
                </motion.div>
              ))}
            </div>

            {/* Parent Lounge */}
            <motion.div
              className="w-[80%] flex-shrink-0 snap-start sm:w-auto bg-white rounded-xl p-6 shadow-sm border border-gray-100"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{
                duration: 0.4,
                delay: 0.3,
                ease: "easeOut" as const,
              }}
            >
              <h3 className="text-base font-bold text-gray-800 font-heading mb-2">
                ☕ Parent Lounge
              </h3>
              <p className="text-sm text-gray-600 font-body leading-relaxed mb-3">
                Chairs, picnic tables, and shaded seating — a relaxed spot to
                connect with other families, ask questions, and just... be.
              </p>
              <ul className="flex flex-wrap gap-2">
                {["Shaded seating", "Picnic tables", "Comfortable chairs"].map(
                  (item) => (
                    <li
                      key={item}
                      className="text-xs font-body bg-gray-100 text-gray-700 px-3 py-1 rounded-full"
                    >
                      {item}
                    </li>
                  ),
                )}
              </ul>
            </motion.div>

            {/* Food & Drinks */}
            <motion.div
              className="w-[80%] flex-shrink-0 snap-start sm:w-auto bg-white rounded-xl p-6 shadow-sm border border-gray-100"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{
                duration: 0.4,
                delay: 0.4,
                ease: "easeOut" as const,
              }}
            >
              <h3 className="text-base font-bold text-gray-800 font-heading mb-4">
                🍋 Food &amp; Drinks
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-4">
                <div>
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide font-body mb-2">
                    For Parents
                  </p>
                  <ul className="space-y-1">
                    {[
                      "Lemonade",
                      "Iced tea",
                      "Fresh fruit",
                      "Granola bars",
                      "Trail mix",
                    ].map((item) => (
                      <li
                        key={item}
                        className="text-sm text-gray-600 font-body flex items-start gap-2"
                      >
                        <span className="text-primary mt-0.5">·</span>
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide font-body mb-2">
                    For Kids
                  </p>
                  <ul className="space-y-1">
                    {["Apple slices", "Fruit snacks"].map((item) => (
                      <li
                        key={item}
                        className="text-sm text-gray-600 font-body flex items-start gap-2"
                      >
                        <span className="text-primary mt-0.5">·</span>
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <p className="text-xs text-gray-400 font-body italic">
                Good food keeps families around longer — and we want you to
                stay.
              </p>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ── Photo Gallery ── */}
      <section className="pb-16 px-6 sm:px-12 lg:px-16">
        <div className="max-w-6xl mx-auto">
          <motion.div
            className="text-center mb-4"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, ease: "easeOut" as const }}
          >
            <h2 className="text-3xl md:text-4xl font-bold font-heading text-gray-800">
              Our Space
            </h2>
          </motion.div>

          <motion.div
            className="flex justify-center mb-10"
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.1, ease: "easeOut" as const }}
          >
            <p className="text-xs text-gray-500 font-body max-w-xl text-center bg-gray-50 border border-gray-200 rounded-2xl px-5 py-3">
              These photos are renderings of our property! We should be about
              75% complete in building our vision to life by open house! Thank
              you for your grace and patience as we cultivate this beautiful
              environment for your children. Small changes such as changes in
              table colors or style of rugs may change, but our mission for a
              wholistic, outdoor focused, love for learning school is firm.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              "/assets/After1.png",
              "/assets/After2.png",
              "/assets/After3.png",
              "/assets/After4.png",
              "/assets/After5.PNG",
              "/assets/After6.PNG",
              "/assets/After7.PNG",
              "/assets/Interior.png",
            ].map((src, i) => (
              <motion.div
                key={src}
                className="rounded-2xl overflow-hidden shadow-sm cursor-pointer"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{
                  duration: 0.4,
                  delay: i * 0.1,
                  ease: "easeOut" as const,
                }}
                whileHover={{ scale: 1.02 }}
              >
                <Image
                  src={src}
                  alt={`Sage Field space photo ${i + 1}`}
                  width={600}
                  height={400}
                  className="w-full h-60 object-cover"
                />
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── RSVP Form ── */}
      <section id="rsvp" className="pb-20 px-6 sm:px-12 lg:px-16">
        <div className="max-w-2xl mx-auto">
          <motion.div
            className="text-center mb-8"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, ease: "easeOut" as const }}
          >
            <h2 className="text-3xl md:text-4xl font-bold font-heading text-gray-800 mb-3">
              Reserve Your Spot
            </h2>
            <p className="text-gray-500 font-body">
              Let us know you&apos;re coming and invite your friends!
            </p>
          </motion.div>

          <motion.div
            layout
            className="bg-white rounded-2xl p-8 shadow-sm border border-gray-100"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.1, ease: "easeOut" as const }}
          >
            {/* Success state */}
            {submitStatus.type === "success" ? (
              <motion.div
                layout
                className="flex flex-col items-center gap-4 py-8 text-center"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.4 }}
              >
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center">
                  <CheckCircle className="w-8 h-8 text-green-600" />
                </div>
                <p className="text-xl font-bold font-heading text-gray-800">
                  You&apos;re on the list!
                </p>
                <p className="text-gray-500 font-body">
                  We&apos;ll see you April 25. 🌿
                </p>
              </motion.div>
            ) : (
              <form className="space-y-5" onSubmit={handleSubmit}>
                {/* Error message */}
                {submitStatus.type === "error" && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-center gap-2 p-4 rounded-lg bg-red-50 text-red-800 border border-red-200"
                  >
                    <AlertCircle className="w-5 h-5 flex-shrink-0" />
                    <p className="text-sm font-body">{submitStatus.message}</p>
                  </motion.div>
                )}

                {/* Full Name */}
                <div>
                  <label className="block text-sm font-semibold text-text-gray mb-2 font-body">
                    Full Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    required
                    disabled={isSubmitting}
                    className={inputClass}
                    placeholder="Your full name"
                  />
                </div>

                {/* Email */}
                <div>
                  <label className="block text-sm font-semibold text-text-gray mb-2 font-body">
                    Email <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    required
                    disabled={isSubmitting}
                    className={inputClass}
                    placeholder="your@email.com"
                  />
                </div>

                {/* Phone */}
                <div>
                  <label className="block text-sm font-semibold text-text-gray mb-2 font-body">
                    Phone (Optional)
                  </label>
                  <input
                    type="tel"
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    disabled={isSubmitting}
                    className={inputClass}
                    placeholder="(123) 456-7890"
                  />
                </div>

                {/* Adults / Children row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-text-gray mb-2 font-body">
                      Adults Attending <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      name="adultsAttending"
                      value={formData.adultsAttending}
                      onChange={handleChange}
                      min="1"
                      max="10"
                      required
                      disabled={isSubmitting}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-text-gray mb-2 font-body">
                      Children Attending <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      name="childrenAttending"
                      value={formData.childrenAttending}
                      onChange={handleChange}
                      min="0"
                      max="10"
                      required
                      disabled={isSubmitting}
                      className={inputClass}
                    />
                  </div>
                </div>

                {/* Notes */}
                <div>
                  <label className="block text-sm font-semibold text-text-gray mb-2 font-body">
                    Questions or Notes (Optional)
                  </label>
                  <textarea
                    name="notes"
                    value={formData.notes}
                    onChange={handleChange}
                    rows={4}
                    disabled={isSubmitting}
                    className={`${inputClass} resize-none`}
                    placeholder="Any questions or things we should know before the event..."
                  />
                </div>

                {/* Submit */}
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full px-8 py-4 bg-primary text-white font-semibold rounded-lg hover:bg-primary-hover transition-colors duration-200 font-body cursor-pointer disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    "RSVP for April 25"
                  )}
                </button>
              </form>
            )}
          </motion.div>
        </div>
      </section>

      {/* ── Parking Info ── */}
      <section className="pb-16 px-6 sm:px-12 lg:px-16">
        <div className="max-w-4xl mx-auto">
          <motion.div
            className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 sm:p-8"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, ease: "easeOut" as const }}
          >
            <div className="flex items-center gap-2 mb-4">
              <MapPin className="w-5 h-5 text-primary flex-shrink-0" />
              <h2 className="text-xl font-bold font-heading text-gray-800">
                Parking Info
              </h2>
            </div>

            <div className="bg-[#f7f4f0] border-l-4 border-[#a8c5a0] rounded-r-lg px-5 py-4 mb-5">
              <p className="font-semibold text-gray-800 font-body mb-1">
                🅿️ Parking Instructions
              </p>
              <p className="text-sm text-gray-700 font-body leading-relaxed">
                Please park <strong>across the street</strong> from our school
                at:{" "}
                <a
                  href="https://maps.app.goo.gl/Ga1wv5Cu33PTGyvM8"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-primary hover:underline"
                >
                  2801 Gattis School Rd, Round Rock, TX 78664
                </a>{" "}
                (Aquatic Center parking lot)
              </p>
            </div>

            <Image
              src="/assets/parking-map.png"
              alt="Parking map showing the Aquatic Center lot across from Sage Field School"
              width={800}
              height={450}
              className="w-full rounded-lg mb-5 object-cover"
            />

            <p className="text-sm text-gray-600 font-body leading-relaxed mb-1">
              We are an all weather school! Whether it rains or shines, we will
              be there enjoying the day!
            </p>
            <p className="text-sm text-gray-600 font-body leading-relaxed">
              We recommend kids pack some <strong>boots</strong> to enjoy
              whatever weather comes our way!
            </p>
          </motion.div>
        </div>
      </section>

      {/* ── FAQ ── */}
      <section className="pb-20 px-6 sm:px-12 lg:px-16">
        <div className="max-w-2xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, ease: "easeOut" as const }}
            className="text-center mb-10"
          >
            <span className="inline-block px-4 py-1.5 bg-badge-bg text-black text-xs font-semibold rounded-full mb-4">
              FAQ
            </span>
            <h2 className="text-2xl md:text-3xl font-bold font-heading text-gray-800">
              Frequently Asked Questions
            </h2>
          </motion.div>

          <div className="divide-y divide-gray-100 border border-gray-100 rounded-2xl overflow-hidden bg-white shadow-sm">
            {faqs.map((faq, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{
                  duration: 0.4,
                  delay: i * 0.05,
                  ease: "easeOut" as const,
                }}
              >
                <button
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="w-full text-left px-6 py-5 flex items-center justify-between gap-4 hover:bg-gray-50 transition-colors cursor-pointer"
                >
                  <span className="font-semibold text-gray-800 font-body text-sm">
                    {faq.q}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-primary shrink-0 transition-transform duration-200 ${
                      openFaq === i ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {openFaq === i && (
                  <div className="px-6 pb-5 text-sm text-gray-600 font-body leading-relaxed">
                    {faq.a}
                  </div>
                )}
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Our Programs ── */}
      <section className="pb-16 px-6 sm:px-12 lg:px-16">
        <div className="max-w-6xl mx-auto">
          {/* Badge */}
          <motion.div
            className="flex justify-start mb-4"
            initial={{ opacity: 0, y: -10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, ease: "easeOut" as const }}
          >
            <span className="inline-block px-6 py-2 bg-badge-bg text-black text-sm font-semibold rounded-full">
              Our Programs
            </span>
          </motion.div>

          {/* Heading */}
          <motion.h2
            className="text-3xl md:text-4xl font-bold text-black font-heading mb-10"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.1, ease: "easeOut" as const }}
          >
            Explore Our Programs
          </motion.h2>

          {/* Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {programs.map((program, index) => (
              <motion.div
                key={program.href}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{
                  duration: 0.6,
                  delay: 0.1 + index * 0.15,
                  ease: "easeOut" as const,
                }}
              >
                <div className="bg-white rounded-xl overflow-hidden shadow-sm border border-gray-100 hover:shadow-md transition-all duration-200 h-full flex flex-col">
                  {/* Banner image */}
                  <div className="relative h-48 w-full">
                    <Image
                      src={program.image}
                      alt={program.title}
                      fill
                      className="object-cover"
                    />
                  </div>

                  {/* Content area */}
                  <div className="p-6 flex flex-col flex-1">
                    {/* Enrollment badge */}
                    <Link
                      href="/apply"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-green-100 text-green-700 text-xs font-semibold rounded-full self-start mb-3 hover:bg-green-200 transition-colors"
                    >
                      <span className="w-1.5 h-1.5 bg-green-500 rounded-full"></span>
                      Enrollment is now open
                      <span>→</span>
                    </Link>

                    {/* Title */}
                    <h3 className="text-xl font-bold text-black font-heading mb-3">
                      {program.title}
                    </h3>

                    {/* Dates — highlighted pill */}
                    <div
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full ${program.dateBg} ${program.dateText} text-xs font-semibold mb-4 self-start`}
                    >
                      📅 {program.dates}
                    </div>

                    {/* Detail chips */}
                    <div className="flex flex-wrap gap-2 mb-4">
                      {program.details.map((detail) => (
                        <span
                          key={detail}
                          className="px-3 py-1 bg-gray-100 text-gray-700 text-xs font-medium rounded-full"
                        >
                          {detail}
                        </span>
                      ))}
                    </div>

                    {/* Description */}
                    <p className="text-sm text-text-gray font-body leading-relaxed mb-4 flex-1">
                      {program.description}
                    </p>

                    {/* Actions */}
                    <div className="flex items-center gap-4">
                      <Link
                        href={program.href}
                        className="text-primary font-semibold text-sm hover:underline"
                      >
                        Learn More
                      </Link>
                      {program.ctaLabel ? (
                        <button
                          onClick={() => setIsWaitlistOpen(true)}
                          className="px-4 py-2 bg-primary text-white text-sm font-semibold rounded-lg hover:bg-primary/90 transition-colors"
                        >
                          {program.ctaLabel}
                        </button>
                      ) : (
                        <Link
                          href="/apply"
                          className="px-4 py-2 bg-primary text-white text-sm font-semibold rounded-lg hover:bg-primary/90 transition-colors"
                        >
                          Enroll Now
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <WaitlistDialog
        isOpen={isWaitlistOpen}
        onClose={() => setIsWaitlistOpen(false)}
      />

      <MeetTheTeamSection />

      {/* ── Apply CTA ── */}
      <section className="pb-20 px-6 sm:px-12 lg:px-16">
        <div className="max-w-2xl mx-auto">
          <motion.div
            className="bg-primary/5 border border-primary/20 rounded-2xl p-8 text-center"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, ease: "easeOut" as const }}
          >
            <span className="inline-block px-5 py-1.5 bg-badge-bg text-black text-sm font-semibold rounded-full mb-4">
              Enrollment Open
            </span>
            <h2 className="text-2xl md:text-3xl font-bold font-heading text-gray-800 mb-3">
              Interested in your child attending Sage Field?
            </h2>
            <p className="text-gray-500 font-body mb-8 max-w-md mx-auto">
              We offer Summer 2026 and School Year 2026–2027 programs for
              curious learners ages 4–11. Apply today to secure your
              child&apos;s spot.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <a
                href="/apply"
                className="px-8 py-4 bg-primary text-white font-semibold rounded-lg hover:bg-primary-hover transition-colors duration-200 font-body"
              >
                Apply for a Program
              </a>
              <button
                onClick={() => setContactOpen(true)}
                className="px-8 py-4 border-2 border-gray-300 text-gray-700 font-semibold rounded-lg hover:border-primary hover:text-primary transition-colors duration-200 font-body cursor-pointer"
              >
                Have Questions?
              </button>
            </div>
          </motion.div>
        </div>
      </section>

      <WaitlistDialog
        isOpen={contactOpen}
        onClose={() => setContactOpen(false)}
      />
      <Footer />
      <FloatingSMSButton />
    </div>
  );
}
