/**
 * Pins the legacy admin pages to the light `--admin-*` palette (see app/globals.css).
 * The admin portal is light-only since the Garden sidebar; dark mode was removed.
 * Pages moved to Garden don't read these vars at all.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <div data-admin-theme="light" style={{ display: "contents" }}>
      {children}
    </div>
  );
}
