"use client";

import { useMemo, useState } from "react";
import AdminSheet, { AdminConfirm } from "../_garden/AdminSheet";
import { PillTabs } from "@/app/parent/_garden/tabs";
import { Spinner, btnGhostSm } from "@/app/parent/_garden/ui";
import { useToast } from "@/app/_garden/toast";
import { sendBulkOutreachEmail } from "@/app/actions/sendBulkOutreachEmail";
import {
  OUTREACH_CATEGORY_LABELS,
  OUTREACH_EMAIL_CATALOG,
  type OutreachEmailCategory,
} from "@/app/admin/constants/outreachEmails";

type BulkOutreachResult = {
  sent: number;
  failed: number;
  skipped: number;
  errors: string[];
};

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

  const sendConfirmed = async (emailId: string, label: string) => {
    setPending(null);
    if (selectedCount === 0 || sendingEmailId) return;
    const count = selectedCount;
    const noun = `application${count === 1 ? "" : "s"}`;

    setSendingEmailId(emailId);
    setResult(null);

    try {
      const response = await sendBulkOutreachEmail({
        emailKey: emailId,
        applicationIds: Array.from(selectedAppIds),
      });
      setResult(response);
      if (response.failed > 0 || response.sent === 0) {
        toast.show({
          tone: "error",
          title: `${label} · ${response.sent} sent, ${response.failed} failed`,
          message: response.errors[0] ?? `${response.skipped} skipped`,
          action: { label: "Try again", onClick: () => void sendConfirmed(emailId, label) },
        });
      } else {
        toast.show({
          tone: "success",
          title: `${label} sent · ${response.sent} ${noun}`,
          message: response.skipped > 0 ? `${response.skipped} skipped` : undefined,
        });
      }
      if (response.sent > 0 && response.failed === 0) {
        onClearSelection();
      }
    } catch (err) {
      toast.show({
        tone: "error",
        title: `Couldn't send ${label}`,
        message: String(err),
        action: { label: "Try again", onClick: () => void sendConfirmed(emailId, label) },
      });
      setResult({
        sent: 0,
        failed: selectedCount,
        skipped: 0,
        errors: [String(err)],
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
