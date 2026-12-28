// 2026-2027 Community Agreement (contract 9), from the Round Rock PDF.
//
// Legal copy: do not edit the wording without sign-off. Once families have signed
// it, changed wording needs a new contract ID, because signatures only record a
// contract and section number (see app/types/enrollment-signatures.ts).
//
// The mobile app can't import from here, so it keeps an identical copy in
// apps/mobile/src/features/forms/content/communityAgreement2026.ts.
// scripts/tests/community-agreement.test.mjs fails if the two files differ.

export interface AgreementBlock {
  title: string;
  paragraphs: string[];
  bullets?: string[];
  /** Ordered steps, shown as 1. 2. 3. */
  numbered?: string[];
  /** Two-column table rows. */
  rows?: { label: string; value: string }[];
  afterBullets?: string[];
  subsections?: AgreementBlock[];
}

export interface AgreementSection extends AgreementBlock {
  /** Saved as `section_id` with the signature. */
  id: number;
}

/** Shown above the first section. Not signed. */
export const COMMUNITY_AGREEMENT_2026_INTRO: AgreementBlock[] = [
  {
    title: "Welcome to Our Community",
    paragraphs: [
      "Dear Sage Field Families and Team,",
      "Welcome to the 2026-2027 school year at our home at 2760 Gattis School Rd, Round Rock, TX 78664. We are so glad you are here. Sage Field is more than a place where children learn. It is a small, close-knit community of children, families, and educators who share a commitment to curiosity, kindness, and growing together.",
      "A community like ours does not happen by accident. It is built every day through how we speak to one another, how we handle disagreements, and how we show up for each other and for the children in our care. This Community Agreement describes what that looks like in practice. It applies equally to families and to staff, because every adult on our campus is a role model.",
      "Please read it carefully, talk it through with everyone in your household who will be part of school life, and reach out to the director with any questions before you sign. Thank you for trusting us with your children and for helping us build something wonderful together.",
      "Warmly,",
      "The Sage Field Team",
    ],
    subsections: [
      {
        title: "Who We Are",
        paragraphs: [
          "Sage Field is an outdoor-based microschool offering small-group, project-driven learning for children ages 4 to 11. We combine academic instruction with hands-on exploration, outdoor education, and community-centered learning. We are a private school, not a daycare or a traditional school. Families who enroll agree to embrace our philosophy, structure, and community expectations.",
        ],
      },
      {
        title: "Our Shared Values",
        paragraphs: [
          "Everything in this agreement grows from five simple values we hope every child sees modeled by the adults around them:",
        ],
        rows: [
          { label: "Safety", value: "Every child and adult feels physically and emotionally safe." },
          { label: "Respect", value: "We treat each person with dignity, especially when we disagree." },
          { label: "Honesty", value: "We speak truthfully, directly, and kindly." },
          { label: "Care", value: "We look after one another, our land, and our shared spaces." },
          { label: "Partnership", value: "Families and educators work together on behalf of children." },
        ],
      },
    ],
  },
  {
    title: "About This Agreement",
    paragraphs: ["Why we have it, who it covers, and where it applies."],
    subsections: [
      {
        title: "Purpose",
        paragraphs: [
          "This agreement sets out the shared standards of conduct that keep Sage Field safe, respectful, and thriving. It gives everyone the same clear picture of what we expect from one another, so that small concerns can be handled early and fairly, and so that children always experience a calm and caring environment.",
        ],
      },
      {
        title: "Who It Applies To",
        paragraphs: [],
        bullets: [
          "Families: every parent, guardian, and caregiver of an enrolled student, along with any adult listed as an authorized pickup.",
          "Staff: every employee, educator, contractor, aide, and approved volunteer working with Sage Field.",
          "Guests: family members, friends, and visitors are expected to follow these standards while on campus or at school events. The family or staff member who invites them is responsible for sharing these expectations.",
        ],
      },
      {
        title: "Where It Applies",
        paragraphs: ["These standards apply anywhere the Sage Field community gathers or communicates, including:"],
        bullets: [
          "Our campus in Round Rock, including drop-off and pickup areas and parking",
          "Field Fridays, field trips, community events, and family gatherings",
          "The Sage Field Mobile App, parent portal, email, text, and phone communication",
          "Social media, online groups, and family group chats that involve the school community",
        ],
      },
    ],
  },
];

/**
 * The sections a parent signs. IDs 1-7 match the PDF's section numbers. ID 8 is the
 * PDF's Section 9 (Acknowledgment): its Section 8 is for staff and isn't signed here.
 */
export const COMMUNITY_AGREEMENT_2026_SECTIONS: AgreementSection[] = [
  {
    id: 1,
    title: "1. Core Community Commitments",
    paragraphs: [
      "As a member of the Sage Field Private School community — whether as a family or staff member — I commit to upholding the following values and behaviors that make our community safe, respectful, and thriving:",
    ],
    bullets: [
      "Respect for All People: I will treat every child, parent, caregiver, and staff member with dignity and respect — regardless of background, ability, race, religion, family structure, or any other characteristic. I will not make derogatory remarks, engage in exclusionary behavior, or tolerate discrimination of any kind.",
      "Honest and Constructive Communication: I will communicate concerns directly, honestly, and respectfully. I will not gossip about other families or staff, spread rumors, or discuss community conflicts in front of children. If I have a concern, I will bring it to the appropriate person (staff member or director) through the proper channels.",
      "Support for Children's Learning and Wellbeing: I understand that children learn best in emotionally safe environments. I will not undermine staff authority, second-guess educators in front of children, or create tension that disrupts the learning environment. I trust the Sage Field team to make thoughtful educational decisions.",
      "Care for Shared Spaces and Property: I will model and encourage responsible care for all shared materials, outdoor spaces, and facilities. I will not damage, misuse, or allow my child to damage school property.",
      "Digital and Social Media Conduct: I will not post negative, disparaging, or identifying content about Sage Field staff, families, or children on social media or in online groups. If I have concerns or feedback, I will raise them directly with the director — not publicly online.",
      "Active Community Participation: I understand that Sage Field is a community — not just a service provider. I will show up, engage, and contribute to a positive culture. This includes volunteering when asked, attending community events, and supporting other families when I can.",
    ],
  },
  {
    id: 2,
    title: "2. Living Our Commitments Day to Day",
    paragraphs: ["What the Core Community Commitments look like on campus, at events, and in everyday moments."],
    subsections: [
      {
        title: "Modeling for Children",
        paragraphs: [
          "Children learn how to treat people by watching the adults around them. While on campus or at any school event, all adults agree to:",
        ],
        bullets: [
          "Use calm voices and kind words with children and adults alike, including their own children.",
          "Never physically discipline, yell at, or shame any child on campus or at school events.",
          "Leave the guidance of other families' children to staff. If you see a concern involving another child, tell a staff member rather than correcting the child yourself.",
          "Keep adult conversations about conflicts, finances, health, or other sensitive topics out of children's hearing.",
        ],
      },
      {
        title: "Campus Safety and Shared Spaces",
        paragraphs: [],
        bullets: [
          "Follow posted traffic patterns, drive slowly, and keep the drop-off line moving.",
          "Release children only through the authorized pickup process. Staff will ask for photo ID from any adult they do not know, and families agree to support this without frustration.",
          "All visitors sign in, show ID if staff do not know them, and are escorted while on campus.",
          "Smoking, vaping, alcohol, and illegal substances are not permitted on campus or at school events.",
          "Treat our land, gardens, animals, tools, and building with care, return borrowed materials, and report damage or hazards to staff promptly.",
        ],
      },
      {
        title: "Privacy and Confidentiality",
        paragraphs: ["In a small school, we often know a lot about one another. We protect that trust by agreeing to:"],
        bullets: [
          "Keep information about other children, including behavior, learning, health, and family matters, private.",
          "Not photograph, record, screenshot, or share images of other families' children without their permission.",
          "Understand that staff will not share details about another child or family, including the outcome of a behavior incident that involved your child. We ask families to trust that it is being handled.",
        ],
      },
      {
        title: "Health, First Aid, and Medication",
        paragraphs: [],
        bullets: [
          "Basic first aid: By signing this agreement, families give Sage Field staff permission to provide basic first aid, including but not limited to cleaning wounds, bandages, ice packs, and over-the-counter topical products such as antibiotic ointment, burn relief gel, anti-itch cream, sunscreen, and insect repellent. We let families know the same day.",
          "Allergies: Please tell the director in writing about any allergies or products your child should not use.",
          // The last sentence is not in the PDF. It was approved so this matches the Health Form and Medication Plan.
          "Medication: Sage Field staff do not administer prescription or over-the-counter medication. If your child needs medication during the school day, a parent, guardian, or another adult you designate must give it, as outlined in our medication policy. The only exception is for life-saving emergency medications (e.g., EpiPen, inhaler) with prior written authorization.",
          "Emergencies: In a medical emergency, staff call 911 first, give any first aid needed, and then call the family.",
        ],
      },
      {
        title: "Emergency Medical Information",
        paragraphs: [
          // Replaces the PDF's fill-in table: the Health Form already requires these details.
          "Your child's doctor, doctor phone, and preferred hospital are collected in the Emergency Contact, Health, and Immunization Form.",
          "By initialing below, I approve Sage Field staff to call 911, give basic first aid, follow these emergency procedures for my child, and share this information with emergency responders.",
        ],
      },
    ],
  },
  {
    id: 3,
    title: "3. Communication Standards",
    paragraphs: ["Clear, respectful communication is the foundation of trust between families and educators."],
    subsections: [
      {
        title: "Our Channels",
        paragraphs: [],
        rows: [
          { label: "Daily questions, absences, and updates", value: "Sage Field Mobile App or parent portal" },
          { label: "Your child's learning or group experience", value: "Your child's lead educator" },
          { label: "Concerns involving staff or unresolved issues", value: "The director, in writing or by meeting request" },
          { label: "Billing questions", value: "The director by email, before contacting your bank" },
          { label: "Emergencies during the school day", value: "Call the school directly" },
        ],
      },
      {
        title: "Response Times",
        paragraphs: [],
        bullets: [
          "Educators reply to messages within one business day.",
          "Families are asked to respond to important school messages within 72 hours on school days.",
          "Families receive SLP progress updates three times during the school year, along with informal check-ins.",
        ],
      },
      {
        title: "Communicating Well",
        paragraphs: [],
        bullets: [
          "Please use school channels rather than staff members' personal phone numbers or personal social media accounts.",
          "Drop-off and pickup are busy times focused on children. For anything longer than a quick hello, please request a meeting.",
          "Write messages the way you would speak in person: specific, calm, and kind. If a message feels hard to write, a conversation may be better.",
          "Bring concerns to the person who can address them, not to other families first.",
        ],
      },
    ],
  },
  {
    id: 4,
    title: "4. Community Participation",
    paragraphs: [
      "Sage Field is a community, and family involvement makes us stronger.",
      "Throughout the school year, families will be invited to community events, family gatherings, workdays, and celebrations. We ask every family to show up when they can, volunteer when asked, and look for ways to support other families, especially those who are new to Sage Field.",
    ],
    bullets: [
      "A volunteer program, including expectations, background check requirements, and hours, will be shared with families separately.",
      "Volunteers working with children follow staff direction and the same standards of conduct as staff.",
      "Field Fridays and special events each have their own participant agreement.",
    ],
    subsections: [
      {
        title: "Digital and Social Media Guidelines",
        paragraphs: ["These guidelines expand on the Digital and Social Media Conduct commitment in Section 1."],
        bullets: [
          "Family group chats and online groups are wonderful for connection, carpools, and playdates. They are not the place to discuss concerns about staff, other families, or other children.",
          "Do not post photos, names, or identifying details of other people's children without their family's permission.",
          "Your child's photo consent level (Full, Limited, or None) is honored for their whole enrollment. Even with Full consent, children's faces are covered on school social media.",
          "If you see something online about the school that concerns you, please bring it to the director rather than responding publicly.",
        ],
      },
    ],
  },
  {
    id: 5,
    title: "5. Unacceptable Behaviors (Zero Tolerance)",
    paragraphs: [
      "The following behaviors are not acceptable in our community and may result in immediate disenrollment or termination of the staff relationship:",
    ],
    bullets: [
      "Physical aggression or threats toward any child, parent, or staff member",
      "Verbal abuse, harassment, or intimidation of staff or families",
      "Discrimination or hate speech of any kind",
      "Deliberate damage to school property",
      "Sharing private information about other families or children without consent",
      "Attempting to organize other families against staff or school leadership",
      "Persistent violations of this agreement after being formally warned",
      "Bringing weapons onto campus or to school events, or being under the influence of alcohol or illegal substances while caring for or around children",
    ],
  },
  {
    id: 6,
    title: "6. Conflict Resolution Process",
    paragraphs: [
      "We recognize that disagreements will sometimes arise. When they do, we ask that all parties follow this process:",
    ],
    bullets: [
      "Step 1 — Direct Conversation: Address the issue directly and respectfully with the person involved, when safe and appropriate to do so.",
      "Step 2 — Staff Involvement: If the issue involves a child's experience or classroom dynamic, bring it to the lead educator first.",
      "Step 3 — Director Review: If the issue is unresolved or involves a staff member, bring it to the director in writing or by requesting a meeting.",
      "Step 4 — Formal Resolution: The director will review the situation, speak with all involved parties, and make a final decision. That decision is binding.",
    ],
    afterBullets: [
      "Bypassing this process — for example, by confronting another parent or staff member publicly or escalating directly to legal threats without first attempting resolution — is itself a violation of this agreement.",
    ],
    subsections: [
      {
        title: "Helpful Tips for Working Through a Concern",
        paragraphs: [],
        bullets: [
          "Choose the right moment. Ask for a time to talk rather than raising a concern at drop-off, at pickup, or in front of children.",
          "Start with what you observed. Share specific facts and how they affected you or your child, then share what you are hoping for.",
          "Put it in writing when you reach Step 3. A short email to the director with what happened, who was involved, the steps you have already taken, and the outcome you would like helps us respond quickly and fairly.",
          "Keep it private. While a concern is being worked through, please do not discuss it with other families or online.",
        ],
      },
    ],
  },
  {
    id: 7,
    title: "7. When the Agreement Is Not Upheld",
    paragraphs: [
      "Our goal is always repair and growth. These steps give everyone a fair chance to do better.",
      "Except for the zero-tolerance behaviors in Section 5, which may lead to immediate action, the director will generally respond to concerns about adult conduct in this order:",
    ],
    numbered: [
      "Friendly reminder. A private conversation to name the concern and point back to this agreement.",
      "Formal written warning. A written notice describing the concern and the change that is expected.",
      "Meeting and written plan. A meeting with the director to agree on a written plan. Continued participation in the community depends on following the plan.",
      "Disenrollment or termination. If concerns continue after a formal warning, the family's enrollment or the staff relationship may end.",
    ],
    afterBullets: [
      "Any tuition owed when enrollment ends is governed by the Enrollment Agreement. When a situation presents an immediate safety risk, the director may act right away at their discretion to protect children and staff.",
    ],
    subsections: [
      {
        title: "What You Can Expect From Sage Field",
        paragraphs: ["This agreement goes both ways. In return, the Sage Field team commits to:"],
        bullets: [
          "Treat every family with warmth, respect, and fairness.",
          "Communicate clearly and promptly, and tell you when something important happens with your child.",
          "Listen to concerns with an open mind and follow the same Conflict Resolution Process we ask of you.",
          "Protect your family's privacy and your child's information.",
          "Give reasonable notice, generally 30 days, before changing policies, unless health or safety requires faster action.",
        ],
      },
    ],
  },
  {
    id: 8,
    title: "8. Acknowledgment and Agreement",
    paragraphs: [
      "By signing this agreement, I acknowledge that I have read, understood, and agree to uphold the community standards described above. I understand that my participation in the Sage Field Private School community — as a family or staff member — comes with a shared responsibility to protect and nurture the culture we are building together. I agree that violations of this agreement may result in consequences up to and including disenrollment of my child or termination of my employment or contractor relationship with Sage Field Private School.",
    ],
  },
];

/** The PDF's Section 8. Shown just before the acknowledgment. Not signed by parents. */
export const COMMUNITY_AGREEMENT_2026_STAFF: AgreementBlock = {
  title: "Additional Commitments for Staff",
  paragraphs: ["Staff, contractors, aides, and volunteers hold a special position of trust with children and families."],
  bullets: [
    "Professional boundaries: Keep relationships with families warm and professional, and use school channels for school communication.",
    "Confidentiality: Never discuss one family's child, health, behavior, finances, or circumstances with another family.",
    "Child safety: Follow all supervision, safety, and emergency procedures, and report any suspected abuse or neglect as required by Texas law.",
    "One team: Raise disagreements about school decisions privately with the director, never in front of children or families.",
    "Readiness: Keep required training and certifications, such as First Aid and CPR where applicable, current throughout the school year.",
  ],
};

/** Applies to everyone. Shown just before the acknowledgment, which covers it. */
export const COMMUNITY_AGREEMENT_2026_TERM: AgreementBlock = {
  title: "Term and Updates",
  paragraphs: [
    "This agreement is effective for the 2026-2027 school year and is renewed each year at enrollment or re-enrollment. Sage Field may update it with reasonable notice, generally 30 days, unless health or safety requires faster action. When it changes, we will email families and staff and ask everyone to sign the new acknowledgment.",
  ],
};

/**
 * Health Form topical-products policy that goes with this agreement (contract 3,
 * section 6). Families who signed the earlier policy (section 2) keep that wording.
 */
export const TOPICAL_POLICY_2026 =
  "Sage Field Private School staff may provide basic first aid, including but not limited to cleaning wounds, bandages, ice packs, and over-the-counter topical products such as antibiotic ointment, burn relief gel, anti-itch cream, sunscreen, and insect repellent. We let families know the same day. Please tell the director in writing about any allergies or products your child should not use. By initialing below, you acknowledge and agree to this policy.";
