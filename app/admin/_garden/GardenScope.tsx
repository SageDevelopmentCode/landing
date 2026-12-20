"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import PortalShell from "@/app/parent/_garden/PortalShell";
import { useInGardenShell } from "@/app/parent/_garden/sheet";

/**
 * Self-scoping for Garden pieces that legacy admin pages still render (shared drawers, EmailThread).
 * Inside a PortalShell these are no-ops. Outside one, they bring the Garden tokens, fonts, the toast host
 * and a sheet-portal container with them, so the piece looks and behaves the same on any page.
 */

const noopSubscribe = () => () => {};

/** True once mounted in the browser (false on the server and during hydration). */
function useIsClient() {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

/** Inline wrapper: Garden scope around `children` in place (for a block inside a legacy drawer). */
export function GardenScope({ children, className = "" }: { children: ReactNode; className?: string }) {
  const inGarden = useInGardenShell();
  if (inGarden) return <>{children}</>;
  return <PortalShell className={`!min-h-0 !bg-transparent ${className}`}>{children}</PortalShell>;
}

/**
 * Overlay wrapper for sheets and dialogs. Outside a PortalShell it renders into `document.body`
 * inside its own Garden scope, so transforms or overflow on a legacy page can't trap it.
 */
export function GardenLayer({ children }: { children: ReactNode }) {
  const inGarden = useInGardenShell();
  const isClient = useIsClient();
  if (inGarden) return <>{children}</>;
  if (!isClient) return null;
  return createPortal(<PortalShell className="!min-h-0 !bg-transparent">{children}</PortalShell>, document.body);
}
