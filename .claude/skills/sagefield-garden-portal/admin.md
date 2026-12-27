# Portal Garden for the admin portal (`app/admin/*`)

Admin pages use the same portal kit (`app/parent/_garden/`), tokens, fonts and non-negotiables as the parent portal. Read `SKILL.md` first. This file covers what changes when the reader is a super admin using the portal as a work tool all day.

**Reference builds**
- **Sidebar** (wraps every admin page): `app/admin/_garden/AdminSidebar.tsx`, with the links in `app/admin/_garden/nav.ts`.
- **Dashboard**: `app/admin/page.tsx` (server: data only) → `app/admin/_dashboard/DashboardClient.tsx` (composition) → `app/admin/_dashboard/garden/` (hero and sections).
- **Leads** (the list-page reference: table, filters, drawers, phone cards): `app/admin/leads/page.tsx`, its sheets `app/admin/components/LeadsDetailSidebar.tsx` and `AddLeadSidebar.tsx`, and the inline editors `InlineStatusEditor.tsx` and `TagEditor.tsx`.
- **Admin kit**: `app/admin/_garden/` (see *Admin kit* below).

## The admin flavour
| Parent portal | Admin portal |
|---|---|
| A calm story, warm and a little playful | A fast work surface. Warm, but every pixel earns its place |
| Big `SectionHeader` per section | `SectionHeader` only for page-level blocks (Needs you, Quick Actions). Data blocks are `Panel`s: white card, icon bubble, a smaller h2 and a "View all →" |
| Polaroids, sticky notes, tape | None. Use date chips or tickets for time-bound things (tours, conferences), and tinted cards for "act now" |
| Step cards ("step 1 of 3") | **Needs you** cards: tint, emoji bubble, a count in the title, one ink CTA. Show a card only when its count is above 0; when all are 0, show 🌿 "All caught up!" |
| Toasts thank the parent | Toasts **name the record** ("Ava R. marked paid"), so an admin moving fast can confirm without looking back |

- **Status is never colour alone** (same rule): "Pending" in butter, "✓ Confirmed" in mint, "Net Loss" with a minus sign on coral.
- **Coral means "do this"**: the pending-applications badge, Needs-you items, money owed.
- **Numbers** use `sf-display` with `tabular-nums`. Use `Count` for big hero numbers only (totals, days away), never in table cells.
- **Density:** list rows are `min-h-10`/`min-h-11` with a 32–36px avatar. Panels use `p-5 sm:p-6` and `gap-6` between them. Page blocks use `gap-12`.

## Wiring
- **Layout** (`app/admin/layout.tsx`): it runs the super-admin check, then renders `AdminSidebar` next to `<main>`.
  - The layout is `h-screen flex flex-col lg:flex-row overflow-hidden`, so **`<main>` is the scroll container, not the window.**
  - `<main>` keeps `px-4 sm:px-6 lg:px-8` and Poppins for the legacy pages.
- **A Garden page:** `page.tsx` loads its data on the server (or the client page keeps its existing fetch), then wraps its body in `AdminPage`. It is the bleed wrapper that cancels `<main>`'s padding, plus `PortalShell` (tokens, fonts, toasts, sheet portal) and the centred container. Use `width="wide"` (1400px, `gap-6`) for table pages and the default (`max-w-6xl`, `gap-12`) for dashboards.
  ```tsx
  <AdminPage width="wide">
    <AdminPageHeader title="Leads" subtitle="153 total submissions" actions={…} />
    …
  </AdminPage>
  ```
- **The page `h1`:** `AdminPageHeader` (title, the page's real count or subtitle line, an optional hand `note`, and `actions` on the right: the primary as `btnInkSm`, the rest `btnGhostSm`). The Dashboard adds a hydration-safe `sf-hand` greeting (`useNow` + `getGreeting`) above its own h1.
- **No dark mode.** `ThemeProvider` pins the legacy `--admin-*` vars to light. Don't add dark styles to Garden pages.
- **Legacy pages** still use `app/admin/design-system.ts` (`cssColors` → `--admin-*`) and render inside the Garden sidebar unchanged. Migrate them one at a time (see below). Never wrap the whole layout in `GardenIsland`, because that would restyle every legacy page at once.
- **Shared server data:** `getPendingApplicationsCount()` (`app/admin/_garden/pendingApplications.ts`) is wrapped in React `cache`, so the layout badge and a page can both call it at the cost of one query. Add any new sidebar count the same way.
- **After a write**, call `router.refresh()`. It re-runs the layout too, so sidebar badges stay correct.

## Sidebar and nav
- **Links** live in `ADMIN_NAV` (`nav.ts`), grouped by job: Families, Money, School, Messages, Tools. Teacher View sits pinned below them in `ADMIN_NAV_EXTERNAL`. To add a page, add `{ name, href, icon }` to the right group. Use the page's real name and a lucide icon.
- **Active link:** `activeHref(pathname)` picks the **longest** matching href, so nested routes (`/admin/payments/tuition-codes`) light up only their own link. Don't compare with `startsWith` yourself.
- **Badges:** set `badge: "pendingApplications"` (or a new key in `Counts`). The count arrives from the layout. Expanded links show a coral count pill with sr-only text. Collapsed links show a coral dot, with the count in the link's `aria-label`.
- **Remembered state:** the collapsed rail and closed groups are stored in cookies (`sidebarPrefs.ts`) and read by the layout, so the server renders the right state with no flicker. The group holding the current page is always open, and its toggle is disabled.
- **Phones:** a sticky cream top bar opens a left drawer (`role="dialog"`). The drawer reuses `useDialogBehaviour` from `app/parent/_garden/sheet.tsx` (Esc, Tab trap, focus restore, scroll lock) and closes when a link is tapped. Pages need no top padding for the menu button.
- **Rows** are `min-h-11` on phones and `lg:min-h-10` on the desktop rail, which keeps the long nav scannable with a pointer.

## Admin kit (`app/admin/_garden/`)
| File | Piece | Use it for |
|---|---|---|
| `AdminPage.tsx` | `AdminPage`, `AdminPageHeader` | Every Garden admin page (see *Wiring*). |
| `AdminSheet.tsx` | `AdminSheet` | Every drawer. It takes the old `DetailSidebar` call shape (`isOpen`, `onClose`, `title`, `footer`) plus `icon` (emoji bubble), `note` (hand note, e.g. the record's name), `toolbar`, `onBack`, `size="wide"`. It is a right drawer at ≥sm and a bottom sheet on phones. |
| | `AdminSheet` `aside` | A companion panel (call notes, admin notes). At ≥lg the sheet grows to 1040px with the panel in a second column and a **Hide** button. Below lg it becomes a `Segmented` "Details / Call Notes" switch in the toolbar, with a coral dot when `attention` is set (unsaved). Both panes stay mounted, so editors keep their state. |
| | `AdminConfirm`, `AdminDialog` | `ConfirmDialog` / `GardenDialog` that also work on legacy pages. Use them for every confirm, including "Unsaved changes" and "Delete". |
| `GardenScope.tsx` | `GardenScope`, `GardenLayer` | Self-scoping (see below). You rarely call these directly: `AdminSheet`, `AdminConfirm`, `AdminDialog` and `EmailThread` already do. |
| `table.tsx` | `DataTable` | Desktop (≥md): a white `rounded-[28px]` table with a sticky cream header, hover rows and an active-row tint for the open sheet. Phones: `renderCard(row)` as a tappable card list. Props: `columns` (`key`, `label`, `render`, `width`), `rowKey`, `rowLabel` ("Open Jane Doe", for the keyboard button and the card), `onRowClick`, `hiddenColumns`, `activeKey`, optional `selection` (bulk select: header checkbox with indeterminate, row checkboxes, card checkboxes; `isSelectable` + `disabledReason` keep rows like "No parent email" out of select-all), `cardsBelow="lg"` (cards up to lg for wide tables), `rowTone(row)` (tint a row, e.g. excluded transactions). Columns take `hideLabel` (action columns) and `align="right"` (amounts). Under a pinned bar, set `[--table-top:…px]` on a parent so the sticky header sits below it. Without `onRowClick` rows are plain (no button, no pointer). Put `data-row-stop` on any control inside a row so clicking it doesn't open the row. |
| | `ColumnsMenu` | The "Columns" picker (desktop only), a Radix dropdown that stays open while toggling. |
| `filters.tsx` | `SearchField` | Pill search with a clear button. Always give it a `label` ("Search leads"). |
| | `FilterChips` | Toggle pills with counts and a tint dot (`aria-pressed`). The caller owns single vs multi select. |
| | `FilterBar` | Search plus filter groups. Desktop: inline. Phones: the groups move into a "Filters · n" bottom sheet with a **Show n results** footer and **Clear filters**. |
| | `StatTiles` | Big stat cards. With `onSelect` they filter (`aria-pressed`); without it they are read-only totals. Tiles take `hint`; `valueSize="sm"` for money. |
| | `ToggleSwitch` | `role="switch"` toggle ("All Transactions", "Show excluded"). |
| `menu.tsx` | `ChoiceMenu` | Inline single-choice pickers (status, program). A Radix dropdown on desktop, a bottom-sheet radio list on phones. The caller owns the save, the toast and any optimistic value. |
| `sheetParts.tsx` | `SheetSection`, `SheetField`, `SheetFieldGrid` | Garden versions of `SidebarSection` / `SidebarField`, with the same signatures and the same hide-when-empty rule. Sections are white `rounded-[24px]` cards on the cream sheet. |
| | `SendButton` | "Send X email" buttons with sending / sent / error states, and `sentLabel` to keep a verbatim legacy "Thank You Sent ✓". The caller keeps its own state and handler. |
| | `SheetFileList` | Uploaded files (health forms, immunizations, receipts): open, delete through `AdminConfirm`, upload button. |
| `status.tsx` | `StatusPill`, `TagChip`, `TINT_PILL`, `TINT_DOT`, `TINT_HEX`, `LEAD_STATUS_TINT`, `tagTint`, `tintFor(map, key, fallback)` | Tints for statuses and tags. Maps so far: `APPLICATION_STATUS`, `PROGRAM`, `TRANSACTION_STATUS`, `EMAIL_SEND`, `PHOTO_CONSENT`, `PARTICIPATION_LEVEL`, `SY_PAYMENT_TYPE`, `COMMITMENT_INTENT`, `PAYMENT_STATUS`, `TESTIMONIAL_STATUS`, `REFERRAL_STATUS`, `TOUR_STATUS` (all `*_TINT`). Add new maps here, never in pages; labels stay in the pages. `TINT_HEX` is only for legacy callers that still style inline. |
| `avatar.tsx` | `PersonAvatar`, `initialsOf`, `avatarTint` | Photo or tinted initials (`size` sm h-8 / md h-11 / lg), stable tint per id. Use it for every person or child avatar. |
| `board.tsx` | `Board` | Kanban columns (count, tint, `collapsible`). Desktop: 18rem columns scrolling sideways inside their own region; phones: a snap rail of ~85% columns. |
| `masterDetail.tsx` | `MasterDetail`, `MasterColumn` | List → detail (→ aside). ≥lg side by side, each column scrolling; below lg the list alone, then the detail with a back button, the aside behind a `Segmented` switch (Transactions). |
| `tags.tsx` | `TagPicker` | Inline tag editor for any record (chips + "+" dialog, optimistic, error toast). Already `data-row-stop`. |
| `feedback.ts` | `useNotify`, `resultOk` | `notify(result, { success, successMessage, error, retry })` toasts a write from its `{ success, error }` result and returns ok. `{}` counts as success, `null` (a caught throw) as an error. Name the record in both titles. |
| `tokens.ts` | `gardenColors`, `gardenRadius`, `gardenShadows` | Legacy-shaped token objects for files that still style inline (budget tabs): import `gardenColors as colors` to swap a page off `design-system.ts` without rewriting every style. New code uses Tailwind classes. |
| `kit.tsx` | `Panel`, `PanelEmpty`, `Rise`, `Count` | Dashboard blocks. `Panel` takes `id`, `title`, `icon`, `tint`, `note` and `action` ("View all →" with sr-only context). `Rise` replaces `Reveal`; `Count` replaces `CountUp`. |

`Rise` and `Count` use IntersectionObserver through framer-motion, which works inside `<main>`'s scroll. GSAP `Reveal`/`CountUp` attach ScrollTrigger to the window, which never scrolls here, so anything below the fold stays hidden.

### Self-scoped Garden in legacy contexts
Shared drawers open from many pages: `ApplicationDetailSidebar` from Transactions and Programs, `EmailThread` inside marketing drawers. They must look the same everywhere, even on a page that isn't Garden yet.
- `useInGardenShell()` (`app/parent/_garden/sheet.tsx`) is true anywhere inside a `PortalShell`. It is set from the first render, unlike `useSheetPortal()`, which is `null` until the portal div mounts. **Decide "am I in Garden?" with `useInGardenShell`, never with `useSheetPortal`.**
- `GardenLayer` (used by `AdminSheet`, `AdminConfirm`, `AdminDialog`) is a no-op inside a shell. Outside one, it portals to `document.body` inside its own transparent `PortalShell`, which brings the tokens, fonts, toast host and sheet portal with it.
- `GardenScope` does the same inline, with no portal. Use it for a Garden block that sits inside a legacy drawer (`EmailThread` wraps itself in it).
- So a shared component needs no change from its callers: migrate it once and every page gets the Garden version.

### Page-level helpers
Shared within one area, not kit-wide; copy the idea, not the file:
- `marketing/marketingParts.tsx`: `MarketingHeader` (the per-tab h1 inside the Marketing sub-nav), `MarketingStats`, `MarketingEmpty`, `useLatched(value)` (keeps the last non-null record so a sheet keeps its content while it animates closed and focus returns), `useEmailSend()` (sending / sent / error + a guarded `run(action, what, who)` that toasts "Reminder sent · Jane" or the error with Try again).
- `programs/programParts.tsx`: the Programs pills and week rail parts.
- `budget/parts.tsx`: `dbResult` (turns a Supabase `{ error }` into `{ success, error }` for `notify`) and the shared budget helpers.
- `components/MercuryDetailSidebar.tsx` exports `MercuryStatusPill`.

### Layout patterns
- **Sub-nav pages** (Marketing): `AdminPage width="wide"` with `lg:grid-cols-[220px_minmax(0,1fr)]`; the nav is a horizontal scrolling pill row on phones and a vertical list at lg (`aria-current="page"`, the router/URL logic unchanged).
- **Full-height chat** (Messages, DM Monitor): the page fills `<main>` (`-mx-4 flex min-h-0 flex-1 flex-col`) with one white rounded card split into a list column (`md:w-[340px]`) and the thread. Below md the list and the thread take turns, with a back `IconButton` in the thread header. The composer stays pinned at the bottom.
- **List + preview** (Impersonate): same turn-taking below lg, driven by the URL (a selected id hides the list); the preview banner's "Back to list" is the way back.

### List pages on phones (the Leads recipe)
- **Header:** the actions wrap. The CSV export goes icon-only below md (`aria-label` keeps the name). The Columns menu is hidden below md.
- **Search** stays inline; filters move into the `FilterBar` sheet. The button shows the active count in a coral pill.
- **Rows become cards** (`DataTable.renderCard`): the type and status pills plus the date on top, then the name (`font-extrabold`), contact lines, one line of context, and tags. Cards are read-only; tapping opens the sheet, where everything is editable.
- **Inline editors** (status `ChoiceMenu`, `TagEditor`) open as bottom sheets on phones. In the desktop table they are `data-row-stop`, so clicking them doesn't open the row.
- **Sheets** are bottom sheets. A two-column desktop sheet (`aside`) becomes a "Details / Call Notes" switch.

## Migrating a legacy admin page
1. Keep `page.tsx`'s data loading and server actions. Move the UI into `<Page>Client.tsx` (or restyle the client page in place) inside `AdminPage`. **Keep every exported component name and its props**, because other pages import the drawers. Keep every string word for word; only toasts and small hints are new.
2. **Tokens:**

   | Legacy (`design-system.ts`) | Garden |
   |---|---|
   | `textPrimary` | `--sf-ink` |
   | `textSecondary`/`textTertiary` | `--sf-soft` |
   | `accent` | `--sf-sage`/`--sf-sage-deep` |
   | `success*` | mint |
   | `warning*` | butter |
   | `error*`/`danger*` | coral |
   | `info*` | sky |
   | `surface` | white `cardBase` |
   | `bg` | cream |

   Replace inline `style={{ color: colors.x }}` with Tailwind token classes.
3. **Components:**

   | Legacy | Garden |
   |---|---|
   | `DetailSidebar` / `*DetailSidebar` drawers | `AdminSheet` (use `size="wide"` for long records, `onBack` for nested views, `aside` for a notes column) |
   | `SidebarSection` / `SidebarField` | `SheetSection` / `SheetField` |
   | `window.confirm`, hand-rolled modals | `AdminConfirm` |
   | `StatusBadge` / `StatusDropdown` | `StatusPill`, or `ChoiceMenu` when it's editable |
   | Tabs | `PillTabs` / `Segmented` |
   | Filter chip rows, search | `FilterBar` + `FilterChips` + `SearchField` |
   | Grid "tables", `<table>` | `DataTable` with a `renderCard` |
   | Forms | `fields.tsx` (keep `type="tel"` raw unless the old field formatted phones) |

4. **Tables** use `DataTable`: desktop table, phone cards. Never page-level horizontal scroll.
5. **Writes** get a toast that names the record ("Status updated · Jane Doe", "Email sent · Jane Doe"). Errors get **Try again**. Use `usePortalFeedback(false).runSave(…)` for new code; when an old handler already has its own state, keep it and add `useToast().show(…)` next to it. Read the action's `{ success, error }` result: never ignore it. Delete with `AdminConfirm` (danger). Undo is better than confirm for reversible actions.
6. Leave `DetailSidebar`, `SidebarPrimitives`, `StatusBadge`, `StatusDropdown`, `Table` and `design-system.ts` in place while anything imports them (some budget tabs, `app/teacher`, `admin-2`, the print reports). Delete a legacy file only when grep shows no importers left.
7. **Check it** at 1440 and 375: no horizontal overflow (`scrollWidth === clientWidth` on the document and `<main>`), every filter changes the list as before, sheets are right drawers and bottom sheets, Esc closes the top layer only and focus returns to the opener, no console errors. Test writes only when they can be undone, and send no emails.

## Admin gotchas
- **`<main>` scrolls, not the window:** see `Rise`/`Count` above. `position: sticky` inside a page sticks to `<main>`'s top. For "jump to" buttons, call `el.scrollIntoView()` and then focus the h2 (`SectionHeader` with an `id` is focusable).
- **Clock-dependent values** (greeting, "N days away", today's date) render after hydration via `useNow()`, because the server runs in UTC.
- **Server actions called from the client** (for example `getDashboardSnapshot` on Refresh) throw for non-super-admins. Wrap them in try/catch and show an error toast with **Try again**. Never fail silently.
- **Radix menus inside sheets:** portal the content to `useSheetPortal()` so it sits inside the Garden scope and above the sheet (`z-[80]`). React bubbles key events through portals, so stop Escape in `Content`'s `onKeyDown`, or Esc closes the menu *and* the sheet. `ChoiceMenu` and `ColumnsMenu` already do.
- **Radix triggers don't take focus on pointerdown.** If a trigger opens a dialog instead of the menu (phones), focus the trigger first, so the dialog hands focus back to it on close (`ChoiceMenu` does).
- **`hidden md:inline-flex` on a `btn*Sm` doesn't hide it**, because the button string already contains `inline-flex`. Use `max-md:!hidden` or `md:!hidden`.
- **Nested layers:** dialogs opened from a sheet use `layer="top"`. Their Esc and Tab handlers stop propagation, so only the top layer closes.
- **Admin preview of parent pages** (`/admin/impersonate/*`) stays governed by SKILL.md's *Admin preview contract*. Don't apply these admin rules to those pages. Only the admin chrome around them (`ImpersonateShell` list, empty page, `AdminPreviewBanner`) is admin Garden, scoped with `GardenIsland` so the portal pages keep their own shell.
- **Keep the record mounted while a sheet closes.** If you render `{selected && <Sheet …/>}` or clear the record on close, the sheet unmounts mid-animation and focus never returns to the opener. Keep the sheet mounted with `isOpen={!!selected}` and render from a latched copy (`useLatched`, or derived state: `if (open && open !== shown) setShown(open)`).
- **`SheetField` is text only** (`string | number | boolean | null`). For pills, links or lists inside a section, write a small labelled `div` instead.
- **`IconButton` doesn't stop propagation.** Inside a clickable row or card, wrap it in `data-row-stop` (or stop the event yourself).
- **`TextField`'s `required` sets native `required`**, which blocks submit with the browser's bubble before your validation runs. For legacy "Name *" labels, put the asterisk in the label, skip `required`, and add `noValidate` to the form.
- **A server component can't import values from a `"use client"` module** (types are fine). Keep shared constants in a plain `.ts` file.
- **Desktop row click doesn't move focus.** `DataTable` rows open on click, but focus stays put, so focus return lands on `<body>`. Keyboard users use the first-cell button, which does take focus. When testing focus return, focus the row button first.
- **Turbopack can keep serving a stale module** after an export is renamed: the console shows old "Export X doesn't exist" errors marked *from an earlier page load*. Reload; trust `tsc` and the build.
- **A hidden browser pane slows animations.** Wait ~3s after opening or closing a sheet before measuring it.

## Admin pre-ship additions
- [ ] The sidebar shows the page as active (and only that page), with the group open.
- [ ] The page bleeds edge to edge in cream, with no white strip at the sides.
- [ ] Content below the fold appears when scrolled to (`Rise`, not `Reveal`).
- [ ] A refresh or write failure shows an error toast with Try again.
- [ ] A legacy page that you didn't touch still looks the same.
- [ ] Shared drawers still open from their other pages (grep the importers) and look Garden there too.
- [ ] Phones: rows are cards, filters are in the sheet, inline pickers open as bottom sheets, nothing scrolls sideways.
- [ ] Every write and send toasts with the record's name; failures (including thrown errors) toast with Try again.
- [ ] Closing a sheet returns focus to what opened it (checked with Esc and the close button).
