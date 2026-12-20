"use client";

import { useMemo, useState } from "react";
import AdminSheet, { AdminConfirm } from "../_garden/AdminSheet";
import { PillTabs } from "@/app/parent/_garden/tabs";
import { Spinner, btnGhostSm } from "@/app/parent/_garden/ui";
import { useToast } from "@/app/_garden/toast";
import {
  sendBulkOutreachEmail,
  type BulkOutreachSendResult,
} from "@/app/actions/sendBulkOutreachEmail";
import {
  OUTREACH_CATEGORY_LABELS,
  OUTREACH_EMAIL_CATALOG,
  type OutreachEmailCategory,
} from "@/app/admin/constants/outreachEmails";

type BulkOutreachResult = BulkOutreachSendResult;

const MAX_ERRORS = 10;

function mergeRetryResult(
  previous: BulkOutreachResult,
  retry: BulkOutreachResult,
): BulkOutreachResult {
  const retrySucceeded = retry.failedIds.length === 0;
  return {
    sent: previous.sent + retry.sent,
    failed: retry.failed,
    skipped: previous.skipped + retry.skipped,
    errors: (retrySucceeded ? retry.errors : [...previous.errors, ...retry.errors]).slice(
      0,
      MAX_ERRORS,
    ),
    failedIds: retry.failedIds,
  };
}

export function ApplicationsBulkOutreachSidebar({
  isOpen,
  onClose,
  selectedAppIds,
  onClearSelection,
}: {
  isOpen: boolean;
  onClose: () => void;
  selectedAppIds: Set<string>;
  onClearSelection: () => void;
}) {
  const [activeTab, setActiveTab] = useState<OutreachEmailCategory>("enrollment");
  const [sendingEmailId, setSendingEmailId] = useState<string | null>(null);
  const [result, setResult] = useState<BulkOutreachResult | null>(null);
  const [pending, setPending] = useState<{ id: string; label: string } | null>(null);
  const toast = useToast();

  const selectedCount = selectedAppIds.size;
  const emailsForTab = useMemo(
    () => OUTREACH_EMAIL_CATALOG.filter((entry) => entry.category === activeTab),
    [activeTab],
  );

  const handleSend = (emailId: string, label: string) => {
    if (selectedCount === 0 || sendingEmailId) return;
    setPending({ id: emailId, label });
  };

  const sendConfirmed = async (
    emailId: string,
    label: string,
    applicationIds: string[] = Array.from(selectedAppIds),
    previous: BulkOutreachResult | null = null,
  ) => {
    setPending(null);
    if (applicationIds.length === 0 || sendingEmailId) return;

    setSendingEmailId(emailId);
    if (!previous) setResult(null);

    try {
      const response = await sendBulkOutreachEmail({
        emailKey: emailId,
        applicationIds,
      });
      const next = previous ? mergeRetryResult(previous, response) : response;
      setResult(next);
      if (next.failedIds.length > 0) {
        toast.show({
          tone: "error",
          title: `${label} · ${next.sent} sent, ${next.failed} failed`,
          message: next.errors[0] ?? `${next.skipped} skipped`,
          action: {
            label: "Try again",
            onClick: () => void sendConfirmed(emailId, label, next.failedIds, next),
          },
        });
      } else if (next.sent === 0) {
        toast.show({
          tone: "error",
          title: `${label} · ${next.sent} sent, ${next.failed} failed`,
          message: next.errors[0] ?? `${next.skipped} skipped`,
        });
      } else {
        const noun = `application${next.sent === 1 ? "" : "s"}`;
        toast.show({
          tone: "success",
          title: `${label} sent · ${next.sent} ${noun}`,
          message: next.skipped > 0 ? `${next.skipped} skipped` : undefined,
        });
      }
      if (next.sent > 0 && next.failed === 0) {
        onClearSelection();
      }
    } catch (err) {
      const retryIds = previous?.failedIds.length ? previous.failedIds : applicationIds;
      toast.show({
        tone: "error",
        title: `Couldn't send ${label}`,
        message: String(err),
        action: {
          label: "Try again",
          onClick: () => void sendConfirmed(emailId, label, retryIds, previous),
        },
      });
      setResult({
        sent: previous?.sent ?? 0,
        failed: retryIds.length,
        skipped: previous?.skipped ?? 0,
        errors: [String(err)],
        failedIds: retryIds,
      });
    } finally {
      setSendingEmailId(null);
    }
  };

  return (
    <>
    <AdminSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Bulk Outreach"
      icon="📣"
      note={selectedCount > 0 ? `${selectedCount} selected` : undefined}
      footer={
        result ? (
          <div className="flex flex-col gap-2 text-sm font-bold text-[var(--sf-soft)]" role="status">
            <p>
              Sent {result.sent}
              {result.failed > 0 ? ` · ${result.failed} failed` : ""}
              {result.skipped > 0 ? ` · ${result.skipped} skipped` : ""}
            </p>
            {result.errors.length > 0 && (
              <ul className="list-disc space-y-1 pl-4 text-xs text-[var(--sf-coral-deep)]">
                {result.errors.map((error) => (
                  <li key={error}>{error}</li>
                ))}
              </ul>
            )}
          </div>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-4">
        <p className="rounded-[18px] bg-white px-4 py-3 text-sm font-semibold text-[var(--sf-soft)] ring-1 ring-[var(--sf-ink)]/[0.06]">
          {selectedCount === 0
            ? "Select applications from the table, board, or pipeline, then choose an email below."
            : `${selectedCount} application${selectedCount === 1 ? "" : "s"} selected`}
        </p>

        <PillTabs
          label="Email category"
          size="sm"
          value={activeTab}
          onChange={setActiveTab}
          className="!mx-0 !px-0"
          options={(Object.keys(OUTREACH_CATEGORY_LABELS) as OutreachEmailCategory[]).map((tab) => ({
            value: tab,
            label: OUTREACH_CATEGORY_LABELS[tab],
          }))}
        />

        <div className="flex flex-col gap-2">
          {emailsForTab.map((entry) => {
            const isSending = sendingEmailId === entry.id;
            const isDisabled = selectedCount === 0 || sendingEmailId !== null;

            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => handleSend(entry.id, entry.label)}
                disabled={isDisabled}
                aria-busy={isSending || undefined}
                className={`${btnGhostSm} w-full justify-start text-left`}
              >
                {isSending ? <Spinner /> : <span aria-hidden="true">✉️</span>}
                <span className="min-w-0 flex-1">{isSending ? "Sending…" : entry.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </AdminSheet>
    <AdminConfirm
      open={!!pending}
      onClose={() => setPending(null)}
      onConfirm={() => {
        if (pending) void sendConfirmed(pending.id, pending.label);
      }}
      tone="neutral"
      title={pending ? `Send "${pending.label}" to ${selectedCount} selected application${selectedCount === 1 ? "" : "s"}?` : ""}
      confirmLabel="Send"
    />
    </>
  );
}
