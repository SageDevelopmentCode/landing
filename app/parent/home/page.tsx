import {
  createServerSupabaseClient,
  createAdminClient,
} from "@/app/lib/supabase-server";
import { getOnboardingProgress } from "@/app/actions/getOnboardingProgress";
import { getPublishedActivities } from "@/app/actions/activities";
import { computePaidDates } from "@/app/lib/compute-paid-dates";
import { getConferenceTeacherAssignments } from "@/app/lib/get-conference-teacher-assignments";
import { getConferenceBookings } from "@/app/lib/get-conference-bookings";
import { withEventAuthors, type CalendarEventAuthor } from "@/app/lib/calendar-event-authors";
import { getTeacherFavorites } from "@/app/lib/get-teacher-favorites";
import { getPublishedNewslettersList } from "@/app/actions/newsletter";
import ParentHeaderRight from "@/app/parent/components/ParentHeaderRight";
import { redirect } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import Footer from "@/app/components/Footer";
import DashboardNav from "@/app/parent/dashboard/DashboardNav";
import DashboardHeader from "@/app/parent/dashboard/DashboardHeader";
import SharedAccessBanner from "@/app/parent/dashboard/SharedAccessBanner";
import HomePageClient from "./HomePageClient";
import type {
  PaidHomeschoolByStudent,
  PaidAftercareByStudent,
  PaidFunFridayByStudent,
  SummerEnrollment,
  HomeschoolDropInApp,
  SchoolYearOnlyApp,
  PaidSchoolYearByStudent,
  StripeTransaction,
} from "@/app/parent/billing/page";
import type { StudentDefaultPreference } from "@/app/parent/preferences/page";

export type HomeStudent = {
  id: string;
  child_legal_name: string;
  child_grade: string | null;
  profile_image_url: string | null;
};

export type HomeCheckIn = {
  id: string;
  student_id: string;
  checked_in_at: string;
};

export type HomeEvent = {
  id: string;
  title: string;
  event_date: string;
  is_all_day: boolean;
  start_time: string | null;
  end_time: string | null;
  color: string;
  category: string | null;
  author?: CalendarEventAuthor | null;
};

export type HomePendingPayment = {
  id: string;
  student_id: string | null;
  program: string;
  label: string;
  amount_cents: number | null;
  created_at: string;
};

export type HomeReferral = {
  id: string;
  referred_email: string | null;
  status: string;
  created_at: string;
};

export type StudentMap = Record<string, { name: string; profileImageUrl: string | null }>;

export type {
  PaidHomeschoolByStudent,
  PaidAftercareByStudent,
  PaidFunFridayByStudent,
  SummerEnrollment,
  HomeschoolDropInApp,
  SchoolYearOnlyApp,
  PaidSchoolYearByStudent,
};

export default async function ParentHomePage() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const adminClient = createAdminClient();
  const todayISO = new Date().toISOString().slice(0, 10);

  const { data: grant } = await adminClient
    .schema("parent_app")
    .from("dashboard_access_grants")
    .select("owner_id")
    .eq("grantee_id", user.id)
    .eq("status", "active")
    .maybeSingle();

  const effectiveParentId = grant?.owner_id ?? user.id;

  const [{ data: adminUser }, { data: studentsData }, { data: enrolledCheck }] = await Promise.all([
    adminClient
      .schema("admin")
      .from("users")
      .select("full_name, profile_image_url")
      .eq("id", user.id)
      .single(),
    adminClient
      .schema("admin")
      .from("students")
      .select("id, child_legal_name, child_grade, profile_image_url")
      .eq("parent_id", effectiveParentId)
      .eq("is_deleted", false),
    adminClient
      .schema("parent_app")
      .from("applications")
      .select("id")
      .eq("user_id", effectiveParentId)
      .eq("status", "enrolled")
      .limit(1),
  ]);

  const students: HomeStudent[] = (studentsData ?? []) as HomeStudent[];
  const isSharedAccess = !!grant;

  let primaryOwnerName: string | null = null;
  if (isSharedAccess) {
    const { data: ownerUser } = await adminClient
      .schema("admin")
      .from("users")
      .select("full_name")
      .eq("id", effectiveParentId)
      .single();
    primaryOwnerName = ownerUser?.full_name ?? null;
  }

  if ((enrolledCheck ?? []).length === 0) redirect("/parent/dashboard");
  const studentIds = students.map((s) => s.id);

  const [{ data: checkInsData }, { data: eventsData }, { data: paymentsData }, { data: referralsData }, { data: dropOffData }, { data: txData }, { data: summerData }, { data: prefsData }, { data: defaultPrefsData }, onboardingCompletedIds, publishedActivities, { data: testimonialData }, teacherFavorites, homeNewsletters] =
    await Promise.all([
      studentIds.length > 0
        ? adminClient
            .schema("attendance")
            .from("check_ins")
            .select("id, student_id, checked_in_at")
            .in("student_id", studentIds)
            .is("checked_out_at", null)
            .eq("is_deleted", false)
            .gte("checked_in_at", `${todayISO}T00:00:00`)
            .lte("checked_in_at", `${todayISO}T23:59:59`)
        : Promise.resolve({ data: [], error: null }),
      adminClient
        .schema("calendar")
        .from("events")
        .select("id, title, event_date, is_all_day, start_time, end_time, color, category, created_by")
        .contains("shared_with", ["Parents"])
        .gte("event_date", todayISO)
        .order("event_date", { ascending: true })
        .limit(3),
      adminClient
        .schema("billing")
        .from("pending_payment_requests")
        .select("id, student_id, program, label, amount_cents, created_at")
        .eq("parent_id", effectiveParentId)
        .eq("status", "pending")
        .order("created_at", { ascending: false }),
      adminClient
        .schema("parent_app")
        .from("referrals")
        .select("id, referred_email, status, created_at")
        .eq("referrer_id", effectiveParentId)
        .order("created_at", { ascending: false }),
      adminClient
        .schema("parent_app")
        .from("dropoff_times")
        .select("slot")
        .eq("parent_id", effectiveParentId)
        .maybeSingle(),
      adminClient
        .schema("billing")
        .from("stripe_transactions")
        .select("payment_type, status, student_id, metadata, amount_cents, created_at")
        .eq("parent_id", effectiveParentId)
        .eq("is_deleted", false),
      adminClient
        .schema("parent_app")
        .from("applications")
        .select("id, student_id, child_grade, status, child_legal_name, program, drop_in_program, use_updated_homeschool_pricing, use_updated_tuition_pricing")
        .eq("user_id", effectiveParentId)
        .eq("approved", true)
        .in("program", ["summer_26", "both", "homeschool_drop_in", "school_year_26_27"]),
      adminClient
        .schema("parent_app")
        .from("activity_preferences")
        .select("student_id, activity_id")
        .eq("parent_id", effectiveParentId),
      adminClient
        .schema("parent_app")
        .from("student_default_preferences")
        .select("student_id, participation_level")
        .eq("parent_id", effectiveParentId),
      getOnboardingProgress(),
      getPublishedActivities(),
      adminClient
        .schema("marketing")
        .from("testimonials")
        .select("id")
        .eq("parent_id", effectiveParentId)
        .eq("is_deleted", false)
        .limit(1)
        .maybeSingle(),
      getTeacherFavorites(),
      getPublishedNewslettersList(5),
    ]);

  const studentMap: StudentMap = {};
  for (const s of students) {
    studentMap[s.id] = {
      name: s.child_legal_name,
      profileImageUrl: s.profile_image_url,
    };
  }

  const fullName = adminUser?.full_name ?? null;
  const profileImageUrl = adminUser?.profile_image_url ?? null;
  const activeCheckIns: HomeCheckIn[] = (checkInsData ?? []) as HomeCheckIn[];
  const upcomingEvents: HomeEvent[] = await withEventAuthors(eventsData ?? []);
  const pendingPayments: HomePendingPayment[] = (paymentsData ?? []) as HomePendingPayment[];
  const referrals: HomeReferral[] = (referralsData ?? []) as HomeReferral[];
  const savedDropOffSlot: string | null = (dropOffData as { slot: string } | null)?.slot ?? null;

  const transactions = (txData ?? []) as StripeTransaction[];

  const allSummerApps = ((summerData ?? []) as {
    id: string;
    student_id: string | null;
    child_grade: string | null;
    status: string | null;
    child_legal_name: string | null;
    program: string | null;
    drop_in_program: string | null;
    use_updated_homeschool_pricing: boolean | null;
    use_updated_tuition_pricing: boolean | null;
  }[]).filter((e) => !!e.student_id && !!e.id);

  const summerEnrollments: SummerEnrollment[] = allSummerApps
    .filter((e) => e.status === "enrolled")
    .map((e) => ({ id: e.id, student_id: e.student_id!, child_grade: e.child_grade, program: e.program ?? null, use_updated_tuition_pricing: e.use_updated_tuition_pricing ?? false }));

  const homeschoolDropInApps: HomeschoolDropInApp[] = allSummerApps
    .filter(
      (e) =>
        e.status === "enrolled" &&
        (e.program === "homeschool_drop_in" || e.program === "both"),
    )
    .map((e) => ({
      id: e.id,
      student_id: e.student_id!,
      drop_in_program:
        e.program === "homeschool_drop_in" ? e.drop_in_program : "summer_26",
      child_grade: e.child_grade,
      name: e.child_legal_name,
      use_updated_homeschool_pricing: e.use_updated_homeschool_pricing ?? false,
    }));

  const schoolYearOnlyApps: SchoolYearOnlyApp[] = allSummerApps
    .filter((e) => e.program === "school_year_26_27" && e.status === "enrolled")
    .map((e) => ({
      id: e.id,
      student_id: e.student_id!,
      child_grade: e.child_grade,
      name: e.child_legal_name,
      use_updated_tuition_pricing: e.use_updated_tuition_pricing ?? false,
    }));

  const paidHomeschoolByStudent: PaidHomeschoolByStudent = {};
  for (const tx of transactions) {
    if (tx.payment_type === "homeschool_dropin" && tx.status === "completed" && tx.student_id) {
      const meta = (tx.metadata ?? {}) as Record<string, string>;
      const program = meta.program ?? "summer_26";
      const tier = meta.tier ?? "dropin";
      const days = meta.selected_days?.split(",").filter(Boolean) ?? [];
      const weeks = meta.selected_weeks?.split(",").map(Number).filter(Boolean) ?? [];
      const weekDays: Record<number, string[]> = {};
      if (meta.week_selections) {
        try {
          const parsed: { week: number; days: string[] }[] = JSON.parse(meta.week_selections);
          parsed.forEach(({ week, days: d }) => { weekDays[week] = d; });
        } catch { /* fall through */ }
      }
      if (Object.keys(weekDays).length === 0) {
        weeks.forEach((w) => { weekDays[w] = days; });
      }
      if (!paidHomeschoolByStudent[tx.student_id]) {
        paidHomeschoolByStudent[tx.student_id] = { summer: [], schoolYear: [] };
      }
      const entry = { weeks, tier, days, weekDays, amountCents: tx.amount_cents, createdAt: tx.created_at };
      if (program === "summer_26") {
        paidHomeschoolByStudent[tx.student_id].summer.push(entry);
      } else {
        paidHomeschoolByStudent[tx.student_id].schoolYear.push(entry);
      }
    }
  }

  const paidAftercareByStudent: PaidAftercareByStudent = {};
  for (const tx of transactions) {
    if (tx.payment_type === "aftercare_tuition" && tx.status === "completed" && tx.student_id) {
      const meta = (tx.metadata ?? {}) as Record<string, string>;
      const months = meta.selected_months?.split(",").filter(Boolean) ?? [];
      const days = meta.selected_days?.split(",").filter(Boolean) ?? [];
      if (!paidAftercareByStudent[tx.student_id]) {
        paidAftercareByStudent[tx.student_id] = { months: [], days: [] };
      }
      paidAftercareByStudent[tx.student_id].months.push(...months);
      paidAftercareByStudent[tx.student_id].days.push(...days);
    }
  }

  const paidFunFridayByStudent: PaidFunFridayByStudent = {};
  for (const tx of transactions) {
    if (tx.payment_type === "fun_friday_tuition" && tx.status === "completed" && tx.student_id) {
      const meta = (tx.metadata ?? {}) as Record<string, string>;
      const months = meta.selected_months?.split(",").filter(Boolean) ?? [];
      const fridays = meta.selected_fridays?.split(",").filter(Boolean) ?? [];
      if (!paidFunFridayByStudent[tx.student_id]) {
        paidFunFridayByStudent[tx.student_id] = { months: [], fridays: [] };
      }
      paidFunFridayByStudent[tx.student_id].months.push(...months);
      paidFunFridayByStudent[tx.student_id].fridays.push(...fridays);
    }
  }

  const paidSchoolYearByStudent: PaidSchoolYearByStudent = {};
  for (const tx of transactions) {
    if (tx.payment_type === "school_year_tuition" && tx.status === "completed" && tx.student_id) {
      const meta = (tx.metadata ?? {}) as Record<string, string>;
      const months = meta.selected_months?.split(",").map(Number).filter(Boolean) ?? [];
      if (!paidSchoolYearByStudent[tx.student_id]) {
        paidSchoolYearByStudent[tx.student_id] = [];
      }
      paidSchoolYearByStudent[tx.student_id].push(...months);
    }
  }

  const paidSupplyFeeByStudent: Record<string, boolean> = {};
  for (const tx of transactions) {
    if (tx.payment_type === "supply_fee" && tx.status === "completed" && tx.student_id) {
      paidSupplyFeeByStudent[tx.student_id] = true;
    }
  }

  const checklistComplete = onboardingCompletedIds.length >= 8;

  const paidSets = computePaidDates(transactions);
  const activityPrefs = (prefsData ?? []) as { student_id: string; activity_id: string }[];
  const studentDefaults = (defaultPrefsData ?? []) as StudentDefaultPreference[];
  const paidDateSets: Record<string, string[]> = {};
  for (const [studentId, dates] of Object.entries(paidSets)) {
    paidDateSets[studentId] = Array.from(dates);
  }

  const upcomingActivities = publishedActivities
    .filter((a) => a.activity_date != null && a.activity_date >= todayISO)
    .sort((a, b) => (a.activity_date ?? "").localeCompare(b.activity_date ?? ""));

  const hasSubmittedTestimonial = !!testimonialData;

  const { conferenceTeachers, conferenceStudents } =
    await getConferenceTeacherAssignments(students);

  const { bookingsByStudentId, takenSlotKeys } = await getConferenceBookings(
    effectiveParentId,
  );

  return (
    <div className="bg-welcome-bg min-h-screen flex flex-col overflow-x-hidden">
      <DashboardHeader sticky>
        <div className="flex items-center">
          <Link href="/">
            <Image
              src="/assets/Logo.png"
              alt="Sage Field"
              width={50}
              height={24}
              className="object-contain"
            />
          </Link>
        </div>
        <div className="flex items-center justify-center">
          <DashboardNav hasEnrolledStudent={(enrolledCheck ?? []).length > 0} />
        </div>
        <ParentHeaderRight userId={user.id} email={user.email ?? ""} fullName={fullName} profileImageUrl={profileImageUrl} />
      </DashboardHeader>

      <SharedAccessBanner isSharedAccess={isSharedAccess} primaryOwnerName={primaryOwnerName} />

      <main className="flex-1 overflow-y-auto">
        <HomePageClient
          fullName={fullName}
          email={user.email ?? ""}
          userId={user.id}
          parentId={effectiveParentId}
          students={students}
          activeCheckIns={[]}
          upcomingEvents={upcomingEvents}
          pendingPayments={pendingPayments}
          studentMap={studentMap}
          referrals={referrals}
          savedDropOffSlot={savedDropOffSlot}
          summerEnrollments={summerEnrollments}
          schoolYearOnlyApps={schoolYearOnlyApps}
          homeschoolDropInApps={homeschoolDropInApps}
          paidHomeschoolByStudent={paidHomeschoolByStudent}
          paidAftercareByStudent={paidAftercareByStudent}
          paidFunFridayByStudent={paidFunFridayByStudent}
          paidSchoolYearByStudent={paidSchoolYearByStudent}
          paidSupplyFeeByStudent={paidSupplyFeeByStudent}
          checklistComplete={checklistComplete}
          upcomingActivities={upcomingActivities}
          activityPrefs={activityPrefs}
          studentDefaults={studentDefaults}
          paidDateSets={paidDateSets}
          publishedActivitiesForBanner={publishedActivities.map((a) => ({
            id: a.id,
            activity_date: a.activity_date,
          }))}
          hasSubmittedTestimonial={hasSubmittedTestimonial}
          conferenceTeachers={conferenceTeachers}
          conferenceStudents={conferenceStudents}
          conferenceBookingsByStudent={bookingsByStudentId}
          conferenceTakenSlotKeys={takenSlotKeys}
          teacherFavorites={teacherFavorites}
          newsletters={homeNewsletters}
        />
      </main>

      <Footer />
    </div>
  );
}
