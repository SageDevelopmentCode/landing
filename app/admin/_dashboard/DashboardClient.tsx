"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { AdminPage } from "@/app/admin/_garden/AdminPage";
import { useToast } from "@/app/_garden/toast";
import { getDashboardSnapshot, type DashboardSnapshot } from "@/app/actions/getDashboardSnapshot";
import { Rise } from "@/app/admin/_garden/kit";
import DashboardHero from "./garden/DashboardHero";
import {
  ClockedInPanel,
  EnrollmentPanel,
  MobileAppPanel,
  MoneyPanel,
  NeedsYou,
  ProgramCountdowns,
  QuickActions,
  ToursPanel,
  buildNeeds,
  type ProgramConfig,
} from "./garden/DashboardSections";

const PROGRAMS: ProgramConfig[] = [
  { name: "Summer Program", date: "2026-05-26", tint: "peach", emoji: "☀️" },
  { name: "School Year Program", date: "2026-09-08", tint: "mint", emoji: "🍎" },
];

type Props = { initialSnapshot: DashboardSnapshot; pendingApplications: number };

export default function DashboardClient(props: Props) {
  return (
    <AdminPage>
      <DashboardContent {...props} />
    </AdminPage>
  );
}

function DashboardContent({ initialSnapshot, pendingApplications }: Props) {
  const router = useRouter();
  const toast = useToast();
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      setSnapshot(await getDashboardSnapshot());
      router.refresh(); // also updates the pending-applications count and the sidebar badge
      toast.show({ tone: "success", title: "You're up to date" });
    } catch {
      toast.show({
        tone: "error",
        title: "Couldn't refresh the dashboard",
        message: "Check your connection and try again.",
        action: { label: "Try again", onClick: () => void refresh() },
      });
    } finally {
      setRefreshing(false);
    }
  }, [router, toast]);

  const needs = buildNeeds(pendingApplications, snapshot.upcoming_tours);

  const jumpToNeeds = () => {
    const el = document.getElementById("admin-needs-you");
    el?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    el?.focus({ preventScroll: true });
  };

  return (
    <>
      <DashboardHero needsCount={needs.length} refreshing={refreshing} onRefresh={() => void refresh()} onJumpToNeeds={jumpToNeeds} />

      <Rise>
        <NeedsYou needs={needs} />
      </Rise>

      <Rise>
        <QuickActions />
      </Rise>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-8">
        <div className="flex min-w-0 flex-col gap-6">
          <Rise>
            <ProgramCountdowns programs={PROGRAMS} />
          </Rise>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <Rise className="flex min-w-0 flex-col [&>section]:flex-1">
              <ClockedInPanel sessions={snapshot.active_sessions} />
            </Rise>
            <Rise className="flex min-w-0 flex-col [&>section]:flex-1" delay={0.05}>
              <EnrollmentPanel rows={snapshot.enrollment} />
            </Rise>
          </div>
          <Rise>
            <MobileAppPanel mobileAppUsers={snapshot.mobile_app_users} />
          </Rise>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <Rise>
            <MoneyPanel financials={snapshot.financials} />
          </Rise>
          <Rise delay={0.05}>
            <ToursPanel tours={snapshot.upcoming_tours} />
          </Rise>
        </div>
      </div>
    </>
  );
}
