<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Copy the calendar subscription URL from the public custom domain rather than the current preview origin, because external calendar apps cannot access protected preview URLs.
- Store the optional shift period on each shift, not its type, because day/night can vary per scheduled occurrence.
- Use a lazy-loaded FullCalendar time-grid for desktop weekly scheduling; its proven drag/resize engine handles overlaps, midnight continuations and 30-minute snapping.
- Treat weekly calendar dates as São Paulo wall-clock values in a UTC display container; persist only the occurrence's date/start/end so browser timezone, type defaults and remuneration stay unchanged.
- Persist desktop/tablet financial-panel visibility in browser storage scoped to the signed-in user as one value shared by month and week, matching the single amounts-visibility choice; mobile uses independent local state.
- Use the same dashboard layout from the shared 768px non-mobile breakpoint, with side-by-side finance and shared collapse controls, to prevent a separate tablet layout drifting from desktop.
- Persist explicit start/end times on every shift; a database trigger resolves legacy writes from type/period defaults so older published clients remain compatible with required schedule columns.
- Keep monthly calendar start-time ordering in a pure comparator separate from list sorting, so changing calendar order does not change other views.
- Measure intrinsic monthly label widths and use one shared shrink level: full name/period/amount, centered name/period, then centered name; mobile skips amounts, so period symbols outlast money without mixed labels.
- Format month/week amounts with calendarAmount and retain monthly label inner spacing; shorter numbers must not change full finance formatting or remove edge clearance.
- Share the day-mark query, save callback and cycle between month and week; both views edit the same date markings without affecting shifts.
- Size calendars with useFillHeight (measured viewport bottom); month uses viewport minHeight and nested CSS grids with intrinsic day sizes so the card shrinks to its content minimum and contains every week when page-scrolling; never combine a fixed card height with overflowing rows. Week keeps fixed height without inner scroll.
- Expose shifts to AI agents through the OAuth-protected MCP server in src/lib/mcp, one tool per file, using the caller's token so existing row rules keep each doctor's data private.
- The login page honours a validated ?next= path so the MCP consent flow returns to /.lovable/oauth/consent after sign-in.
- Audit the six scheduling/finance tables with immutable database-triggered row images and caller attribution; serialize account writes/restores, replay reverse events under caller RLS in one transaction, and require a fresh preview plus confirmation so published clients are covered without UI changes.
- Define shift periods (keys, labels, emojis, default windows) once in src/lib/shift-time.ts PERIODS; UI, iCal and MCP read from it so a new period cannot drift between surfaces.
- Variable production pay is occurrence-level and always available; ignore legacy type flags in the UI, advertise support in MCP, and write true on type saves for compatibility with older clients.
