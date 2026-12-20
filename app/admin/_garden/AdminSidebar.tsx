"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronDown, ExternalLink, LogOut, Menu, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import GardenIsland from "@/app/_garden/GardenIsland";
import { useDialogBehaviour, CloseButton } from "@/app/parent/_garden/sheet";
import { avatarTint, btnGhostSm } from "@/app/parent/_garden/ui";
import { signOut } from "@/app/actions/auth";
import {
  ADMIN_NAV,
  ADMIN_NAV_EXTERNAL,
  activeGroupId,
  activeHref,
  type AdminNavItem,
} from "./nav";
import { NAV_CLOSED_COOKIE, SIDEBAR_COLLAPSED_COOKIE } from "./sidebarPrefs";

type Counts = { pendingApplications: number };

/** Persist a sidebar preference so the layout can render it on the server (no flicker on load). */
function writePref(name: string, value: string) {
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=31536000; samesite=lax`;
}

const WIDTH_EXPANDED = 264;
const WIDTH_COLLAPSED = 76;

/* ─── One link ─────────────────────────────────────────────────────────────── */

function NavLink({
  item,
  active,
  expanded,
  counts,
  onNavigate,
}: {
  item: AdminNavItem;
  active: boolean;
  expanded: boolean;
  counts: Counts;
  onNavigate?: () => void;
}) {
  const Icon = item.icon;
  const badge = item.badge ? counts[item.badge] : 0;
  const badgeLabel = badge > 0 ? `${badge} pending application${badge === 1 ? "" : "s"}` : "";

  return (
    <Link
      href={item.href}
      target={item.newTab ? "_blank" : undefined}
      rel={item.newTab ? "noopener noreferrer" : undefined}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      aria-label={expanded ? undefined : [item.name, badgeLabel, item.newTab ? "opens in a new tab" : ""].filter(Boolean).join(", ")}
      title={expanded ? undefined : item.name}
      className={`group flex min-h-11 items-center gap-2.5 rounded-full text-[15px] font-extrabold transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] lg:min-h-10 lg:text-sm ${
        expanded ? "px-2" : "justify-center"
      } ${
        active
          ? "bg-[var(--sf-mint)] text-[var(--sf-sage-deep)]"
          : "text-[var(--sf-soft)] hover:bg-[var(--sf-ink)]/[0.05] hover:text-[var(--sf-ink)] focus-visible:bg-[var(--sf-ink)]/[0.05] focus-visible:text-[var(--sf-ink)]"
      }`}
    >
      <span
        className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-transform group-hover:-rotate-6 group-focus-visible:-rotate-6 motion-reduce:group-hover:rotate-0 ${
          active ? "bg-white/80" : ""
        }`}
        aria-hidden="true"
      >
        <Icon className="h-4 w-4" strokeWidth={2.2} />
        {!expanded && badge > 0 ? (
          <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-[var(--sf-coral-deep)] ring-2 ring-[var(--sf-cream)]" />
        ) : null}
      </span>
      {expanded ? (
        <>
          <span className="min-w-0 flex-1 truncate">{item.name}</span>
          {badge > 0 ? (
            <span className="mr-1 flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-[var(--sf-coral-deep)] px-2 text-[11px] font-extrabold text-white">
              {badge}
              <span className="sr-only"> pending application{badge === 1 ? "" : "s"}</span>
            </span>
          ) : null}
          {item.newTab ? (
            <>
              <ExternalLink className="mr-2 h-3.5 w-3.5 shrink-0 opacity-50" aria-hidden="true" />
              <span className="sr-only">(opens in a new tab)</span>
            </>
          ) : null}
        </>
      ) : null}
    </Link>
  );
}

/* ─── Body shared by the desktop rail and the phone drawer ────────────────── */

function SidebarBody({
  expanded,
  counts,
  userEmail,
  closedGroups,
  onToggleGroup,
  onToggleCollapse,
  onNavigate,
  headerAction,
}: {
  expanded: boolean;
  counts: Counts;
  userEmail?: string;
  closedGroups: Set<string>;
  onToggleGroup: (id: string) => void;
  onToggleCollapse?: () => void;
  onNavigate?: () => void;
  headerAction?: React.ReactNode;
}) {
  const pathname = usePathname();
  const current = activeHref(pathname);
  const currentGroup = activeGroupId(current);
  const letter = userEmail ? userEmail.charAt(0).toUpperCase() : "A";

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Header */}
      <div className={`flex shrink-0 items-center gap-3 pb-4 pt-5 ${expanded ? "px-5" : "justify-center px-2"}`}>
        <Link
          href="/admin"
          onClick={onNavigate}
          className="flex min-w-0 items-center gap-3 rounded-2xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)]"
          aria-label={expanded ? undefined : "Sage Field Admin Portal: Dashboard"}
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white shadow-[0_3px_0_0_rgba(43,42,38,0.08)] ring-1 ring-[var(--sf-ink)]/[0.06]">
            <Image src="/assets/Logo.png" alt="" width={26} height={26} priority />
          </span>
          {expanded ? (
            <span className="min-w-0">
              <span className="sf-display block truncate text-xl leading-none">Sage Field</span>
              <span className="sf-hand block text-base leading-tight text-[var(--sf-sage-deep)]">Admin Portal</span>
            </span>
          ) : null}
        </Link>
        {headerAction ? <span className="ml-auto">{headerAction}</span> : null}
      </div>

      {/* Links */}
      <nav aria-label="Admin" className={`min-h-0 flex-1 overflow-y-auto pb-4 ${expanded ? "px-3" : "px-2.5"}`}>
        {ADMIN_NAV.map((group, gi) => {
          const isOpen = !expanded || group.label === null || group.id === currentGroup || !closedGroups.has(group.id);
          const listId = `admin-nav-${group.id}`;
          return (
            <div key={group.id} className={gi > 0 ? "mt-2" : ""}>
              {group.label && expanded ? (
                <button
                  type="button"
                  onClick={() => onToggleGroup(group.id)}
                  aria-expanded={isOpen}
                  aria-controls={listId}
                  disabled={group.id === currentGroup}
                  className="flex min-h-11 w-full items-center justify-between rounded-full px-3 text-[13px] font-extrabold text-[var(--sf-soft)]/80 transition-colors hover:text-[var(--sf-ink)] focus-visible:text-[var(--sf-ink)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] disabled:cursor-default disabled:hover:text-[var(--sf-soft)]/80 lg:min-h-9 cursor-pointer"
                >
                  {group.label}
                  <ChevronDown
                    className={`h-4 w-4 transition-transform motion-reduce:transition-none ${isOpen ? "" : "-rotate-90"} ${group.id === currentGroup ? "opacity-0" : ""}`}
                    aria-hidden="true"
                  />
                </button>
              ) : null}
              {group.label && !expanded ? <div className="mx-3 my-2 h-px bg-[var(--sf-ink)]/10" aria-hidden="true" /> : null}
              {isOpen ? (
                <ul id={listId} className="flex flex-col gap-0.5" aria-label={group.label ?? undefined}>
                  {group.items.map((item) => (
                    <li key={item.href}>
                      <NavLink item={item} active={item.href === current} expanded={expanded} counts={counts} onNavigate={onNavigate} />
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          );
        })}

        <div className={`mt-3 border-t border-dashed border-[var(--sf-ink)]/15 pt-3 ${expanded ? "" : "mx-1"}`}>
          <ul className="flex flex-col gap-0.5">
            {ADMIN_NAV_EXTERNAL.map((item) => (
              <li key={item.href}>
                <NavLink item={item} active={false} expanded={expanded} counts={counts} onNavigate={onNavigate} />
              </li>
            ))}
          </ul>
        </div>
      </nav>

      {/* Footer */}
      <div className={`shrink-0 border-t border-[var(--sf-ink)]/10 py-3 ${expanded ? "px-4" : "px-2.5"}`}>
        {onToggleCollapse ? (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={expanded ? "Collapse sidebar" : "Expand sidebar"}
            aria-expanded={expanded}
            title={expanded ? undefined : "Expand sidebar"}
            className={`mb-2 flex min-h-10 w-full items-center gap-2.5 rounded-full text-sm font-extrabold text-[var(--sf-soft)] transition-colors hover:bg-[var(--sf-ink)]/[0.05] hover:text-[var(--sf-ink)] focus-visible:bg-[var(--sf-ink)]/[0.05] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer ${
              expanded ? "px-3" : "justify-center"
            }`}
          >
            {expanded ? <PanelLeftClose className="h-4 w-4" aria-hidden="true" /> : <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />}
            {expanded ? <span aria-hidden="true">Collapse</span> : null}
          </button>
        ) : null}

        <div className={`flex items-center gap-2.5 ${expanded ? "px-1" : "justify-center"}`} title={expanded ? undefined : userEmail}>
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-extrabold ${avatarTint(userEmail ?? "admin")}`}
            aria-hidden="true"
          >
            {letter}
          </span>
          {expanded && userEmail ? (
            <span className="min-w-0 flex-1 truncate text-xs font-bold text-[var(--sf-soft)]">{userEmail}</span>
          ) : null}
        </div>

        <form action={signOut} className="mt-2.5">
          {expanded ? (
            <button type="submit" className={`${btnGhostSm} w-full`}>
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </button>
          ) : (
            <button
              type="submit"
              aria-label="Sign out"
              title="Sign out"
              className="flex min-h-10 w-full items-center justify-center rounded-full text-[var(--sf-soft)] transition-colors hover:bg-[var(--sf-coral)]/20 hover:text-[var(--sf-coral-deep)] focus-visible:bg-[var(--sf-coral)]/20 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </form>
      </div>
    </div>
  );
}

/* ─── Phone drawer ─────────────────────────────────────────────────────────── */

function MobileDrawer({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const onKeyDown = useDialogBehaviour(ref, onClose);
  const reduce = useReducedMotion();
  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="fixed inset-0 z-40 bg-[var(--sf-ink)]/30 backdrop-blur-[2px] lg:hidden"
        onClick={onClose}
        aria-hidden="true"
      />
      <motion.div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label="Admin menu"
        tabIndex={-1}
        onKeyDown={onKeyDown}
        initial={reduce ? { opacity: 0 } : { x: "-100%" }}
        animate={reduce ? { opacity: 1 } : { x: 0 }}
        exit={reduce ? { opacity: 0 } : { x: "-100%" }}
        transition={reduce ? { duration: 0.15 } : { type: "spring", damping: 28, stiffness: 300 }}
        className="fixed inset-y-0 left-0 z-50 h-[100dvh] w-[min(300px,86vw)] rounded-r-[28px] bg-[var(--sf-cream)] shadow-[0_30px_60px_-20px_rgba(43,42,38,0.45)] outline-none lg:hidden"
      >
        {children}
      </motion.div>
    </>
  );
}

/* ─── Export ───────────────────────────────────────────────────────────────── */

export default function AdminSidebar({
  pendingApplications = 0,
  userEmail,
  initialCollapsed,
  initialClosedGroups,
}: {
  pendingApplications?: number;
  userEmail?: string;
  /** From the sidebar cookie, read in the layout. */
  initialCollapsed: boolean;
  initialClosedGroups: string[];
}) {
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const [closed, setClosed] = useState(() => new Set(initialClosedGroups));
  const [menuOpen, setMenuOpen] = useState(false);
  const reduce = useReducedMotion();
  const counts: Counts = { pendingApplications };

  const toggleCollapse = () => {
    setCollapsed((c) => {
      writePref(SIDEBAR_COLLAPSED_COOKIE, c ? "0" : "1");
      return !c;
    });
  };

  const toggleGroup = (id: string) => {
    setClosed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      writePref(NAV_CLOSED_COOKIE, [...next].join(","));
      return next;
    });
  };

  const shared = { counts, userEmail, closedGroups: closed, onToggleGroup: toggleGroup };
  const closeMenu = () => setMenuOpen(false);

  return (
    <GardenIsland className="contents">
      {/* Phone top bar */}
      <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b border-[var(--sf-ink)]/10 bg-[var(--sf-cream)] px-4 lg:hidden">
        <Link href="/admin" className="flex items-center gap-2.5 rounded-2xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)]">
          <Image src="/assets/Logo.png" alt="" width={28} height={28} />
          <span className="sf-display text-lg leading-none">Sage Field</span>
          <span className="sf-hand text-base leading-none text-[var(--sf-sage-deep)]">admin</span>
        </Link>
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label={pendingApplications > 0 ? `Open menu, ${pendingApplications} pending applications` : "Open menu"}
          aria-expanded={menuOpen}
          aria-haspopup="dialog"
          className="relative flex h-11 w-11 items-center justify-center rounded-full bg-white text-[var(--sf-ink)] shadow-[0_3px_0_0_rgba(43,42,38,0.12)] ring-1 ring-[var(--sf-ink)]/10 transition hover:-translate-y-0.5 focus-visible:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] active:translate-y-0.5 cursor-pointer"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
          {pendingApplications > 0 ? (
            <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-[var(--sf-coral-deep)] ring-2 ring-white" aria-hidden="true" />
          ) : null}
        </button>
      </header>

      <AnimatePresence>
        {menuOpen ? (
          <MobileDrawer onClose={closeMenu}>
            <SidebarBody
              {...shared}
              expanded
              onNavigate={closeMenu}
              headerAction={<CloseButton onClick={closeMenu} label="Close menu" />}
            />
          </MobileDrawer>
        ) : null}
      </AnimatePresence>

      {/* Desktop rail */}
      <motion.aside
        className="sticky top-0 z-10 hidden h-screen shrink-0 overflow-hidden border-r border-[var(--sf-ink)]/10 bg-[var(--sf-cream)] lg:flex lg:flex-col"
        initial={false}
        animate={{ width: collapsed ? WIDTH_COLLAPSED : WIDTH_EXPANDED }}
        transition={reduce ? { duration: 0 } : { duration: 0.22, ease: "easeInOut" }}
        style={{ width: collapsed ? WIDTH_COLLAPSED : WIDTH_EXPANDED }}
      >
        <SidebarBody {...shared} expanded={!collapsed} onToggleCollapse={toggleCollapse} />
      </motion.aside>
    </GardenIsland>
  );
}
