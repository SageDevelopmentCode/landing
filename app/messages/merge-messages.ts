import type { MessageRow } from "@/app/parent/messages/actions";

/**
 * Combine a fetched thread with what is already on screen. Fetched rows win (they
 * have sender names and signed links). Rows the fetch missed, because they arrived
 * or were sent while it was running, are kept after them.
 */
export function mergeFetchedMessages(
  current: MessageRow[],
  fetched: MessageRow[],
  conversationId: string,
): MessageRow[] {
  const fetchedIds = new Set(fetched.map((m) => m.id));
  const missed = current.filter(
    (m) => m.conversation_id === conversationId && !fetchedIds.has(m.id),
  );
  return [...fetched, ...missed];
}
