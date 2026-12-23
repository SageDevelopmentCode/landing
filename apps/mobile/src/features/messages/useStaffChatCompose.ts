// "New Message" to colleagues: one person opens a one-on-one chat, two or more
// make one shared group. Separate from useStaffCompose on purpose, so a parent
// and a colleague can never be picked together.
import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { findOrCreateConversation, type Result } from "./messagingApi";
import { createStaffGroup, fetchStaffDirectory, newId, type StaffPerson } from "./staffChatApi";

export function useStaffChatCompose() {
  const router = useRouter();
  const [people, setPeople] = useState<StaffPerson[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [groupName, setGroupName] = useState("");
  const [starting, setStarting] = useState(false);
  const startingRef = useRef(false);
  /** Kept across retries of the same group; a different set of people is a different group. */
  const draftGroup = useRef<{ key: string; id: string } | null>(null);

  const load = useCallback(async (): Promise<Result> => {
    setLoading(true);
    const r = await fetchStaffDirectory();
    setPeople(r.people);
    setLoadError(!r.ok);
    setLoading(false);
    return r;
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggle = useCallback((id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? people.filter((p) => p.name.toLowerCase().includes(q)) : people;
  }, [people, search]);

  const selected = useMemo(() => people.filter((p) => selectedIds.includes(p.id)), [people, selectedIds]);
  const isGroup = selected.length > 1;
  const canStart = selected.length > 0 && (!isGroup || !!groupName.trim()) && !starting;

  /** Open the chat (making it if needed) in place of this screen. */
  const start = useCallback(async (): Promise<Result & { canceled?: boolean }> => {
    if (!canStart || startingRef.current) return { ok: false, canceled: true };
    startingRef.current = true;
    setStarting(true);
    try {
      let id: string;
      if (isGroup) {
        const key = `${[...selectedIds].sort().join()}|${groupName.trim()}`;
        if (draftGroup.current?.key !== key) draftGroup.current = { key, id: newId() };
        id = draftGroup.current.id;
        const r = await createStaffGroup(id, groupName, selectedIds);
        if (!r.ok) return r;
      } else {
        const r = await findOrCreateConversation(selected[0].id);
        if (!r.ok) return r;
        id = r.conversationId;
      }
      router.replace({
        pathname: "/(staff)/messages/[id]",
        params: {
          id,
          kind: isGroup ? "staff_group" : "staff_direct",
          otherUserName: isGroup ? groupName.trim() : selected[0].name,
          otherUserAvatar: isGroup ? "" : (selected[0].photoUrl ?? ""),
          otherUserId: isGroup ? "" : selected[0].id,
          isGroup: isGroup ? "true" : "false",
        },
      });
      return { ok: true };
    } finally {
      startingRef.current = false;
      setStarting(false);
    }
  }, [canStart, groupName, isGroup, router, selected, selectedIds]);

  return {
    router,
    people,
    filtered,
    loading,
    loadError,
    load,
    search,
    setSearch,
    selected,
    selectedIds,
    toggle,
    groupName,
    setGroupName,
    isGroup,
    starting,
    canStart,
    start,
  };
}

export type StaffChatCompose = ReturnType<typeof useStaffChatCompose>;
