// 2026-2027 enrollment policies (contracts 10, 11 and 12), from the Round Rock PDFs.
//
// Legal copy: do not edit the wording without sign-off. Once families have signed a
// policy, changed wording needs a new contract ID, because signatures only record a
// contract and section number (see app/types/enrollment-signatures.ts).
//
// The mobile app can't import from here, so it keeps an identical copy in
// apps/mobile/src/features/forms/content/enrollmentPolicies2026.ts.
// scripts/tests/enrollment-policies.test.mjs fails if the two files differ.

import type { AgreementBlock } from "./communityAgreement2026";

export interface EnrollmentPolicy {
  contractId: number;
  title: string;
  /** Opening paragraphs, shown without a heading. */
  intro: string[];
  sections: AgreementBlock[];
  /** Read with the child, who may add their own name. Never required. */
  childPromise?: AgreementBlock;
  /** What the parent signs. */
  acknowledgment: AgreementBlock;
  /** Must be answered before signing. Saved with the signature. */
  question?: { label: string; hint: string };
  sources?: string[];
}

export const ANTI_BULLYING_POLICY: EnrollmentPolicy = {
  contractId: 10,
  title: "Anti-Bullying and Behavior Escalation Policy",
  intro: [
    "Dear Families,",
    "Every child deserves to feel safe, respected, and cared for at school. This policy explains how Sage Field prevents bullying, how you can raise a concern, and what happens when a child’s behavior affects others. We always start with your child and your family, and we use removal only when safety requires it.",
  ],
  sections: [
    {
      title: "1. What This Policy Covers",
      paragraphs: [
        "This policy applies to every student, in the classroom, outdoors, on field trips, during extended care and Friday enrichment, and in school messages and online groups. Expectations for adults in our community are covered in the Community Agreement.",
      ],
    },
    {
      title: "2. What We Mean",
      paragraphs: [],
      bullets: [
        "Bullying: Repeated unwanted behavior, in words, actions, or online, where one child has or gains power over another and causes harm or fear. It includes teasing, exclusion, spreading rumors, taking belongings, and physical aggression.",
        "Conflict: A disagreement between peers of similar power that is not repeated or targeted. Our educators coach children through it, and it is a normal part of learning to get along.",
        "Harassment: Unwelcome behavior based on a child’s race, religion, ability, sex, family structure, or another characteristic.",
        "Retaliation: Punishing or targeting anyone for reporting a concern.",
      ],
    },
    {
      title: "3. Our Shared Expectations",
      paragraphs: [],
      bullets: [
        "Every child is treated with respect, and our educators keep every child safe.",
        "We teach children to tell a trusted adult when they see or feel unsafe behavior. Please encourage this at home too.",
        "Our educators step in right away, stay calm, and teach children what to do next.",
        "We ask families to speak respectfully and follow the conflict resolution steps in the Community Agreement.",
      ],
    },
    {
      title: "4. How to Report a Concern",
      paragraphs: ["Anyone can report a concern: your child, you, an educator, or a volunteer."],
      bullets: [
        "Tell your child’s lead educator in person, send a message in the Sage Field Mobile App, or email the director.",
        "You can report something after it happened. You do not need proof first.",
        "If your concern is about an educator, please go to the director. If it is about the director, please go to the second reviewer.",
        "We write down every report the day we receive it.",
        "Retaliation against anyone who reports is not allowed and is treated as a violation of this policy.",
      ],
    },
    {
      title: "5. How We Respond",
      paragraphs: [],
      numbered: [
        "We make it safe. We separate children if needed and check on anyone who was hurt.",
        "We gather the facts. The lead educator speaks with each child separately and calmly, then with any adults who saw what happened.",
        "We respond to the behavior using the escalation chart in Section 6.",
        "We support everyone. We check in with the child who was affected, the child who caused harm, and the group.",
        "We contact you. If your child was involved, we will reach out through the app, a call, or a meeting within one school day.",
        "We follow up. We check in again after one week and after four weeks to make sure the behavior has stopped.",
      ],
      afterBullets: ["To protect every family’s privacy, we do not share the names or details of other children involved."],
    },
    {
      title: "6. Escalation Chart",
      paragraphs: [
        "This chart shows how we respond as behavior becomes more serious, and how you will hear from us at each level.",
        "We may start at any level when safety requires it. A child does not have to move through every level.",
      ],
      subsections: [
        {
          title: "1. Coaching",
          paragraphs: [],
          rows: [
            { label: "What it looks like", value: "Minor, one-time unkind words or actions, rough play, grabbing" },
            { label: "Response", value: "Pause, name the harm, practice a repair, and reconnect" },
            { label: "Who", value: "Lead educator" },
            { label: "Family notice", value: "Mention at pickup or in the app if it affects another child" },
          ],
        },
        {
          title: "2. Restorative conversation",
          paragraphs: [],
          rows: [
            { label: "What it looks like", value: "Repeated unkindness, exclusion, teasing, or a first act of aggression" },
            { label: "Response", value: "Restorative conversation with the child, a plan to repair harm, and a support plan" },
            { label: "Who", value: "Lead educator and director" },
            { label: "Family notice", value: "App message and a parent meeting" },
          ],
        },
        {
          title: "3. Formal written warning",
          paragraphs: [],
          rows: [
            { label: "What it looks like", value: "Behavior repeats after Level 2, bullying, deliberate property damage, or unsafe behavior" },
            { label: "Response", value: "Written warning, written support plan, and clear next steps" },
            { label: "Who", value: "Director" },
            { label: "Family notice", value: "Meeting and a copy of the warning" },
          ],
        },
        {
          title: "4. Suspension",
          paragraphs: [],
          rows: [
            { label: "What it looks like", value: "Unsafe or disruptive behavior repeats after a written warning, or a serious safety incident" },
            { label: "Response", value: "Temporary suspension with a re-entry meeting and plan" },
            { label: "Who", value: "Director, with the second reviewer" },
            { label: "Family notice", value: "Written notice before the suspension begins, when possible" },
          ],
        },
        {
          title: "5. Disenrollment",
          paragraphs: [],
          rows: [
            { label: "What it looks like", value: "The situation is still unresolved and community safety requires it" },
            { label: "Response", value: "Disenrollment, with two weeks’ notice unless there is an immediate safety concern" },
            { label: "Who", value: "Director, with the second reviewer" },
            { label: "Family notice", value: "Written notice and a meeting" },
          ],
        },
        {
          title: "Immediate",
          paragraphs: [],
          rows: [
            { label: "What it looks like", value: "Threats, harassment, hate speech, or serious physical harm (zero tolerance in the Community Agreement)" },
            { label: "Response", value: "Immediate removal from the program as needed, and immediate disenrollment if the director decides" },
            { label: "Who", value: "Director, with the second reviewer" },
            { label: "Family notice", value: "Same-day call, then written notice" },
          ],
        },
      ],
    },
    {
      title: "7. Fair Decisions and a Second Reviewer",
      paragraphs: ["Suspension and disenrollment are serious decisions, so we never make them alone."],
      bullets: [
        "The director names a second reviewer from School leadership.",
        "Before any Level 4, Level 5, or Immediate decision, the director and second reviewer review the facts, notes, and prior steps together.",
        "If a concern involves the director, the second reviewer leads the review.",
        "The director makes the final decision and records the reason in writing.",
      ],
    },
    {
      title: "8. How We Support Your Child",
      paragraphs: [],
      bullets: [
        "We use restorative practices: naming what happened, who was affected, and what will repair it.",
        "We teach regulation and problem-solving skills, such as calm-down spaces, words to use, and making choices.",
        "When behavior repeats, we create a written support plan with you that lists triggers, supports, and who will do what.",
        "For children with learning differences or IEP-type needs, we adjust expectations and supports, and we talk with you before moving up the chart.",
      ],
    },
    {
      title: "9. Supporting Your Child at Home",
      paragraphs: ["Children do best when home and school respond in the same calm, consistent way. Here are some ways you can help."],
      subsections: [
        {
          title: "If your child was hurt or bullied",
          paragraphs: [],
          bullets: [
            "Listen calmly and thank your child for telling you. Let them finish before asking questions.",
            "Name their feelings, such as “That sounds scary” or “You felt left out,” and remind them it is not their fault.",
            "Practice simple words they can use, like “Stop, I don’t like that,” and remind them which trusted adults they can go to at school.",
            "Let us know about changes you notice at home, such as trouble sleeping, worry about coming to school, or not wanting to talk about their day.",
            "Please do not contact the other child or their family. Bring concerns to us so we can address them fairly and privately.",
          ],
        },
        {
          title: "If your child caused harm",
          paragraphs: [],
          bullets: [
            "Stay calm and curious. Ask what happened and what they were feeling before and during it.",
            "Help your child think about how the other child may have felt, and talk about what they could do differently next time.",
            "Support the repair plan made at school, such as a kind note, a drawing, or a chance to play together again.",
            "Avoid harsh punishment at home for the same event. Children learn more from understanding and repair than from a second consequence.",
            "Share anything that may be affecting your child, such as changes in sleep, routines, or family life, so we can support them together.",
          ],
        },
        {
          title: "Every day",
          paragraphs: [],
          bullets: [
            "Talk often about kindness, including others, and what to do when someone is being unkind.",
            "Model respectful words and calm problem-solving in your own conversations, including those about school.",
            "Read stories together about friendship, feelings, and courage, and talk about the choices the characters make.",
            "Keep screen time supervised, and talk with your child about being kind online.",
            "Stay in touch with your child’s educator. Small check-ins help us catch concerns early.",
          ],
        },
      ],
    },
    {
      title: "10. Online Behavior",
      paragraphs: [
        "We ask families and students not to post negative, disparaging, or identifying content about children, families, or staff on social media or in online groups. Please bring concerns directly to the director. Posts that break the Community Agreement can lead to the steps in this policy.",
      ],
    },
    {
      title: "11. Records and Privacy",
      paragraphs: [
        "We keep a written record of more serious incidents in your child’s file. These records are shared only with School leadership and your family.",
      ],
    },
  ],
  acknowledgment: {
    title: "12. Parent Acknowledgment",
    paragraphs: ["I have read this Anti-Bullying and Behavior Escalation Policy and understand it."],
  },
};

export const ZERO_TOLERANCE_POLICY: EnrollmentPolicy = {
  contractId: 11,
  title: "Zero Tolerance Behavior Acknowledgment",
  intro: [
    "At Sage Field, every child deserves to feel safe in their body, their heart, and their learning space. Most behavior is a chance to teach, and we always start with coaching and repair. A few behaviors, however, put other children at risk, and we respond to them right away. This form explains those behaviors, what happens if they occur, and how you can help your child practice safe bodies and safe hands at home.",
  ],
  sections: [
    {
      title: "What Safe Bodies Look Like at Sage Field",
      paragraphs: [],
      rows: [
        { label: "Safe hands", value: "Hands are for helping, building, and playing gently." },
        { label: "Safe bodies", value: "We keep our hands, feet, and objects to ourselves." },
        { label: "Safe space", value: "We respect each person’s personal space and ask before touching." },
        { label: "Safe words", value: "We use kind words, and we say “Stop, I don’t like that” when something feels wrong." },
        { label: "Safe choices", value: "When we feel big feelings, we take a break and ask a grown-up for help." },
      ],
    },
    {
      title: "Zero Tolerance Behaviors",
      paragraphs: ["The following behaviors are not allowed at school, on field trips, or at any Sage Field event:"],
      bullets: [
        "Hitting, kicking, biting, choking, or any physical aggression meant to hurt someone",
        "Using objects, such as sticks, rocks, or tools, to hurt or threaten someone",
        "Threats to harm another child or adult",
        "Inappropriate touching or inappropriate behavior toward another child",
        "Inappropriate language or gestures, including slurs or hate speech",
        "Harassment or targeted bullying of another child",
        "Bringing anything to school that could be used as a weapon",
      ],
    },
    {
      title: "What Happens Next",
      paragraphs: [],
      numbered: [
        "Your child is kept safe and calm. An educator calmly removes your child from the group to a safe space with an adult, and checks on any child who was affected.",
        "We call you the same day. Depending on what happened, we may ask you to pick up your child right away.",
        "The director reviews it. The director and a second reviewer look at the facts together, and you receive written notice.",
        "We decide on next steps. Outcomes may include a re-entry meeting and written support plan, a suspension, or immediate disenrollment.",
      ],
      afterBullets: [
        "We consider each child’s age, development, and needs, and we work alongside families to help children learn and grow. Safety, however, always comes first. A zero tolerance behavior does not need to move through each level of our escalation chart.",
      ],
    },
    {
      title: "Supporting Safe Bodies and Hands at Home",
      paragraphs: [
        "Children learn safe bodies through practice, repetition, and seeing the adults around them model it. Here are some ways to help:",
      ],
      bullets: [
        "Practice the words. Use simple, repeatable phrases like “Hands are for helping, not hurting” and “My body, my space.”",
        "Build a calm-down toolbox. Practice deep breaths, squeezing a pillow, counting to ten, or asking for a break when feelings get big.",
        "Role-play tricky moments. Act out what to do when someone takes a toy or says something unkind: say “Stop,” walk away, and find a grown-up.",
        "Teach personal space. Talk about everyone’s “bubble,” and practice asking before hugs, high-fives, or other touch.",
        "Talk about body safety. Our bodies belong to us. Teach that private areas are private, and that your child should always tell a trusted grown-up if something feels uncomfortable.",
        "Model calm responses. Children learn safe hands best when the adults around them respond to big feelings with calm voices and gentle hands.",
        "Notice the good. Praise specific safe choices, like “You walked away when you were frustrated. That was a safe choice.”",
        "Watch what they watch. Limit shows and games with hitting, fighting, or unkind behavior, especially for younger children.",
        "Partner with us. Let us know about changes at home, triggers, or strategies that work, so we can support your child the same way at school.",
      ],
    },
  ],
  childPromise: {
    title: "My Safe Body Promise",
    paragraphs: ["Please read this form with your child in words that fit their age. Your child may type their name below."],
    bullets: [
      "I will keep my hands, feet, and body safe.",
      "I will use kind words.",
      "I will respect other people’s space.",
      "When I feel big feelings, I will ask a grown-up for help.",
    ],
  },
  acknowledgment: {
    title: "Acknowledgment",
    paragraphs: [
      "I have read this Zero Tolerance Behavior Acknowledgment and the Anti-Bullying and Behavior Escalation Policy. I understand the behaviors listed above and the consequences that may follow, including immediate removal, suspension, or disenrollment.",
    ],
  },
};

const LOOKS_LIKE = "At Sage Field this might look like";
const KEEP_SAFE = "How we keep it safe";

export const RISKY_PLAY_POLICY: EnrollmentPolicy = {
  contractId: 12,
  title: "Risky Play Acknowledgment",
  intro: [
    "At Sage Field, children climb, balance, run downhill, build with real tools, and test their own limits outdoors. We call this risky play, and we encourage it on purpose. Children only learn what their bodies can do, and where their boundaries are, by practicing. This form explains why risky play matters, how we keep it safe, and what you can expect.",
  ],
  sections: [
    {
      title: "Risk Is Not the Same as Hazard",
      paragraphs: [
        "A risk is a challenge a child can see, judge, and choose to take on, like climbing a little higher on a log or crossing a stream on stepping stones.",
        "We support risks. Children decide how far to go, with an educator nearby.",
        "A hazard is a danger a child cannot see or judge, like a broken branch, sharp debris, or a loose board.",
        "We remove hazards. Staff check play spaces daily and fix or close off anything unsafe.",
      ],
    },
    {
      title: "What the Research Shows",
      paragraphs: [],
      bullets: [
        "Healthier, more active children. A 2015 systematic review of 21 studies found that risky outdoor play had overall positive effects on children’s health, most often physical activity, along with social health and behavior (Brussoni et al., 2015).",
        "Creativity, social skills, and resilience. The same research found that play spaces where children could take risks led to more play time, more social interaction, more creativity, and greater resilience.",
        "Better judgment and confidence. In one study, children who took part in a 14-week risky play program got better at spotting and handling risks, gained self-esteem, and became less sensitive to conflict.",
        "Learning to manage fear. Researchers suggest that facing small, manageable fears in play helps children grow used to things that might otherwise make them anxious, such as heights (Sandseter and Kennair, 2011).",
      ],
    },
    {
      title: "What Risky Play Looks Like at Sage Field",
      paragraphs: [
        "Researcher Ellen Sandseter grouped children’s risky play into six types. Here is how each one can show up in our day.",
      ],
      subsections: [
        {
          title: "Heights",
          paragraphs: [],
          rows: [
            { label: LOOKS_LIKE, value: "Climbing low trees, logs, and boulders; jumping off stumps" },
            { label: KEEP_SAFE, value: "Children climb only as high as they can get on their own" },
          ],
        },
        {
          title: "Speed",
          paragraphs: [],
          rows: [
            { label: LOOKS_LIKE, value: "Running down hills, racing, swinging, sliding" },
            { label: KEEP_SAFE, value: "Clear running zones away from paths and groups" },
          ],
        },
        {
          title: "Real tools",
          paragraphs: [],
          rows: [
            { label: LOOKS_LIKE, value: "Hammers, hand saws, garden tools, whittling for older children" },
            { label: KEEP_SAFE, value: "Taught step by step, used in a tool area with an adult present" },
          ],
        },
        {
          title: "Natural elements",
          paragraphs: [],
          rows: [
            { label: LOOKS_LIKE, value: "Mud, uneven ground, rocks, puddles, and weather play" },
            { label: KEEP_SAFE, value: "Daily site checks, plus clear boundaries near water" },
          ],
        },
        {
          title: "Rough-and-tumble",
          paragraphs: [],
          rows: [
            { label: LOOKS_LIKE, value: "Play wrestling, chasing, and tag" },
            { label: KEEP_SAFE, value: "Everyone agrees to play, and anyone can say “stop”" },
          ],
        },
        {
          title: "Exploring",
          paragraphs: [],
          rows: [
            { label: LOOKS_LIKE, value: "Building forts, finding hidden spots within our boundaries" },
            { label: KEEP_SAFE, value: "Clear boundaries, regular headcounts, and educators always nearby" },
          ],
        },
      ],
    },
    {
      title: "How We Keep Risky Play Safe",
      paragraphs: [],
      bullets: [
        "Children choose their own challenges. We never lift a child onto something they cannot reach themselves. If they got there on their own, they usually have the skill to get down.",
        "Educators coach, not rescue. Instead of “Be careful,” we ask questions like “Where will you put your foot next?” or “Is that branch strong enough?”",
        "We step in when it matters. Educators stop play right away if it becomes unsafe, if a child is past their skill, or if someone else could be hurt.",
        "Safe bodies still apply. Risky play follows our safe bodies and safe hands expectations at all times.",
        "Trained, certified staff. A CPR and First Aid certified adult is on site every day, and we follow the Emergency and Safety Playbook.",
      ],
    },
    {
      title: "Examples From the Field",
      paragraphs: ["These short examples show what risky play can look like as children grow their skills."],
      subsections: [
        {
          title: "The Balance Log",
          paragraphs: [
            "A five-year-old wanted to cross the long balance log but froze halfway. Her educator stayed close and asked, “What could help you feel steady?” She chose to scoot on her bottom. A week later, she walked it on her own and helped a younger friend try.",
          ],
        },
        {
          title: "The Hill",
          paragraphs: [
            "A group of children kept colliding at the bottom of the hill. Instead of ending the game, their educator asked what they could change. They created a “wait for the wave” rule on their own, and the collisions stopped.",
          ],
        },
        {
          title: "The Whittling Station",
          paragraphs: [
            "An eight-year-old practiced the whittling safety rules, such as always cutting away from the body and staying seated, until he could explain them to his educator. He earned his tool card and now carves with focus and care.",
          ],
        },
      ],
    },
    {
      title: "What to Expect",
      paragraphs: [],
      bullets: [
        "Bumps, scrapes, bruises, and muddy clothes are a normal part of active outdoor learning.",
        "We give basic first aid as described in the Community Agreement and let you know the same day.",
        "For anything more serious, we call you right away, and we call 911 first in an emergency.",
        "Please send weather-appropriate clothes and closed-toe shoes that can get dirty.",
      ],
    },
    {
      title: "Supporting Risky Play at Home",
      paragraphs: [],
      bullets: [
        "Swap “Be careful” for specific prompts: “Notice the rocks,” “Do you feel steady?” or “What’s your plan to get down?”",
        "Let your child try challenges at their own pace, and resist the urge to help before they ask.",
        "Praise effort and good thinking, like “You tested that branch before you climbed. That was smart.”",
        "Talk about feelings. Being a little scared is normal, and it is okay to choose not to do something today.",
      ],
    },
  ],
  acknowledgment: {
    title: "Acknowledgment",
    paragraphs: [
      "I have read this Risky Play Acknowledgment. I understand that risky play is part of the Sage Field program, that Sage Field takes reasonable steps to keep it safe, and that minor injuries such as bumps and scrapes may happen. I will tell the director in writing about any health condition or physical limit that affects my child’s play.",
    ],
  },
  question: {
    label: "Health conditions or physical limits to know about",
    hint: "Write “None” if none.",
  },
  sources: [
    "Brussoni, M., et al. (2015). What is the relationship between risky outdoor play and health in children? A systematic review. International Journal of Environmental Research and Public Health, 12(6), 6423–6454.",
    "Sandseter, E. B. H. (2007). Categorising risky play: How can we identify risk-taking in children’s play? European Early Childhood Education Research Journal, 15(2), 237–252.",
    "Sandseter, E. B. H., and Kennair, L. E. O. (2011). Children’s risky play from an evolutionary perspective: The anti-phobic effects of thrilling experiences. Evolutionary Psychology, 9(2), 257–284.",
  ],
};

export const ENROLLMENT_POLICIES: EnrollmentPolicy[] = [ANTI_BULLYING_POLICY, ZERO_TOLERANCE_POLICY, RISKY_PLAY_POLICY];

export function enrollmentPolicyFor(contractId: number): EnrollmentPolicy | undefined {
  return ENROLLMENT_POLICIES.find((p) => p.contractId === contractId);
}
