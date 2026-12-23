// Members and permissions of a staff chat, plus the group actions. Every write
// returns { ok }; the sheet gives the feedback.
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import type { Result } from "./messagingApi";
import {
  addStaffGroupMembers,
  fetchStaffChatDetails,
  leaveStaffGroup,
  removeStaffGroupMember,
  renameStaffGroup,
  type StaffChatDetails,
} from "./staffChatApi";

export function useStaffChatDetails(conversationId: string, enabled: boolean) {
  const [details, setDetails] = useState<StaffChatDetails | null>(null);
  const [loadError, setLoadError] = useState(false);
  /** I'm not in this chat any more (removed, or it isn't mine). */
  const [noAccess, setNoAccess] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const reload = useCallback(async (): Promise<Result> => {
    if (!enabled || !conversationId) return { ok: false };
    const r = await fetchStaffChatDetails(conversationId);
    setLoadError(!r.ok);
    if (r.ok) {
      setDetails(r.details);
      setNoAccess(!r.details);
    }
    return r;
  }, [conversationId, enabled]);

  useEffect(() => {
    void reload();
    // Someone may have changed the group while the app was in the background.
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void reload();
    });
    return () => sub.remove();
  }, [reload]);

  const run = useCallback(
    async (write: () => Promise<Result>, refresh = true): Promise<Result & { canceled?: boolean }> => {
      if (savingRef.current) return { ok: false, canceled: true };
      savingRef.current = true;
      setSaving(true);
      try {
        const r = await write();
        if (refresh) await reload();
        return r;
      } finally {
        savingRef.current = false;
        setSaving(false);
      }
    },
    [reload],
  );

  const rename = useCallback((name: string) => run(() => renameStaffGroup(conversationId, name)), [conversationId, run]);
  const add = useCallback((ids: string[]) => run(() => addStaffGroupMembers(conversationId, ids)), [conversationId, run]);
  const remove = useCallback((id: string) => run(() => removeStaffGroupMember(conversationId, id)), [conversationId, run]);
  const leave = useCallback(() => run(() => leaveStaffGroup(conversationId), false), [conversationId, run]);

  return { details, loadError, noAccess, saving, reload, rename, add, remove, leave };
}

export type StaffChatDetailsState = ReturnType<typeof useStaffChatDetails>;
