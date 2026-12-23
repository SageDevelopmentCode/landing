// Tells the tab badge that a conversation was just read on this device.
type Listener = () => void;
const listeners = new Set<Listener>();

export function onConversationRead(fn: Listener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function emitConversationRead(): void {
  listeners.forEach((fn) => fn());
}
