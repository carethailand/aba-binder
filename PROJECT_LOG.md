# CARE Client Binder — Project Log

Welcome 👋 — whether you're Songg picking this back up, or a new chat/tool (including Claude Code) continuing the work: thank you for taking care of it.

**What this is:** the CARE binder web app (since v2026-12-07-DE split into `index.html` + `css/app.css` + `js/` files; `MODULES.md` is the map) for ABA therapy data at CARE Learning Center. It's backed by Supabase and hosted on GitHub Pages at https://carethailand.github.io/aba-binder/. It holds **real clinical records for children**, so the golden rule of this project is simple: **keep the data safe, above everything else.** Features can wait; data cannot be lost.

> **Starting a new chat or tool? Please read `MODULES.md` and `SAFEGUARDS.md` first, then only the files for your job (never whole big files).** `SAFEGUARDS.md` explains the data-protection rules that must never be broken. Then tell me the ONE thing you want to work on.

---

## Current version
**v2026-12-07-DF** — latest (General Notes feed in a fixed-height scroll box; DE = the file split). Full history lives in the CHANGELOG in `js/00-version-changelog.js` (search `const CHANGELOG`).

> ⚠️ **Rollout reminder:** after any data-safety fix, every device must fully close and reopen the app (not just refresh) and show the new version number *before* re-entering data. A device left on an old cached version still runs the old code. Please make sure the whole team is on **v-AM** and re-enter any School Shadow setup that was lost, once everyone is updated.

---

## ⚠️ Note about this workspace (tasks being deprecated)
From **October 6, 2026**, the "tasks on this computer" mode is being retired — you won't be able to start new ones here. **This does not affect the project**, because everything lives as files in this folder and on GitHub, not inside the app. To keep working after that date, use **Claude Code** (or any tool that can open this folder): point it at this folder and have it read `SAFEGUARDS.md` first. Before Oct 6, please **commit everything to GitHub** (the `index.html` *and* these `.md` docs and the SQL) so the whole project is safely backed up and portable.

---

## Safety rules (never break these)
- **This is children's medical data — protect it first.** Any change to saving/syncing is high-risk: go slow, test, and prefer "warn and refuse" over any chance of overwriting good data.
- **Never fetch or query the Supabase records.** If data needs checking/fixing, Claude writes SQL and *you* run it yourself.
- **Edit a copy, verify (`node --check`), then replace.** Never write straight onto the only copy.
- **Commit to GitHub after every version you're happy with.** Each push is a checkpoint and the recovery source.
- **Version bump every release** (BUILD comment, `<title>`, `APP_VERSION`, new CHANGELOG entry).
- **One editing chat/tool at a time.**

---

## How we work
1. One chat per feature — short and focused.
2. Build → Claude verifies (syntax + logic) → you deploy → **commit to GitHub** → update this log → fresh chat for the next thing.
3. **Capture, don't chase:** anything that comes up mid-way goes in the Inbox below — don't fix it in the current chat.
4. Triage: broken-in-real-use jumps the queue (own chat); idea/improvement waits in Future.
5. "Shipped" = deployed and works once. "Stable" = survived a few days of real team use with no complaints.

### When you START a new chat/tool
1. "Read `SAFEGUARDS.md` and `index.html` before we start."
2. Tell me the ONE feature or fix.

### When we FINISH a feature (Claude will remind you)
1. Claude verifies + deploys the new version to your folder.
2. **You commit `index.html` to GitHub** (the checkpoint — don't skip).
3. Update this log (move the item, update the version line); commit the `.md` too.
4. Close this chat, start a fresh one for the next thing.

> Note to future chats: Songg is new to this workflow and has asked to be reminded, warmly and in plain language, at each finish step. Always lead with "your data is safe."

---

## INBOX (anything new lands here first)
- 
- ~~**Last trial only for % correct targets** (Songg, 14 Dec 2026)~~ DONE in EK (Songg moved it before B4)
- **Print overlap/clinic notes for a chosen day** — let the user pick a date and print/export just that day's overlap (1:1) / clinic supervision notes.

---

## HOLIDAY LIST (improve during the Dec 2026 holiday, after the file split)
_Added 27 Nov 2026 by Songg. Small changes only; aim to finish before the staff training on 4 Jan 2027 so staff learn the final look._
- [x] **General Notes: fixed-size box, newest on top, scrolls.** Done in v2026-12-07-DF on the Sup Notes tab (the General Notes box staff actually see): Notes Feed in a 420px scroll box (`.gn-scroll` in css/app.css, `renderNotesTab` in js/92), newest date on top, same day = last added on top; printing shows all notes. (Correction 7 Dec: `renderLessonCard` in js/85 IS used: Program Edit draws every lesson card with it. Its General Notes and SD notes now use the shared look, v2026-12-07-DG.) Lane: Sessions & Lessons chat (touched only js/92 + css).
- [x] **Printing: notes looked plain** (this turned out to be the "targets not shown" report). Printed notes now bold the label before the colon and show ▸ bullets, like the screen (v2026-12-03-DA: `_drParas` uses `_ssFmt`). Covers supervisor, behavior, program/session/SD/target, School Shadow notes and plain-text BIP plan parts. Lane: Reports & Supervision.

---

- [x] **Same function, same look: notes (step 1 of Songg's rule).** Done in v2026-12-07-DG: one shared notes list (`_noteFeed`) and add box (`_noteAddBox`) in js/85, used on every notes list (Sup Notes, Team Notes x3, lesson General + SD notes in Program Edit and on the Session screen, Behavior, School Shadow observation / recommendations / subject / target notes). Look only, save handlers untouched. Also fixed: Add button white-on-white on Team Notes / School Shadow when no session runs.
- [x] **Walkthrough annoyances (7 Dec, test kit).** Songg picked 7 Dec; done in v2026-12-07-DH (look/behaviour only):
  - [x] "Save failed" badge: tap to close (✕), fades by itself after 20 s, and a hidden badge no longer blocks the End / Cancel buttons (`showSaveStatus` js/82).
  - [x] Supervisor visit Cancel asks first, and warns if BIP logs from the visit are not sent yet (`confirmCancelSupervision` js/30).
  - [x] A session / visit still running on this device shows on the client list (banner with Open + "In progress" chip, `_clRunning` js/55).
  - [x] Starting a 1:1 session opens the Session tab (School Shadow still opens its own tab).
  - [x] Mastery banner names Program Edit for supervisors; therapists read "your supervisor will review it".
  - [x] One date style dd.mm.yy on screen and in print (`_drFmtD` now padded; Introduced/Mastered, plan changes, Finish & Preview header, Edit Session, client list "Last").
  - [x] A label-only note line ("Focus:") is bold on screen too (`formatNoteText`).
  - [x] Lesson General Notes: add box above the list (`addLessonNoteBox`, box `lnadd_<id>`), no "+ Note" pop-up.
  - [x] One message for a new note everywhere: "Note saved ✓", only after the save is confirmed (`_noteSaved`, `_noteSavedLesson` js/85); badge shows one tick.
  - [x] End Session pop-up counts targets differently from the coverage bar. Done in v2026-12-09-DJ: both use one count `_sessCoverage` (js/80). Causes were: DT lessons (bar skipped them, pop-up counted every DT target as "no data" even when filled), a tally of 0 (pop-up and save count it, bar did not), and lessons whose phase is not acquisition/DT (pop-up counted targets the screen never shows). Pop-up now says "N of M targets have no data".
  - Answers: printed Day report / Finish & Preview keep notes oldest first (Songg 7 Dec). The Team note lock when no session runs is intended (not picked).
- [x] **No automatic session hours.** Done in v2026-12-08-DI with Songg's 7 Dec change: Hours box starts empty, a session cannot START (therapist bar, and the supervisor "Cover as therapist" panel which now has its own Hours box) or End & Save without hours, a BIP rate cannot be logged without them; hours stay editable during the session (also on phones) and this session's BIP rates are redone when they change. Original note: Today the Hours box starts at 4 and therapists often leave it, so wrong hours get saved. Wish: start with no hours, and End & Save refuses until the real duration is typed. NOT look-only: hours drive the BIP rate (count / hours, worked out when each BIP log is saved during the session, `logBIP` js/90 reads `ss-time`, falls back to 1 h if empty) and tally graphs (count / sessTime, js/40, 80, 85); `saveSession` falls back to 4. Needs its own chat (Sessions & Lessons + Behaviour): decide how BIP rate is logged before hours are known (e.g. ask for hours before the first rate log, or recalculate the session's BIP rates at End & Save like Edit Session already does), and test in the kit. Before 4 Jan only if Songg wants it; it changes what therapists do at End & Save.

## 🚑 DATA-LOSS SAGA (the hard-won history — keep it visible)
School Shadow data was wiped several times. Each time we found a different door and closed it:
- **URGENT #1 (v-O):** `sbSaveClient` blindly overwrote the whole client record → added a section-level **merge** (only write what changed).
- **URGENT #2 (v-Z):** a stale device auto-created an *empty* School Shadow and the merge treated it as a real change → added the **phantom-empty guard** (an empty/auto-made section can never overwrite real data).
- **Hardening (v-AE):** if the app can't re-read the record (flaky connection), it now **retries then aborts with a message** instead of overwriting.
- **Crash-safety (v-AF):** free-text notes AND School Shadow grid/NET now auto-save a **local draft**, so a reload/logout/closed-tab doesn't lose in-progress work.
- **URGENT #3 (v-AH):** the end-of-1:1-session sync `flushSave` was writing clients directly, **bypassing the merge** → now routes every client through `sbSaveClient`. This was the "whole setup disappears after a 1:1" bug.
➡️ There are now only two places that write a client record (`sbSaveClient` and `flushSave`) and both go through the merge. Keep it that way.

---

## IN TRIAL (shipped, watching in real use)
- **Data-safety stack (v-O → v-AH)** — merge + phantom-empty guard + abort-on-failed-read + note/grid drafts + flushSave routed through the merge. Watch School Shadow especially: setup + records should survive a therapist's 1:1 session on another device.
- **Auto-update button + daily privacy sign-out (v-AA/-AB/-AF)** — devices show an "Update ready" button (no surprise reloads); logins last the day; both wait while you're typing.
- **School Shadow readability + view-past-days + "Recorded by" (v-M/-N).**
- **Mobile Layout Stage 1 (v-Q)** and **BIP collapsibles (v-AG, Stage 4)** — see the mobile project below.
- **5 Oct batch (v-AI → v-AM):**
  - **v-AI** — Case Info: sticky "Save Case Info" bar + "Unsaved changes" cue (fixes case info being lost because the Save button was scrolled out of sight; it was never a data bug).
  - **v-AJ** — Reassign a case's supervisor: a "Sup:" dropdown in the client header (director/admin) moves the case and re-groups the Clients list. (Previously there was no way to change a case's supervisor after creation.)
  - **v-AK** — Demo Client is a shared sandbox: any supervisor can fully use it regardless of assignment (real clients unchanged).
  - **v-AL** — Maintenance tab cards stay open after recording a mark (no more reopening per target).
  - **v-AM** — Program Checklist split into In-progress / Maintenance / Hold sections; lessons move between sections automatically by phase. Hold section has a Resume button (reuses existing logic). Program Edit tab untouched.

---

## STABLE (shipped and proven) — highlights
Through ~v-L (full details in the in-app CHANGELOG): edit session time (BIP rate recalc); edit/delete session icons in the checklist; delete session (blank = one confirm, data = type DELETE); unified note styling; School Shadow time-first grid + grid/NET save together + QCD recording; tally no longer saves a misleading 0; Team Notes de-duplicated; School Shadow summary in the progress report.

---

## 📱 MOBILE LAYOUT PROJECT (iPad / iPhone) — multi-stage, IN PROGRESS
**Goal:** every tab reads cleanly on iPhone + iPad so therapists can record *in-session* and stop the paper → retype double-entry.
**Playbook:** follow `CaRe_mobile_layout_checklist.md`.
**Presentation-only** — do NOT change save/sync logic or input IDs / data-attrs / handler names (version-bump metadata excepted). Test every stage on the **demo client** (save → reload → confirm) and commit after each stage as a rollback point.
- [x] Stage 1 — Shared shell (v-Q): scrolling pill tabs, one-line top bar, compact session bar, roomier cards, bigger tap targets.
- [ ] Stage 2 — Session/supervision card polish (remaining: true segmented 1:1 / School Shadow toggle).
- [ ] Stage 3 — Lesson / session recording cards per data type. ★
- [ ] Stage 4 — BIP tab + collapsible therapist sections (landed as v-AG — verify/commit). ★
- [ ] Stage 5 — Remaining tabs (School Shadow polish, Case Info, ABC, notes, Report).

---

## TO DO — next work session (added 9 Nov 2026)
_Wish-list from Songg, 2–9 Nov 2026. Nothing built yet. Answer the ❓ first, then build one at a time._
- [x] **Bug: Print "Include lesson data & graphs" shows nothing for non-% targets** — 14 Nov: Songg confirmed lesson data now shows (after BX/BY update). Maintenance + DT added in CA. (reported 9 Nov). 14 Nov: tested Day report with fake rating/tally/TA/First-Trial data, and all printed with graphs. Found and fixed (BX): rating showed as "75%" instead of "rating 4/5". Not covered at all by the Day report: DT-phase lesson data (`ld.dtData`), maintenance +/P/− probes, and School Shadow daily data. Need Songg's example. Rating / tally / TA / First-Trial-only targets print no data or graph, % targets do. Day report code (`_dayReportHtml` → `_drTdVal` + `_drTargetChart`) does have branches for each type, so the cause is still unknown. Test with fake data on port 8767 first. ❓ Which print: Report → Day report, or Finish & Preview? Which target type did you see it on?
- [x] **School targets summary + graphs since last observation** (14 Nov). Done in v2026-11-14-CC: "School targets" block (current targets + mastered / new / on hold / resumed since last observation, with dates); school graphs + monthly overview cover since the last school observation (latest date of anything made in a school visit, cap 3 months; else 4 weeks). New school/NET targets store addedDate/addedKind (older targets have none, so they never show as "new"). School notes get a heading.
- [x] **School report fixes — Step A** (14 Nov). Done in v2026-11-14-CB: BIPs follow visit type (School = School Shadow BIPs, Overlap = 1:1, Clinic/All = both); School Shadow tick box adds school BIPs + ALL that day's school notes whatever visit they were written in; empty Lessons hidden on School reports. School data window: changed to since last observation in CC.
- [x] **School observation notes — Step B** (14 Nov). Done in v2026-11-14-CD: School Shadow tab has a Recommendations box and "Observation notes by subject" (subjects from the timetable + "+ Add subject"; each card opens/closes, all start closed). Notes and recommendations are written only by supervisors during a School observation visit; edit/delete = admin/supervisor/director. Newest first in a scrolling box. Stored note by note (ss.snotes / ss.recs / ss.obsSubj maps, merged piece by piece like tnotes). Day report (type School or All, or School Shadow box ticked) + Finish & Preview: School notes → Recommendations → School targets → target updates → data → Observation notes by subject (that day only). Supervisor school notes also became one scrolling box; deleting one now asks first. A custom subject can be removed only while it has no notes. Finish & Preview change count now includes School Shadow changes (snapshot `school` part via `_ssSnap` / `_ssSupChanges`; visits started on an older version skip it), so the therapist notification counts them too.
- [ ] **School Shadow archive (end of academic year)** (added 14 Nov). Like the 1:1 archive, which clears everything after archiving. Need to work out how for school: timetable, school targets/NET, checklist data, school notes, subject notes, recommendations, school BIP? What is kept/viewable/printable afterwards, and how the new year starts. ❓ Think through with Songg before building.
- [x] **School notes: one scrolling box instead of a closed card per visit** (idea 14 Nov; done in v2026-11-14-CD). Today each supervisor school note is its own closed card. Idea: one box, newest note at the top and open, older notes below with a scroll bar (like the "What's new" update panel). Same idea could apply to the subject cards in Step B.
- [x] **Subject cards: one subject per card** (14 Nov, v2026-11-14-CE). Timetable boxes split at "/" into separate subjects; when a box names more than one class code, only the child's class from Case Info → Class / Room is kept; class codes and "both" removed; no duplicates. If Class / Room has no class code, all parts show. Timetable data unchanged (`_ssCellSubjects`, `_ssClassCode`). Rule: CHANGELOG / log / commit text never quotes a real child's timetable, class or subjects (16 Nov).
- [x] **Lesson graphs missing on clinic reports** (19 Nov, v2026-11-19-CG). Cause: a target's graph printed only when there was session data on the report's exact day; also sessions saved on another device after the client was opened weren't on this device. Fix: with "Include lesson data", every target with data in the period prints ("no data on this day · last <date>" + graph); Clinic/All reports go back at least to the last clinic visit (`_drLastObs`, max 3 months); Day report and Finish & Preview fetch new sessions first (`_drFetchNewSessions`, adds only, never replaces).
- [x] **Day report: DT, teaching steps, maintenance, stimuli** (14 Nov). Done in v2026-11-14-CA: lesson data prints DT-phase lessons (step, FT, c/t, 4-week graph, last 4 FT) and the teaching step on each target line; new tick box "Include maintenance probes & stimuli checklist" = last 3 probes per mastered target + that day's stimuli marks (moved out of lesson data).
- [x] **School Shadow data in the Day report** (14 Nov). Done in v2026-11-14-BZ: tick box "Include School Shadow data & graphs" (Day report + Finish & Preview; auto-ticked for School observation). Per school target: today by subject (C/P/−), % independent, 4-week graph + dashboard (by subject, by time of day, hardest). Per NET target: today c/t %, 4-week graph.
- [x] **BIP summary in every Day report** (9 Nov). Done in v2026-11-14-BY. Every BIP and setting listed daily, with the last recorded value, 4-week days/average/highest/goal, and the trend. Trend = best-fit line, ±20% of the average; needs 4+ days; only data after the latest break or plan change; "Variable" if very scattered. Also First Trial "last 4" in lesson data. Today's BIP data for that day (count / rate / duration per behavior, 1:1 and School), not only in Print BIP.
- [x] **BIP text: always bold the "Name:" part** — done in v2026-11-11-BW, even when nothing follows the colon. App and print (shared `_bipBlock`).
- [x] **BIP edit boxes too small; can't scroll on iPad.** — done in v2026-11-14-BX (plan boxes grow with text; Add/Edit BIP window scrolls as one page). Idea: boxes grow as you type, and the form scrolls (maybe full-screen on iPad). ❓ Is it the supervisor's Edit BIP form?
- [x] **Break line for sick/absent/holiday built (v2026-11-25-CZ)** per Songg's answers: a prompt on the first session back after 7+ days (Sick / Absent / Holiday / Other), one break per client drawn as a dashed labelled line with the days since the last session ('Sick · 7 days') on every graph, data line stops at the break; anyone on the case can add; once added nobody else is asked; supervisors/directors delete (asks first); client menu → Breaks lists, adds for any date and deletes. Tested on fake data only. Original note: Songg's answers (25 Nov 2026): this copies the paper-graph habit: after a pause, on the FIRST session back the therapist draws a labelled line between the last session and the resume date, then carries on. Wanted on all graphs. Labels: Sick, Absent, Holiday, Other. Any therapist on the case can add it; once one person has added it for that date it is done for everyone (no duplicates). Open: one shared system or keep separate from the existing phase-change markers and BIP breaks. Recommendation: ONE break entry per client that feeds every graph, existing markers left alone (they mean plan changes). Mock-up first. Must be ready before the staff training on 4 Jan 2027.
- [ ] **Therapists tick 'met criteria' and move a target to the next step themselves** (Songg 25 Nov 2026). Build AFTER the file split. Songg wants to train all staff on the binder first: training day is 4 Jan 2027.
- [x] Staff account check (25 Nov 2026): read-only list reviewed with Songg. Nothing needs deleting. Inactive generic early accounts have no data and stay under the collapsed Former staff list; former therapists with sessions are kept. The two active generic accounts are Songg's own: a demo therapist account (kept) and an old test account with no data (Songg removes it; guarded delete SQL given).
- [ ] **Trial count = hard minimum.** Today the Total trials box has a fixed `min="5"` that isn't enforced (3 still saves) and clashes with a supervisor setting of 3. Plan: the supervisor's number is the minimum, block saving below it with a clear message, remove the fixed 5. ❓ Can a TX type MORE than the set number?
- [x] **Maintenance criteria?** Skipped by Songg (25 Nov 2026): no automatic maintenance rule wanted. Original note: Today maintenance targets have none: +/P/− per date, they stay until Reintroduce/Archive, nothing auto-removes them (the team thought otherwise). ❓ Want e.g. "3 + in a row → ask the supervisor to archive"?
- [ ] **Checklist: where do notes go + show SD/R on the target card.** ❓ Which checklist: First-Trial (C/P/I/N/A) target, Program Checklist tab, or School Shadow checklist?

### Idea under evaluation — Parent view / parent accounts (3 Nov 2026)
Risk first, nothing to build yet. The biggest risk is a parent seeing another child's data, because every table would need a per-child rule. Also: the app loads all clients at start, staff-only notes, custody/who approves access, PDPA consent. Suggested stages:
1. Staff send a parent summary (no login).
2. A read-only parent page fed by a narrow server function (one child, approved fields only).
3. Full parent accounts, only after the "therapists see only assigned clients" database rule.

❓ What should parents see, and who approves and removes access?

---

## FUTURE / IDEAS (discussed, not built)
- **Discharged case management** — *requested 17 Oct 2026, design proposed.* Supervisor/director marks a client "Discharged" (date + optional reason) → client moves to a collapsed "Discharged" section, read-only, hidden from therapists' lists; "Export full record" (Archive printout + data file); "Reactivate" if they return. Permanent removal is never an app button — SQL for Songg to run only after the export is checked (check clinical-record retention rules first). Open question: can therapists still view discharged clients read-only?
- **Storage & loading (measured 17 Oct 2026):** database ≈ 2.9 MB of 500 MB (327 sessions since 12 Jun 2026; 141 in the last 30 days) with only ~10% of clients on the app. Space is fine even at full rollout (~50–100 MB/yr). **URGENT before adding more clients:** the app loads only the latest 500 sessions across ALL clients → passes the limit ~late Nov 2026 at today's pace, and at full rollout (~1,400 sessions/month) would show only ~10 days of history; it also downloads everyone's data at every login/reload, which at full rollout could exceed the free plan's monthly download allowance (~5 GB — check Supabase Usage). Fix = per-client loading — **built in v2026-10-17-BD**. Next: Discharged case management; then database rule so therapists can only fetch their assigned clients.
- ~~Stimulus list (simple version)~~ — **built in v2026-10-16-AY** as the Stimuli Checklist tab (see CHANGELOG).
- **Download report as Word (editable)** — *on hold: Songg checking with the supervisor team (16 Oct 2026).* Add a "Download Word" button next to PDF in Day report + Finish & Preview. Options assessed: (A) HTML→.doc, small effort, editable text but graphs don't show; (B) A + graphs converted to pictures first — **recommended**, medium effort, test in Word for iPad; (C) true .docx built piece by piece — larger, every report change made twice. Read-only export (no data risk). Open questions: where they edit (Word desktop / Word iPad / Google Docs), whether graphs are needed in the editable copy, keep PDF button too (suggested yes).
- **Observation narrative box** — one free-form note on School Shadow (`Label:` / `- bullet` / `Rec:`).
- **Finish-supervision report** — reorganize what prints by supervision type.
- **Client-wide lesson-graph phase breaks.**
- **Promote-to-next-academic-year** for clients/lessons.
- **Independent coverage warnings.**
- **Rich-text notes.**
- **Stimulus note on rating targets.**

---

_Last updated: 10 Oct 2026 — current app v2026-10-10-AO. Security: AN (app sends each user's login with every request) + database locked to active staff only (verified: a stranger sees 0 rows on every table). Code now lives in the GitHub clone `Desktop/CARE/aba-binder`; Songg pushes with `git push` (token in Keychain, expires ~6 Jan 2027). Mobile Stage 5 started: AO = phone login screen._
- [ ] Dark mode (Songg asked 10 Dec 2026; PARKED - stabilise every feature first, then decide). Findings: the stylesheet has a small palette (`--bg --card --text --border`...) but about 850 colours (124 shades) are written inline in the js files, so a plain variable swap is not enough. Option A (recommended first): one dark stylesheet that also covers inline colours (filter-style), a moon button in the top bar, follows the device setting, remembered on the device; printing, Day report and the offline archive stay light; test on a real phone (Safari speed). Option B (later polish): hand-picked dark colours per shade. Look only, never touches saving. Lane: Look & Feel.

## Health check plan (started 20 Nov 2026)
Ranked findings from the full health check, worked one at a time (each its own version, tested, then pushed by Songg):
- [x] Plain-language save/delete error messages; console no longer logs database replies (v2026-11-20-CH).
- [x] Deletes: "deleted" shows only after the database confirms (sessions, BIPs, BIP log entries, ABC entries, lessons, archive) (v2026-11-20-CI).
- [x] Removed the admin "Reset ALL data" button and its code (v2026-11-20-CJ).
- [x] Removed the admin "Import" button and its code (v2026-11-21-CM). Full Export + Archive/Restore Archive stay; review Restore Archive in the full audit.
- [x] Add-Client full-name warning: not wanted (Songg 21 Nov). Note: supervisors sometimes enter full names as client names, so print titles / archive file names can contain them — revisit during the access/privacy design.
- [ ] Full function audit: review every button/feature left from the early builds — is it still needed, is the logic safe, is there a better way? (Songg agreed 20 Nov.)
- [x] Client names in file names / print titles: checked 20 Nov — the app's client names are already short codes, so nothing to change. Optional idea: a gentle warning in Add Client if the name looks like a full name.
- [x] Clearer "new version available" banner under the top bar; never reloads by itself, asks first if typing/in a session (v2026-11-20-CK).
- [x] Old local note drafts: erased after 3 days and on a manual logout (asks first); automatic end-of-day sign-out keeps them; session/BIP/School Shadow/stimuli drafts are never auto-cleared (v2026-11-21-CL).
- [ ] Backups: 4-monthly archive + export of all cases; plan an extra routine export. Check Supabase plan/backups page.
- [ ] Access: therapists see only assigned clients (cover sessions / team rotation need a temporary-access design); supervisors see all but edit only their own cases (may cover as therapist); admin sees admin pages only. Needs design before building.
- [ ] Split index.html into separate files (styles, reports, lessons/BIP/School Shadow, saving last). Planned for the long holiday break, after archive. Model layout: the therapist portal (css/, js/ one file per area). Tag files with the version so old caches cannot mix.
- [ ] Admin page (Staff & Access) redesign — noted 20 Nov: role drop-down is too narrow (shows only its arrow); one chip per client on every staff row makes a very long page; old unused/legacy and test accounts clutter the list; no way to give temporary cover access (team rotation). Ideas: wider role box, search/filter by staff or client, assignment grid, cover access with an end date, a tidy-up for legacy/test accounts. Design with Songg first.
  - Admin page note (20 Nov): inactive "Legacy" accounts include former therapists who may have data on cases, so they are never deleted — only grouped under a collapsed "Former staff" section (no Upgrade/Reactivate clutter). Login is Supabase-only now (legacy accounts cannot log in). Early generic test accounts: check with read-only SQL that no records use them before hiding.

## Access rules design (decided with Songg, 21 Nov 2026 — not built yet)
Decisions:
- **Enforce in the database** (not only on screen): a therapist's login can read only assigned cases + cases they currently cover.
- **Who may grant cover:** the case's supervisor, a director, or an admin.
- **Cover length:** usually a single day; sometimes planned ahead on certain days, so a cover grant is a LIST of chosen dates (not necessarily consecutive). Access switches on only on those dates (Thailand date) and off again by itself. Records made during cover stay on the case.
- **Supervisor covering as a therapist on another supervisor's case:** may run sessions/record notes only; cannot change the program, targets or plan.
- Existing rules to keep: therapists see only assigned cases; supervisors see all cases but edit only their own; directors edit all; admin sees the admin page only.
Plan (stages, each tested and with undo SQL; Songg runs all SQL):
1. Cover access feature: `case_cover` table (case, therapist, one row per cover date, who granted), a "Cover" control on the case screen and admin page, app-side checks. No lock-down yet.
2. Database read lock: staff-only policies tightened per table (clients, lessons, sessions, behaviors, ABC, BIPs, summary view) using a helper function "can this login access this case today?". Needs an undo script saved as `(keep) UNDO`. Do AFTER the year-end archive/holiday, with a rehearsal on fake data.
3. Database write lock (supervisor edits only own cases; cover supervisors can only add sessions/notes).
Open questions: can admin see the client list (codes) to assign staff, without records (needs a names-only view)? Cover therapist visibility of earlier history on that case (assumed yes, for the cover dates).
- Cover access, more decisions (21 Nov 2026): (a) covering staff can READ the case (read-only) from a "Can read from" date, default 3 days before the first cover day, changeable per cover; recording only on cover days. (b) Juniors: no limit on which cases they can cover for now (the scheduler decides); seniors, QCD and supervisors can cover any case. A "Team" field and "previous cases" memory are possible later, not needed now. (c) The picker does not show who is free. (d) Database: new table `case_cover` (client_id, user_id, cover_date, read_from, granted_by), staff-only policy, no foreign keys.
- [x] Access Stage 1 built (v2026-11-21-CN): Cover button + calendar on the case screen, 'Covering today' / 'Read only until' tags, view-only rules for read-ahead, supervisors cover = session only. Needs the `case_cover` table (created by Songg 21 Nov). App-side only; Stage 2 (database read lock) and Stage 3 (write lock) still to do after the year-end archive.
- [x] Admin page Cover tab (v2026-11-21-CO): all planned cover from today on, by date; + Add cover (choose case first), Remove, Refresh. Directors and admins only (it lives on the admin page). Past days are not shown (timekeeping is a separate system).
- [x] Admin Staff & Access redesign (v2026-11-21-CP): search + role filter, By staff / By case, Edit cases (tick-list + Save, merged with the latest server list), collapsed Former staff, role/active changes save one column and are confirmed before the screen changes.
- [ ] Look & feel (Songg 21 Nov): she likes the binder blue and wants it consistent with the CARE logo and the Therapist Portal. Portal style = cream/sage/clay with logo blue-yellow-pink touches, serif headings, real logo image. Ideas: use the real logo image in the header, "CARE" in capitals in titles, shared fonts; calm colour themes (Calm ocean = keep blue, Sage, Lavender, Peach) then dark mode after the file split.
- [x] Look & feel step 1 (v2026-11-21-CQ): real CARE logo (assets/care-logo.png) on login, top bar (white pill) and browser tab; "CARE Thailand" wording; staff page grouped by role in separate cards; By case grouped by supervisor. Next ideas: shared fonts/rounded corners with the Portal, calm colour themes, dark mode after the file split.

## Supervisor runs School Shadow as therapist (decided with Songg, 22 Nov 2026 — not built yet)
Today a supervisor's "Start Session (as therapist)" always starts a 1:1 session, and the School Shadow daily grid / NET entry / End & Save are blocked for supervisors (`_ssCanRecord`, `_ssSaveEntry`, `_ssSaveNetDay`, `_ssSaveAll` allow therapists and QCD only).
Decisions: (1) a supervisor may record School Shadow like a therapist (grid, NET trials, notes, BIP logs, End & Save), under their own name; (2) own cases any day, another supervisor's case only on cover days (same cover rule as 1:1, no new setup; program/setup stays read-only there); (3) the "Start Session (as therapist)" bar gets the same 1:1 | Shadow switch therapists use; "Start Supervision" incl. School Observation is unchanged. School observation notes / subject notes / recommendations stay tied to a School Observation visit.
Build plan: allow `_ssCanRecord` for supervisor/director when a session on this case is active and the case is not view-only; add the switch to the supervisor start bar; test own-case, cover-day, other-case-blocked, and that observation visits are unaffected.
- [x] Supervisor runs School Shadow as therapist built (v2026-11-22-CR): 1:1 | Shadow switch on the supervisor start bar, `_ssCanRecord` gate, own case any day / other case on cover days, setup read-only while covering.
- [x] Session banner redesign, Option B (v2026-11-22-CS): equal-block grid for the 4 banner states, one badge, phone layout (compact in-progress bar), supervisor bar = Supervise | Cover as therapist panels; School Shadow setup + observation-note box hidden while a supervisor acts as therapist.
- [x] Smaller session banner + phone top bar (v2026-11-22-CT): compact sizes, supervisor banner one row on wide screens, logo no longer covers the Clients button on phone (Admin/Password/Update shown as icons).
- [x] Closed (Songg 22 Nov, closed 25 Nov): (1) busy client list was redesigned (calmer list and client page, v-CT/CU); (2) 'hide target edit for School Shadow when logged in as supervisor' - Songg said no more worry about it, nothing to change (in a therapist-style session all target edit controls are already hidden).
- [x] Calmer client list + client page (v2026-11-22-CU): one-line rows with search, grouped by supervisor (side by side on wide screens); client page header = name + diagnosis + a ⋯ menu (Change supervisor / Give cover / Archive), quiet info line, compact graph-month control, repeated yellow notice removed. DOB no longer shown on the list.

## Notes: edit / delete audit (23 Nov 2026 - requested by Songg, not built yet)
Where notes live and what can be done today (all edit/delete need an active session or supervision visit via `requireActiveSession`):
- Sup Notes tab (`c.notes`): add yes, edit yes (supervisor/director), DELETE MISSING.
- Lesson general notes (`l.supNotes`, saved by position, no ids): add yes, edit yes (supervisor/director), DELETE MISSING.
- Target-set notes (`sd.notes`): add yes (one per person per day, re-saving overwrites), edit no, delete yes (supervisor/director).
- Behavior notes (`c.behaviorNotes`): add (sup), edit MISSING, delete yes (sup).
- Team notes (`c.commNotes`): add (therapists), edit MISSING, delete yes (author, supervisor/director/admin).
- School Shadow observation notes (`ss.notes`): add (sup/director/admin), edit MISSING, delete yes (asks first).
- School Shadow target notes, subject notes, recommendations: edit + delete exist.
- Session notes / parent note: editable via Edit last session.
Plan: add the missing delete/edit, confirm before every delete (shows the note), saves confirmed with plain failure messages, allow tidy-up without starting a visit for people allowed to edit that case, give lesson/target-set notes ids (delete by id, never by position). Awaiting Songg's answers on who may edit/delete.
- [x] Notes edit/delete built (v2026-11-23-CV) per Songg's answers (supervisors/directors any note on cases they can edit, therapists own; no visit needed for edit/delete; confirm before delete, permanent). Added: delete for Sup Notes + lesson General Notes; edit for behavior notes, team notes, target-set notes, School Shadow observation notes; behavior/team delete buttons now work without a running session.
- [x] Logout 'unsaved note' warning fixed (v2026-11-23-CW): false alarms came from pop-up/edit text boxes and Case Info notes keeping a typed-text copy that was never cleared on save; now only the real note boxes keep one (whitelist `_FD_INFO`), cleared on save, old leftovers swept; the pop-up lists each unsaved note (client, which box, start of text) with Go to this note.
- [x] School Shadow rating targets built (v2026-11-23-CX), as agreed with Songg: a school target can be First trial or Rating (type and scale fixed once created; scale starts at 0 or 1, top number up to 5, a label for each number, a 0 needs a label). Recording is one tap-to-cycle box per period (blank, C, P, -, N/A; ratings: blank, numbers, N/A). Average rating shows in the daily row, School checklist, monthly overview, report summary and Day report. NET ratings are NOT built yet (NET records correct out of total; would reuse the same scale setup and average code as a separate step if wanted).
- [x] New look to match the Portal, part 1 (v2026-11-25-CY): same web fonts (serif headings, clean body text, Thai versions) and softer rounded corners on cards, buttons and boxes. Colour themes and dark mode wait until after the file split (colours are written inline in hundreds of places).
- [ ] Later, only if Songg asks: rating type for NET targets; a way to step backwards in a box (today you keep tapping round).

## File split prep (27 Nov 2026, no app change)
- Done: backup check (database is on the Free plan = no automatic daily backups; only Full Export files), local rollback tag `pre-split-v2026-11-25-CZ`, private fake-data test kit, split tool, release script, MODULES/FUNCTIONS drafts (kept outside the repo until split day). Split rehearsed on a copy: identical pieces, smoke test passed, "Please refresh" check works.
- Next: Songg decides backup (Pro plan or regular Full Exports), makes a fresh Full Export, pushes the rollback tag, confirms feature freeze + split date; then the one-time "Binder · Split" chat.
- Waiting on Songg: the four items above.

## Reports & Supervision hand-off (3 Dec 2026)
- Done: v2026-12-03-DA, printed notes formatted like the screen (bold "Label:", ▸ bullets); tested on the fake-data kit, smoke test passed.
- Next: nothing open in this lane; holiday item 1 (General Notes box) belongs to Sessions & Lessons / Behaviour & Breaks.
- Waiting on Songg: nothing for this change.

## Data & Safety hand-off: full archive (7 Dec 2026)
- Done: v2026-12-07-DC. "Archive old data…" makes one read-only file with every tab (Case Info, Checklist, every session in full, Program, Maintenance, Stimuli, Behavior, ABC, Sup Notes, Team Notes, School Shadow) plus the complete record inside it (downloadable as .json from the last tab). Reads everything fresh from the database; no file if any read fails. Keep / Remove is now chosen inside the binder (Keep is the default). Tested on the fake-data kit, including a new invented full-history practice child; smoke test passed.
- Checked 7 Dec: a Full Export holds every table and every part of each case. Not in it: past cover days, record creation times (except sessions), login accounts.
- Next: the file split ("Binder · Split" chat). Re-check the cut lines first: the archive section changed size.
- 7 Dec: Songg tried it on a real case; only the SD "Changes" list showed computer code. Fixed in v2026-12-07-DD (also DT step changes, step mastery records, Case Info services).
- Waiting on Songg: push the rollback tag (re-cut at the current version); split go.

## Split hand-off (7 Dec 2026)
- Done: v2026-12-07-DE = the one-time file split (index.html + css/app.css + 23 js files, cut in the original order, glued copy byte-identical; nothing staff see changed). Kit: smoke PASS, full archive on the practice full-history child, "Please refresh" when a piece is missing. MODULES.md + FUNCTIONS.md now in the repo. Rollback if ever needed: `git revert` the DE split commit and push (puts the single file back; tag `pre-split-v2026-12-07-DD` marks it too).
- Next: soak until the year-end archive; holiday list items as one small lane chat each (read MODULES.md first).
- Waiting on Songg: nothing for the split once it is confirmed live.

## Sessions & Lessons hand-off: General Notes box (7 Dec 2026)
- Done: v2026-12-07-DF, Sup Notes tab Notes Feed = fixed-height scroll box, newest on top (holiday item 1). Kit: smoke PASS; order, scroll, phone width, edit and delete (including a note with no id) checked on practice notes.
- Found (CORRECTED 7 Dec, Planning chat): this was wrong. `renderLessonCard` is called by `renderLessonsView` (Program Edit), and its "+ Note" button calls `addLessonNote` / `saveLessonNote`. Nothing to tidy up.
- Waiting on Songg: nothing for this change once it is confirmed live.

## Planning hand-off: same function, same look - notes (7 Dec 2026)
- Done: v2026-12-07-DG (LIVE 7 Dec, commit 2c078b6, verified live) = one shared notes list + add box on every notes list, look only. Kit: smoke PASS twice, every tab on every practice child opens with no errors, supervisor visit (notes on Sup Notes, Behavior, Program Edit, School Shadow; Finish & Preview print) and therapist session (data, team note, End & Save, edit + delete own note), phone width.
- Next: Songg picks which walkthrough annoyances (HOLIDAY LIST) to fix before 4 Jan; then the next shared piece (save messages) in its own chat.
- Waiting on Songg: answers to the two ❓ in the walkthrough list.

## Look & Feel hand-off: walkthrough annoyances (7 Dec 2026)
- Done: v2026-12-07-DH = Songg's 9 picked walkthrough fixes (save badge, visit Cancel asks, running session on client list, Session tab on start, mastery wording, one date style, label bold, lesson note box, one "Note saved ✓"). Kit: smoke PASS twice, supervisor visit (lesson / Sup / Behavior / School Shadow notes, failed lesson save shows no "Note saved", Finish & Preview, Cancel keep/yes), therapist (start -> Session tab, reload -> client list banner, team note), phone width.
- Next: the "no automatic session hours" idea (HOLIDAY LIST) needs its own chat because it changes BIP rates; End Session count mismatch still open.
- Waiting on Songg: whether to do the hours change before training on 4 Jan.

## Sessions & Lessons hand-off: no automatic session hours (8 Dec 2026)
- Done: v2026-12-08-DI (js/20, 30, 55, 82, 90 + css). Kit: smoke PASS twice; therapist start refused without hours, BIP rate 4 / 2 h = 2, hours changed to 2.5 -> 1.6 in DB, failed re-send kept on device and synced at End & Save (4 h -> 1.0), End & Save + BIP log refused with empty box; supervisor as therapist start refused, hours kept over a redraw, tally 6 in 1.5 h graphs 4; School Shadow End & Save refused then saved with 2.5 h; phone width.
- Next: End Session count mismatch (HOLIDAY LIST) still open. Old sessions keep their saved hours (nothing changed in the data).
- LIVE 8 Dec 2026 (commit 95a03c1, publish run green, live BUILD + all files byte-identical).
- Waiting on Songg: tell staff to type their hours before pressing Start (it changes what therapists do at Start).

## Sessions & Lessons hand-off: End Session count = coverage bar (9 Dec 2026)
- Done: v2026-12-09-DJ (js/20, 50, 80 + FUNCTIONS/SAFEGUARDS). One shared read-only count `_sessCoverage`; a DT lesson counts as one target; a typed 0 counts as recorded. Kit: bar and pop-up agree at 0/5, 3/5 (pop-up "2 of 5"), 5/5 (no pop-up, all data incl. tally 0 and DT saved); held + maintenance lessons not counted; smoke PASS.
- Next: nothing left in this lane from the HOLIDAY LIST walkthrough.
- LIVE 9 Dec 2026 (commit 4f238f3; first publish run failed at deploy-pages on GitHub's side, empty-commit re-run aeb959c green; live BUILD + all 25 files byte-identical).
- Waiting on Songg: nothing.

## Behaviour & Breaks hand-off: BIP logs on School + Home days, Edit split by setting (10 Dec 2026)
- v2026-12-10-DK released: waiting BIP logs leave a device only by their own id and send by themselves (js/82 `_bipSendOne`/`_bipSendPending`, js/10 `sbUpsert` opt quiet/ignoreDup, js/90, js/30, js/20 discard keeps logs); Edit 1:1 session (Program Checklist) shows only 1:1 sessions/logs, new "Edit a School day" in the School Shadow tab (js/20, 70, 87). Kit smoke PASS x2, same-day School-then-Home replay OK. SAFEGUARDS v-DK bullet added.
- Next: supervisor-as-therapist logBIP setting (School as-therapist logs tagged 1:1); maybe a School-day delete (not built).
- Waiting on Songg: nothing for this lane. Missing home BIP logs for one case were added by SQL Songg ran (10 Dec).
- v2026-12-10-DL released (Step 2): School checklist has a ✏ per day (same rule as the 1:1 checklist), past School day grid + NET editable on the School Shadow tab (`_ssGridEditGo`/`_ssSaveDayEdit`, own draft key care_ss_edit:, keeps cells not on screen, adds edBy/edAt, refused while a session runs); missed BIP entry belongs to the session's therapist (js/70, js/20, css). Kit smoke PASS (176).
- v2026-12-10-DM released: logBIP/logABC setting = running session first, then supervision visit (supervisor as-therapist School logs were saved as 1:1); 🗑 Delete School day on the School checklist (`_ssDeleteDay`/`_ssReallyDeleteDay`, sessions first via shared `_delSessCore`, then grid/NET); School checklist also shows School sessions with no boxes; ABC ✏ edit (`_abcEdit`/`_abcSaveEdit`, own entries for therapists). Kit smoke PASS (180).
- Songg decided (10 Dec): the hidden Sep-Oct BIP logs on two cases are left as they are. 
- v2026-12-10-DN released: Edit BIP warns before un-ticking 1:1/School on a plan with logs (`_bipCtxWarn`, Save anyway), Start buttons say 1:1 / Shadow (js/90, js/55).
- v2026-12-10-DO released: School checklist (`_ssChecklist`, js/70) splits mastered / on-hold School and NET targets into their own sections below the active ones, look only (Songg's request, 10 Dec). Kit: smoke PASS, all six sections, retired-with-no-ticks hidden, ✏ edit + Edit grid & NET still open. Next: nothing in this lane. Waiting on Songg: nothing.
- v2026-12-10-DP released: School Shadow Monthly overview restacked (By subject over By time of day, one-line short bars, each target opens/closes, Open all / Close all, rating cards too; js/70 `_ssMoCard`, `_ssRow`, `_ssRRow`, `_ssMoStack`). Printed report unchanged. Kit: smoke PASS, close/open survives redraw, phone width OK. Next: nothing in this lane. Waiting on Songg: nothing.
- v2026-12-10-DQ released: School checklist table = active targets only, mastered / on-hold as plain side-by-side lists (`_retHtml`); Monthly overview cards get a ring (`_ssRing`) and two-column rows (js/70). Kit: smoke PASS, edge cases (no active, no retired, no days), phone width OK. Next: nothing in this lane. Waiting on Songg: nothing.
- v2026-12-10-DR released: School Shadow tab reorganised in the 1:1 look (blue open/close bars `_ssSec`/`_ssGrp`, grey blank score boxes), one screen per role (therapist: supervisor notes read only, Today, notes by subject, Progress; supervisor: notes, setup, target notes, Daily log, notes by subject, Progress). Look and order only (js/70, css). Kit: smoke PASS, therapist taps + NET + note saved with sections closed, supervisor visit rec saved, draft reopens its section, past-day edit opens Daily log, print opens all, phone width OK.
- Next (School Shadow lane): after training, split js/70 (~860 lines) into smaller files as its own Data & Safety job; optional sticky Period column for the grid on phones. Test kit: practice School targets use status 'in_progress' (app writes 'active'), so the kit grid shows no active targets; fix in test-kit/kit/fake-seed.js.
- Waiting on Songg: watch the first real School Shadow day on a phone; say if any section should start open or closed differently.
- v2026-12-13-DS released: School Shadow two shifts on one day now combine box by box (`_ssMergeDay`, NET target by target), `txs` keeps every therapist ("Recorded by A & B"), device backup keeps only tapped boxes. 32 merge tests + kit replay (stale 2nd shift, reload after tap) PASS.
- Next: TRAINING 4 Jan must cover School Shadow 2 shifts: 2nd therapist presses Reload now before starting; for NET adds their trials onto the numbers already shown (one combined point per day). Later: per-shift NET storage only if wanted.
- Waiting on Songg: watch the first real 2-shift School day.
- v2026-12-13-DT built (NOT pushed yet): two archives. Client menu / Admin: Archive 1:1 data… (months) and Archive School Shadow… (term dates). `_arcCollect(cid,from,to,scope)` splits rows with `_arcIsSchool`; the 1:1 Remove only touches 1:1 rows; the School archive makes the file only (no Remove yet). Viewer: School tab first in the School file (term summary, per-target + NET graphs, both therapists, edited-by, rating labels); the 1:1 file has no School tab. Kit: smoke PASS, both scopes, failed read = no file, 1:1 Remove left every School row and day.
- Next (archive lane, Songg's design 13 Dec): Release 2 = Clean up for School + 1:1 keeping the last 5 days (check the longest 'N independent in a row' first), term record, 'continue same schedule / start a new academic year' (new year saves the old timetable on the kept days + copies it to a new timetable); Release 3 = load an archive back (replaces dead `restoreArchive`).
- Waiting on Songg: OK to commit + push DT; training manual needs one line each for the two archives.
- v2026-12-13-DU built (NOT pushed yet): Release 2 of the archive job. Clean up for 1:1 and School (`_arcPlan`/`_arcCleanAsk`/`_arcCleanRun`, js/15): removes only rows in the file, keeps the last K days (K=5 or the longest lesson 'N in a row'), typed REMOVE, School grid/NET days + term record in one merged save; 'same schedule' / 'new academic year' (old timetable saved in `ss.years[id].tt`, kept days marked `tt`, readers use `_ssTT`, yellow reminder until Timetable checked); Archived terms list on the School setup; warning for a School session inside an archived term; `years` merges entry by entry. Kit: smoke PASS, 1:1 + School + failed save + re-run + new year, 13 merge tests (.claude/ssmerge_test_dv.js).
- Next (archive lane): Release 3 = load an archive back (replaces dead `restoreArchive`), insert-only, refuses another client. Test on a copy of real timetable data before the first real term clean-up.
- Waiting on Songg: OK to commit + push DU. Training manual: Clean up, REMOVE word, same schedule vs new academic year, Timetable checked.
- v2026-12-13-DV built (NOT pushed yet): Release 3 = Load an archive back (`showLoadArchive`/`_arcLoadPlan`/`_arcLoadRun`, js/15; client menu + Admin). Add-only, insert-ignore-duplicates, School days only into empty dates, refuses another client / tampered file / failed read, shows a preview first; dead `restoreArchive` removed. Kit: round trip of a 1:1 and a School archive after Clean up gave back identical ids and days (kept days not duplicated), refusals, doctored file (`__proto__`), partial failure + retry, smoke PASS. Archive job (DT, DU, DV) is complete once pushed.
- Waiting on Songg: OK to commit + push DV. Training manual: Load an archive back (preview first, never overwrites).
- v2026-12-14-DW built (NOT pushed yet): redesign step B1 (look only). css/app.css palette = feel E, cream top bar, 44px taps and 15px phone text; setting colours (1:1 blue, School Shadow clay) with a band under the top bar and a tinted session strip (js/55 `renderClientView`); new js/97-icons.js (`ic()`, Tabler icons) replaces emoji in the top bar and strip. Nothing in js/10, 05, 82 touched. Kit smoke PASS; phone/tablet/PC checked for every role.
- Next: B2 = Behaviour + ABC (js/90, 92; one Count). Known: the Behaviour tab already scrolls sideways on a phone (BIP card header row, was so before B1); fix it in B2.
- Waiting on Songg: push rollback tag `pre-redesign-v2026-12-13-DV` first, then OK to commit + push DW.
- v2026-12-14-DX built (NOT pushed yet): Songg found the top bar too big; it is now 40px tall (42px on phones, small pills with a 44px-ish touch area via `.btn-nav:after`), logo 22px, slimmer setting band. Look only (css/app.css).
- Waiting on Songg: OK to commit + push DX. Maybe next: the session strip is also tall on a computer (idle supervisor strip about 160px) - ask if she wants it compacted too.
- v2026-12-14-DY built (NOT pushed yet): redesign step B2, Behaviour + ABC. Plan cards = Log | Plan | Graphs (js/90 `renderBehaviorTab`), ONE Count box (`bxcnt_`, `_bipStep`; `logBIP` stores the count whenever the plan has Frequency or Rate, rate = count / hours, raw count always stored), duration in minutes, setting-coloured Logging to line + Logged today, Plan = Overview / Prevention (Antecedent) / Teaching (Replacement) / Response (Consequence), Break + Change with the graphs; ABC = coloured A/B/C blocks, More fold, log as cards (js/92); emoji -> icons; Report lessons table scrolls inside its box (no sideways page scroll on a phone). Own kit preview `binder-kit-b2` port 8781: smoke PASS, 4 plan kinds logged (frequency / rate / frequency+duration / duration), hours change re-rates, failed send kept and re-sent, supervisor visit with Hours watched, therapist read-only plan, plan text edit saved, ABC add + edit, phone 390 no sideways scroll.
- Next: B3 = recording look + NR / prompt / last trial (js/80, 82, 20, 85, 40, 15; DATA, highest test load). Old Behaviour tab emoji left on purpose: the month filter "Graphs:" (js/55, client page = B4).
- Waiting on Songg: OK to commit + push DY (outside session hours). Training manual: one Count box (frequency; rate is worked out from the session hours), Log | Plan | Graphs.
- v2026-12-14-DZ built (NOT pushed yet): slimmer session strip, css/app.css `sb` block only (no markup, ids, functions or words changed). Strip height before -> after (kit, px). PC 1280: therapist not started 71 -> 45, therapist in progress 72 -> 46, supervisor not started 160 -> 63, supervisor visit in progress 72 -> 46. Tablet 768: 71 -> 49, 72 -> 50, 216 -> 123, 72 -> 50. Phone 390: 259 -> 138, 148 -> 87, 366 -> 198, 125 -> 87. No box under 36px (PC) / 44px (phone), no sideways scroll, kit smoke PASS. Floor: a 36px box plus border and padding cannot go below about 45px, so a therapist strip on a computer is 37% smaller, not 50%.
- Waiting on Songg: OK to commit + push DY and DZ (one commit each, or together).
- v2026-12-14-EA built (NOT pushed yet): School Shadow tab section bars (`.ss-sec` / `.ss-sh`), group labels (`.ss-grp`) and subject headers (`.ss-sdh`) use the School clay (css only). Small blue pills and notes written inline in js/70 are left as they were.
- v2026-12-14-EB built (NOT pushed yet): NET = one data point per School Shadow session (js/70 helpers `_ssNetPts` / `_ssNetPut` / `_ssMergeNetT`, js/82 reuses the session id as the sessions row id, js/40 Day report, js/15 archive viewer + load-back keep `pts`). Songg's rule 14 Dec: each Start -> End & Save = its own point (same therapist twice = two points); to change a point staff use Edit session / Edit a School day. Grid unchanged (v-DS box merge). 29 unit tests + kit replay (stale 2nd phone keeps both points and both therapists' boxes; supervisor edit / add / clear a point; Day report; archive viewer + load-back; smoke PASS).
- Waiting on Songg: OK to commit + push EB.
- v2026-12-14-EC built (NOT pushed yet): Songg's archive test follow-up. (1) Clean up is its own button, "Clean up from an archive file…" (client menu + Admin): choose the checked file, binder reads the client again and removes only rows / School days exactly as in the file, REMOVE typed; the box after an archive only says OK. (2) Every archive file has an All notes tab (all note lists, all dates, lesson / SD / target notes, all four School Shadow note lists). (3) After a clean-up the binder reads the database again and reports any record that is still there. Kit: all notes in both files, changed / newly added rows kept, a silent no-op delete caught, 1:1 + School flows, smoke PASS.
- Next (ED): Clean up also removes old notes but keeps the newest 2 in every notes list (1:1 and School Shadow), everything removed is in the file (Songg's rule 14 Dec). Needs the note save paths (client notes, lesson / SD notes, School notes) checked first.
- Waiting on Songg: what she still saw after the 1:1 clean-up said done (may now show as STILL in the database). OK to push EC.
- EC addendum (still NOT pushed): Clean up is TWO buttons (1:1 / School Shadow, each refuses the other kind of file). Found why Songg had to start supervision to type REMOVE: some tabs draw their own `#modal-area` inside the locked tab, so `.session-locked` greyed the box; css now exempts `#modal-area`. `flushSave` never re-sends sessions or behavior logs, so a stale copy is not the cause of records coming back. Kit: real typing + Remove with no visit started works, wrong-scope file refused, smoke PASS.
- v2026-12-14-ED built (NOT pushed yet): Clean up also removes OLD NOTES, keeping the newest 2 of every notes list (1:1: Sup / Team / Behavior notes, lesson + SD notes; School: School notes, recommendations, per subject, per school target). Only notes inside the archive dates, in the file and unchanged since. Removed through the existing safe paths (`_clientListEdit`, `_lessonNoteEdit`, the merged School save), re-read afterwards. Kit: every list keeps 2, edited / newer notes stay, id-less note, failed save (rolled back, re-run finishes the job), silent no-op delete reported, smoke PASS. Removed notes are only in the archive file (Load back does not restore notes).
- Waiting on Songg: OK to push ED. Training manual: Clean up from a file (1:1 and School separately), newest 2 notes stay, removed notes live in the archive file.
- v2026-12-14-EE built (NOT pushed yet): Songg's screenshot: after a 1:1 archive + clean-up the "Data recorded" first-trial strip on each target still showed every old result (it lives inside the lesson record, `firstTrialData`). Clean up now trims it too: per target, keep the days that stay + the newest K results (K >= longest mastery rule); older ones in the archive dates, in the file and unchanged go (`_arcFtPlan`, `_arcLessonEdit`). Kit: 34 -> 10 on the practice target, reconcile does not bring them back, failed save reported and re-run finishes, smoke PASS.
- Waiting on Songg: OK to push EE.
- v2026-12-14-EF built, LIVE since 14 Dec 20:09 (it went out inside the EG commit ab1484c; rollback tag `pre-redesign-v2026-12-14-EE` is pushed): redesign step B3, 1:1 recording screen in the new look + new saved values (DATA). New js/81-pick-sheet.js (the ONE pick sheet, pick pairs `_pkPair`, Mark every empty step, Same as first, cheat-sheet). NR is stored as I + a tag, a prompt as P + its short code, a Last trial per First-trial target is new data that never feeds mastery or percentages; task-analysis steps keep `+ / - / P` plus `nr` / `pc`. Closed lesson one-liners with "n of m recorded", - / + boxes, SD / R, target note, History folded; Edit 1:1 session, Day report, lesson target list, History strips and the archive viewer show the codes. Old data untouched (additive only). Kit: smoke PASS, save path, failNext (nothing saved, everything stays on screen, retry saves once), mastery rules (NR = I, prompt with / without code identical), draft round trip + older-button drafts, Edit session round trip (untouched = byte for byte), archive viewer + Load back identical; phone / tablet / PC screenshots for every role.
- Fixed on the way: Edit 1:1 session blanked a saved C / I first trial on Correct / Total targets when saved; a tap less than 1 s before End & Save could leave an old draft behind.
- Next: B4 client list + client top + tab groups, B5 School Shadow pick sheet + codes (DATA, js/70; School % rule check first). First-trial N/A button is gone on the 1:1 screen (blank = not run) following the mock-up: tell Songg, easy to put back as a chip.
- Waiting on Songg: nothing for EF (live, checked 14 Dec 22:40: BUILD EI shows js/81 and the new js/80 / 82). Training manual: two boxes per trial/step, NR, prompt codes, Last trial, Mark every empty step, cheat-sheet.
- v2026-12-14-EG built (NOT pushed; sits on top of the unpushed EF, so pushing EG pushes EF too): Clean up keeps the newest 5 days, or more only if a lesson still being taught needs more. Maintenance / hold / archived lessons no longer raise it (staff set 10 on maintenance lessons to keep them on the Maintenance list, which made every such child keep 10 days). The pop-up names the lesson that needs more than 5 days. Found 14 Dec when a colleague's clean-up left sessions behind and said "Nothing to clean up". Tests: scratchpad keeptest.js (11 PASS). Open: one lesson has "sessions in a row" = -17 (data typo); a proper "keep in Maintenance" setting could replace the high-number workaround (not built).
- v2026-12-14-EH built (NOT pushed): after EG a real case still said "Nothing to clean up" with 184 records "changed or added after the archive was made" (so almost every row failed the same-as-in-the-file check; K was 5 as intended). EH adds a Detail line to the pop-up (counts + field names only) to show WHICH part differs. Row readers (rowToSession / rowToBehavior / rowToABC) are unchanged since Sep, so cause still unknown. Tests: scratchpad chgtest.js (4 PASS). Next: read the Detail line from her screenshot, then fix the real cause.
- v2026-12-14-EI built (NOT pushed): found why a case's 1:1 archive said "0 1:1 sessions" while its Program Checklist showed sessions: the checklist shows every session except `shadow`, but the archive left out `shadow` AND `school` sessions. A SQL count showed 12 `school` sessions that hold lesson data (3 clients), 2 `school` sessions with none, 1 `shadow` with data. EI: `_arcSessIsSchool` (school + lesson data = 1:1); archive pop-up shows other-kind count and a warning when this client has sessions but none in the dates. Earlier today (EG/EH): kept days ignore maintenance/hold lessons; Detail line. The MAS "48 differ" case was our own Load back test (48 sessions re-created 20:17), not a bug. Tests: scratchpad splittest.js (13 PASS). Next: push on Songg's OK, then retry Clean up on the affected cases with a NEW archive.
- v2026-12-14-EJ built (NOT pushed yet): Songg's request: the pick sheet (js/81, css only) opens in the MIDDLE of the screen on tablets and computers (>=700px); on phones it stays at the bottom for thumb reach. Look only. Kit smoke PASS, PC / tablet / phone screenshots.
- Waiting on Songg: OK to push EJ.
- v2026-12-14-EK built (NOT pushed yet): Songg's screenshot: a First-trial target showed a Last trial block. Now the Last trial pair (and its "Last trial last session" note, "Same as first") shows only on % correct targets (js/80); a First-trial target has the first trial only; saving ignores a stray last trial on a First-trial target (js/82). Old saved last-trial values are untouched and still show in History / Day report / archive. Edit 1:1 session pop-up unchanged (it only ever showed last trial on % correct). Kit: smoke PASS, a First-trial target shows one pair, % correct keeps two, save stores ft only / ft + lt.
- Waiting on Songg: OK to push EK. B4 is mock-up / planning only, no push.
- v2026-12-14-EL built (NOT pushed; sits on top of the unpushed EK): Songg: the "Last trial last session" note is now short, "Last trial was C / I / NR / P / P (code)", no date or TX name (js/81 `_pkBuildLast` + `_pkLastNote`; "Last time" note on task-analysis steps unchanged). Kit: C, +, I, NR, P, P (FP) all show correctly.
- v2026-12-14-EM built (NOT pushed; on top of unpushed EK + EL): Songg: the task-analysis "Last time" note is short and per step, "Last time: step 2 FP · step 5 M" (a prompted step with no saved code shows P), no date / TX name (js/81 `_pkBuildLast` + `_pkLastNote`). The small per-step chips under each step already show the code when one was saved (older data without a code shows P). Kit: smoke PASS, note checked with and without codes.
- Waiting on Songg: OK to push EK + EL + EM.
- v2026-12-14-EN built (NOT pushed yet): redesign step B4, Clients list + client top (look only; js/55, 50 render tail, 60, 97, css/app.css). B4 client list + client top marker. List = one `.cl-item` row per child (initial badge, name, diagnosis, dot for the last session, In progress / flag chips, bigger tap rows, search icon), still grouped by supervisor for supervisor / director / admin. Client page shows the name ONCE (in the session strip; admin / view-only show it at the top; long names wrap, the diagnosis chip no longer pushes the name off), emoji in the header, alerts, month filter and tab row are Tabler icons, the open tab is scrolled into view. The 12 tabs keep ids, words and order: TAB GROUPS (Daily / Behaviour / Programs / Reports) ARE ON HOLD, Songg said 14 Dec she wants to organise inside the tabs instead. Kit: smoke PASS for all six roles, no sideways scroll at 390 / 768 / 1280, list + client top screenshots for every role.
- Next: B5 School Shadow pick sheet + codes (DATA, js/70; School % rule check first), then B6 Program Edit rows + Admin + School setup, B7 buffer. Left on purpose: emoji inside the tab pages (they follow with each tab's own step) and the tiny strip labels (B2b look).
- Waiting on Songg: OK to commit + push v2026-12-14-EN; whether tab groups come back later.
- v2026-12-15-EO built, LIVE 15 Dec 2026 ~19:55 (commit 85c7531, re-run publish 8d0157a, live files byte-identical; rollback tag pre-redesign-v2026-12-14-EN): redesign step B5, School Shadow pick sheet + codes (DATA; js/70, 15, 40 small, css). Boxes are chosen on the one pick sheet (C / I / NR / N/A + the 10 prompt codes, ratings = numbers / N/A, Clear, closeable cheat-sheet under the grid). Stored values unchanged (C P - / number); NR and prompt codes are an extra `log[date].codes` tag merged box by box. School % rule checked and kept (C / (C + prompted + I), blank and N/A skipped). New "Target by period" group above the grid (one closed card per active School target holding its notes; supervisors write, therapists read). Monthly overview is now "Overview" with From / To dates. Kit: smoke PASS, merge tests `.claude/ssmerge_test_eo.js` 19 / 19, failNext save test (nothing written, boxes + tags + draft kept, retry saves once), Edit a School day, archive viewer, Day report, 5 roles, phone + PC screenshots. Rollback tag `pre-redesign-v2026-12-14-EN` (local; push it before pushing EO).
- Next: B6 Program Edit rows + Admin + School setup, B7 buffer + role test. Emoji on the School Shadow tab (section titles, setup) are still emoji: they follow with B6 (School setup) unless Songg wants them swapped now.
- (EO is live: Full Export before that push was not confirmed.)
- v2026-12-15-EP built (NOT pushed yet): redesign step B6a, Program Edit rows (look only; js/85 + `_lcSheet`, js/86 titles, js/97, css). One status pill + Edit + "..." menu per lesson row, emoji on lesson / target cards and pop-up titles -> icons. Kit: smoke PASS, status change / back / Maintenance / Reintroduce / + SD / Delete (typed confirm kept) as supervisor, director sees the same, therapists have no Program Edit tab; phone 390 (44px taps, bottom sheet, no sideways scroll), PC 1280, locked state greyed as before.
- (EP is live as 26b2acb, 15 Dec ~20:35, publish green, live files byte-identical.)
- v2026-12-15-EQ built (NOT pushed yet): redesign step B6b, Admin pages (look only; js/95, js/52 buttons, js/97 icons, css `.as-*`). Staff rows with initial badge, tidy two-line layout, role box + Deactivate, cases as tags; tabs / buttons / pop-up titles use icons; Data & Storage grouped (Make an archive / Clean up / Load back); width capped 960px; phone controls 44px. Kit (admin + director): smoke PASS, role change and back, Edit cases (ticks, save), Deactivate then Reactivate, By case view, Add user / Change password pop-ups, cover add + remove, archive / load pop-ups open, no sideways scroll at 390 / 1280, supervisor still has no Admin button. js/15 pop-up titles still have emoji (HIGH file, left alone).
- (EQ is live as 3e343ca, 15 Dec ~20:40, publish green, live files byte-identical.)
- v2026-12-15-ER built (NOT pushed yet): redesign step B6c, School setup + School Shadow / School info emoji -> icons (look only; js/70, 72, 97, css `.su-*`). Targets and NET targets as rows with tags and icon buttons, same handlers; checklist / Overview / notes / pop-up titles with icons; I instead of the minus sign in the checklist hover + legend. Kit (supervisor, director, admin, senior, junior, qcd): smoke PASS, status changes (hold / mastered / back) on School + NET targets saved to the fake DB, edit pop-ups open, time row add / delete, timetable edit, year banner Timetable checked, target delete, Edit a School day mode, Delete School day pop-up (cancelled), School info med rows; no emoji left on either tab; phone 390 + PC 1280, no sideways scroll, no script errors.
- Next: Songg's supervisor-meeting feedback, then the training manual, then B7 (buffer, full role-by-role test, CHANGELOG, training notes). Note: the School archive file DOES draw per-target + NET graphs (js/15 `_arcViewer`, School tab, Graphs) but only for targets with data inside the dates and it has no Overview-style by-subject / time-of-day breakdown; Songg thinks it shows raw text and %; waiting for which file / term.
- Waiting on Songg: OK to commit + push v2026-12-15-ER (push outside session hours).
- (ER is live, 15 Dec ~20:55.) v2026-12-16-ES built: supervisor feedback 16 Dec, look batch (graphs newest 15 + scroll with fixed axis `_chWin` / `_svgChart` scroll / archive; printed graphs last 15; age `_ageTxt`; medicine suggestions; reinforcer scroll box; Communication board title; School Shadow session notes on the School Shadow tab `_ssSessNotesFeed`; ABC month cards; BIP hint / Overview stacked / plan boxes `_bipEdTog`; DTT / NET tag `_tsTag`; Day report: default = supervisor-changed lessons only `_drLessonUpd`, UPDATED / ALL ticks, School observation = School part only). Kit `binder-kit-es` port 8810, smoke PASS.
- Next (risk order): Case Info edits (diagnosis + DOB, medicine start date) + reinforcer edit; criteria banner + senior Meet criteria; text styling; then design round (Sup Notes by day, BIP one box per function, BIP baseline). Plan lives outside the repo.
- Waiting on Songg: OK to commit + push v2026-12-16-ES.
