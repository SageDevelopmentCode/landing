"use client";

import AdminSheet from "../_garden/AdminSheet";
import type { AdminEnrollmentData } from "../../actions/getAdminEnrollmentData";
import type { ApprovedApplication } from "./EnrollmentProgressCard";
import {
  ENROLLMENT_ITEM_TITLES,
  ImmunizationFilesContent,
  SignatureFontProvider,
  renderEnrollmentItemContent,
  type EnrollmentSummaryApplication,
} from "./enrollment-summary/EnrollmentSummarySections";

type CachedEnrollmentData = AdminEnrollmentData & {
  registrationFeePaidByStudent: Record<string, boolean>;
  siblingApps: ApprovedApplication[];
};

type Application = EnrollmentSummaryApplication & {
  admin_notes: string | null;
  status: string;
  approved: boolean;
  approved_at: string | null;
  denied: boolean;
  denied_at: string | null;
  denied_reason: string | null;
  created_at: string | null;
  is_active: boolean | null;
  [key: string]: unknown;
};

interface AdminEnrollmentItemDrawerProps {
  itemId: number | null;
  studentId: string | null;
  app: Application | null;
  enrollmentData: CachedEnrollmentData | null;
  onClose: () => void;
}

export function AdminEnrollmentItemDrawer({
  itemId,
  studentId,
  app,
  enrollmentData,
  onClose,
}: AdminEnrollmentItemDrawerProps) {
  const show = itemId !== null && studentId !== null;
  const title = show ? (ENROLLMENT_ITEM_TITLES[itemId!] ?? "Enrollment Item") : "";

  const renderContent = () => {
    if (!show || !studentId) return null;

    if (itemId === 5) {
      if (!app) {
        return <p className="text-sm font-semibold text-[var(--sf-soft)]">No application data.</p>;
      }
      return (
        <ImmunizationFilesContent
          parentId={app.user_id}
          studentId={studentId}
        />
      );
    }

    if (!app) {
      return <p className="text-sm font-semibold text-[var(--sf-soft)]">No application data.</p>;
    }

    const signatureMap = enrollmentData?.signaturesByStudent[studentId] ?? {};
    const { plan: medicationPlan, medications } =
      enrollmentData?.medicationPlanByStudent[studentId] ?? {
        plan: null,
        medications: [],
      };
    const { plan: pickupPlan, persons: pickupPersons } =
      enrollmentData?.authorizedPickupByStudent[studentId] ?? {
        plan: null,
        persons: [],
      };
    const healthStatement =
      enrollmentData?.healthStatementByStudent[studentId] ?? null;

    return renderEnrollmentItemContent({
      itemId: itemId!,
      app,
      signatureMap,
      healthInfo: enrollmentData?.healthInfoByStudent[studentId] ?? null,
      medicationPlan,
      medications,
      photoConsentLevel:
        enrollmentData?.photoConsentByStudent[studentId] ?? null,
      pickupPlan,
      pickupPersons,
      registrationFeePaid:
        enrollmentData?.registrationFeePaidByStudent[studentId] ?? false,
      healthStatementOptionType: healthStatement?.option_type ?? null,
      religiousExemptionCount:
        enrollmentData?.religiousExemptionCountByStudent[studentId] ?? 0,
      immunizationFileNames: [],
    });
  };

  return (
    <AdminSheet
      isOpen={show}
      onClose={onClose}
      onBack={onClose}
      backLabel="Back to application"
      title={title}
      icon="📋"
      note={app?.child_legal_name ?? undefined}
    >
      <SignatureFontProvider className="rounded-[24px] bg-white p-4 ring-1 ring-[var(--sf-ink)]/[0.06] sm:p-5">
        {renderContent()}
      </SignatureFontProvider>
    </AdminSheet>
  );
}
