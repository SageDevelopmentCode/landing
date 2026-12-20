/** Cookie names for the admin sidebar's remembered state (read in app/admin/layout.tsx). */
export const SIDEBAR_COLLAPSED_COOKIE = "admin-sidebar-collapsed";
export const NAV_CLOSED_COOKIE = "admin-nav-closed";

/** Parse the cookies into the sidebar's initial props. */
export function readSidebarPrefs(get: (name: string) => string | undefined) {
  const closedRaw = get(NAV_CLOSED_COOKIE);
  return {
    initialCollapsed: get(SIDEBAR_COLLAPSED_COOKIE) === "1",
    initialClosedGroups: closedRaw ? decodeURIComponent(closedRaw).split(",").filter(Boolean) : [],
  };
}
