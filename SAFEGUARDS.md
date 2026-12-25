# CARE Binder — SAFEGUARDS (please read before editing the binder)

Hi, and thank you for taking care with this. 💙 A quick note on *why* this file exists:

**This app holds real clinical records for children in ABA therapy.** Lost data isn't an inconvenience here — it can mean a therapist's whole day of observations, or a supervisor's setup, gone. We have been through that several times, and it was painful. So the single most important thing in this project is: **never lose or overwrite data.** Features can wait; data safety cannot. Everything below exists to protect the people whose information lives in this app. When in doubt, choose the safer option and ask.

**Current version:** `v2026-12-25-FQ`. Since v2026-12-07-DE the binder is **split into files**: `index.html` (page shell), `css/app.css` and `js/NN-name.js` — read `MODULES.md` first (which file owns what) and search `FUNCTIONS.md` to find a function. Always **build on top of the current files** — never paste an older full copy over them, or you'll silently drop the protections below. The last single-file version is the git tag `pre-split-v2026-12-07-DD`.

---

## Golden rules (in priority order)
1. **Protect the data first.** This is children's medical information. If a change touches saving, syncing, or any client record, treat it as high-risk: go slow, test it, and prefer "refuse and warn the user" over any chance of overwriting good data.
2. **Never fetch or query the Supabase client records directly** (children's PHI). If data needs checking or fixing, **write SQL for the user to run themselves** — never run it for them.
3. **Edit a copy, verify, then replace.** Write changes to a temp copy, syntax-check every changed `js/` file (`test-kit/release.py check` does all of them), confirm it passes, *then* copy it over the real file. Never write straight onto the only copy.
4. **Bump the version every release** (BUILD comment, `<title>`, `APP_VERSION`, new CHANGELOG entry) so devices can tell they're out of date.
5. **One editing chat/tool at a time.** Don't edit `index.html` while another chat or tool is editing it.
6. **The user commits `index.html` to GitHub** after any change they're happy with. GitHub is the backup and the recovery source — it has saved this project before.

---

## The data-safety architecture — do NOT break these (every one was a hard-won lesson)
All of a client's data — School Shadow setup AND records, school info, notes, comm notes — lives inside **one** client record. That makes concurrent edits dangerous, so every write must be careful.

- **Two, and only two, places may write a client record — and BOTH must go through the merge:**
  - **`sbSaveClient`** — re-reads the latest record, merges with `_mergeClientRow` (which uses `_mergeField` + `_ssIsEmptyish`, the *phantom-empty guard*), retries the read up to 3×, and **ABORTS with a "Save failed" message if it can't read** rather than risk an overwrite. Never revert it to a plain `sbUpsert('clients', clientToRow(c))`.
  - **`flushSave`** (the end-of-1:1-session background sync) — must route every changed client through `sbSaveClient`. It must **never** write a client with a bare `sbUpsert('clients', …)`. The one exception is `sbBlankClosedClient` (js/10, closing a case only): it re-reads the record and writes only if the case is marked erasing AND is exactly what the archive file holds. Never call it from anywhere else. *(This was URGENT #3: flushSave bypassing the merge wiped the whole School Shadow setup. Fixed in v-AH. Do not undo it.)*
- **School Shadow merges piece by piece (v-BL):** in `_mergeClientRow`, `sup_notif._schoolShadow` goes through `_mergeSS` — daily `log`/`netLog` per day, `targets`/`net`/observation `notes` per item id, per-target notes `tnotes` per note id, everything else per key (`_ssM3` 3-way). A completely empty shadow copy never removes anything. Never revert to merging School Shadow as one block (a therapist's log and a supervisor's edit would overwrite each other). Unit tests: `/Users/songg./Claude/.claude/ssmerge_test.js` (16 scenarios).
- **Save baselines (v-BO):** `sbSaveClient` / `sbSaveLesson` / `sbSaveBIP` / `sbSaveABC` take a JSON snapshot of exactly what is sent BEFORE the network wait, and set `_recBaseline` to that snapshot ONLY if the server confirms (`sbUpsert` not null). Never re-stringify live objects after `await`, and never set the baseline on a failed save — otherwise an edit made during a save, or a failed save, is silently treated as saved and never retried.
- **Lessons are saved on a fresh copy (js/10, not released yet):** `sbSaveLesson` (used by `flushSave`, `_saveEditedSession` and every lesson button) reads the lesson as it is saved now and puts only what THIS device changed since its baseline on it (`_mergeLessonRow`), so a therapist's End & Save never removes a supervisor's edit. Never send a lesson with a bare `sbUpsert('lessons', lessonToRow(l))`; `_lesPut` is only for a row just made from a fresh copy (`_arcLessonEdit`, `_lessonNoteEdit`). Rules: nobody else changed it = the same row as before is sent; no read = nothing is written and the change stays pending; an empty answer is a deleted lesson only when the client can be read (a lost login also reads as empty); deleted elsewhere (lesson, SD, target) stays deleted; Mastered / On hold wins over the automatic Ready to master; Ready to master counted before a new phase line, step move or criteria change is not saved (`_lmFlags`). One save at a time for each lesson (`_lesTurn`; never call `sbSaveLesson` inside it, use `_lesSaveNow`). Tests: `osascript -l JavaScript ~/Claude/.claude/lesson_merge_test.js <folder>`.
- **Phantom-empty guard:** an empty or auto-created section may never overwrite real data on the server. Genuine edits and deletes still work. Lives in `_ssIsEmptyish` + `_mergeField`.
- **Free-text note drafts (so typing is never lost):** `_fdSkip / _fdKey / _restoreFieldDrafts / _clearFieldDraft` + the `input` listener; keep `_restoreFieldDrafts()` at the end of `render()`; keep the exclusions (`tx-sess-notes`, `ss-sess-notes`, `parent-note-input`, `sdnadd_*`); keep the `_clearFieldDraft(...)` calls in the note-add handlers. Drafts are **local only** — they never write to the database.
- **Which boxes keep a typed-text copy (v-CW):** ONLY the ids in `_FD_INFO` (General note, Team note, Behavior note, School Shadow note/recommendation, ABC narrative, Case Info notes). Pop-up/edit boxes must NOT be added (they caused false "unsaved" warnings). Any new entry must also call `_clearFieldDraft(id)` when its note is saved, and gets a label + tab for the logout pop-up (`_logoutClick` lists every unsaved copy with a Go to this note button).
- **Note-draft clean-up (v-CL):** only free-text note drafts (`care_fd:*`) are cleared — after 3 days (`_fdSweep`, time stamps in `care_fd_ts`) and on a MANUAL logout (`_logoutClick` asks first; `doLogout(false)`). The automatic end-of-day sign-out calls `doLogout(true)` and must keep them. Session, BIP, School Shadow and stimuli drafts are unsaved data: never clear them automatically.
- **Admin staff changes (v-CP):** role, active and assigned cases are saved with PATCH of ONE column (`_asPatchUser`), the screen changes only after the database confirms, and case lists are merged with the latest server list first (`_acSave`) — never write a whole user row from a stale copy.
- **School Shadow in-progress drafts:** `_ssSaveShadowDraft / _ssRestoreShadowDraft / _ssApplyCellValue / _ssClearShadowDraft`; keep `_ssRestoreShadowDraft()` at the end of `render()`, `_ssSaveShadowDraft()` in `_ssPick` and the `.ssn-c/.ssn-t` input listener, and the clear on discard.
- **Updates are a button, never a silent reload:** `#btn-update` + `_updateNavBtn` + `checkForUpdate`. Do not reintroduce auto-reload. Keep the 5-minute check.
- **Daily sign-out (privacy for a shared clinic device):** `_stampLoginDay`, `_checkDailyLogout`, the resume day-gate in `tryResumeSession`. Must stay gated by `_isBusy()` so it never interrupts someone mid-recording or mid-typing.
- **Every database request carries the logged-in person's token (`_sbAuth`)** — `sbFetch`, `sbUpsert` and `sbDeleteUser` all use it. Never go back to `'Authorization':'Bearer '+SUPABASE_KEY` for client data: once the database is locked to active staff (Row Level Security), requests with only the public key see nothing. Any new request helper must use `await _sbAuth()`.
- **Creating a login for someone else uses `_signUpNoSwitch`**, never `_supa.auth.signUp`, so the admin's own session is not swapped to the new account.
- **The database is locked to active staff (since 10 Oct 2026).** Every table has one policy, `staff only` (ALL to `authenticated`, checked by the `public.is_active_staff()` function: logged-in user whose `users.auth_id` matches and `active` is not false). Never re-add `allow all ... to public` policies. Any NEW table must get the same `staff only` policy, or it is either open to the world or invisible to the app. Songg has the undo saved in Supabase as `(keep) UNDO – Step 3 lock`.
- **Every SQL given to Songg starts with a name line** — `-- (keep) Name` or `-- (test) Name` — so saved queries in the Supabase SQL Editor can be labelled and cleaned up safely.
- **`lessons.phase_log` column (added for v-AS).** `lessonToRow` only sends `phase_log` when a lesson has entries. The column must exist in Supabase BEFORE any version that writes it goes live, or lesson saves with phase changes fail.
- **Anything saved during a visit/session is dated with `_workDate()`** (the visit/session date for this client, else today) — notes, mastered/hold/step/phase stamps, target notes. Never stamp those with plain `_todayLocal()` (v-BH fix: a back-dated visit split its notes across two days).
- **Visit type labels (v-BI):** anything saved during a visit/session also gets `kind:_workKind()` (or `masteredKind`/`heldKind`/`resumedKind`/`noteKind`/`introducedKind`) = 'clinic' / 'overlap' / 'school' / 'session'. The Day report filters supervisor updates by type (`KO()`); unlabelled and 'session' items always show; session data and behavior are whole-day. New dated stamps must add the matching kind. New lessons/SDs/targets record `addedDate`+`addedKind` (v-BJ) — any new creation path must too.
- **Dates use Thailand (device-local) time: always `_todayLocal()`**, never `new Date().toISOString().slice(0,10)` (UTC — saves before 07:00 got yesterday's date; fixed in v-AX).
- **Per-client loading (v-BD).** Start-up loads only users/clients/lessons/BIPs (+ optional `client_session_summary` view). Sessions/behaviors/ABC load per client in `_ensureClientLoaded` (paged with `_sbFetchAll`, no row cap). The client screen must stay on the Loading/Retry screen until `_clientLoaded[cid]` is true; `saveSessionDraft` must not run before that; a failed page means NOT loaded (never use half-loaded data). Never re-add global `limit=` loads. Full Export must fetch everything (refuses partial).
- **The GitHub project is public.** Never commit client data, SQL with client details, or secret keys. Only the public `anon` key belongs in the code.
- **`_isBusy()`** is typing-aware (focused field, or typed in the last 90s, or an active session). Both auto-update and daily-logout rely on it. Keep it that way.

### Feature rules — full text in `SAFEGUARDS-FEATURES.md`
Each feature below has its own must-keep rules. **Before you change a feature or one of the files named, open `SAFEGUARDS-FEATURES.md` and read that feature's rule in full** (search its title or v-code). They are moved there word for word, to keep this file short; they are just as binding.

- Logo (v-CQ)
- Supervisor runs School Shadow as therapist (v-CR)
- Session banner (v-CS)
- Redesign foundation (v-DW, step B1) — js/97
- Behaviour + ABC redesign, ONE count (v-DY, step B2) — js/90
- Slimmer session strip (v-DZ)
- Client list + client top (v-EN, step B4) — js/50, js/55, js/60, js/97
- Recording values: NR, prompt code, last trial, ONE pick sheet (v-EF, step B3) — js/81
- Clean up is its own button, from an archive file (v-EC) — js/10, js/15
- Clean up keeps the newest 2 notes of every list (v-ED) — js/15
- Clean up also trims first-trial results (v-EE) — js/10
- Which lessons set the days Clean up keeps (v-EG) — js/15
- Clean up shows why rows "changed since the archive" (v-EH) — js/15
- 1:1 vs School split for SESSIONS (v-EI) — js/15, js/87
- Notes edit/delete (v-CV)
- One notes look (v-DG) — js/85
- Note saved message + look fixes (v-DH)
- School Shadow rating targets (v-CX)
- Fonts (v-CY)
- Breaks (v-CZ)
- Phase lines on lessons, one Edit + tick box (v-FQ) — js/80, js/82, js/85, js/86, js/88
- Phase lines on behaviour plans, same Edit + tick box (v-FQ) — js/10, js/15, js/40, js/88, js/90, js/93
- Cover days (v-CN)
- Stimuli Checklist (v-AY): therapists never write the lesson.
- BIP tab follows the session's setting (v-BR).
- BIP rate needs real hours (v-BS).
- Session hours are never guessed (v-DI) — js/20, js/90
- One session coverage count (v-DJ) — js/80
- Unsent BIP logs are dropped one by one (v-DK)
- Editing a past School day (v-DL)
- BIP / ABC setting, School day delete, ABC edit (v-DM)
- BIP plan ticks warning + Start labels (v-DN)
- School checklist (v-DO, v-DQ) — js/70
- School Shadow two shifts (v-DS) — js/70
- NET = one data point per session (v-EB) — js/10, js/70
- School Shadow sections (v-DR) — js/70
- School Shadow pick sheet + box tags (v-EO, step B5) — js/81
- Program Edit lesson row: status pill + Edit + "..." menu (v-EP, step B6a) — js/85, js/86, js/97
- Admin pages look (v-EQ, step B6b) — js/15, js/52, js/95, js/97
- School setup + School Shadow tab icons (v-ER, step B6c) — js/70, js/72, js/97
- Monthly overview cards (v-DP) — js/70
- Case Info DOB / diagnosis, medicine start date, reinforcer edit (v-ET) — js/85, js/92
- Criteria banner + Meet criteria (v-EU) — js/15, js/80, js/82, js/85
- Text styling in Sup Notes and BIP (v-EV) — js/85
- BIP log, one row per function (v-EW)
- BIP baseline -> Implement (v-EX) — js/10
- BIP goal value + deadline saved (v-FB) — js/10
- Session draft writes (v-FC) — js/50, js/55, js/80, js/82
- One running session, no other child (v-FD) — js/05, js/50, js/55
- Toilet tab data (v-FE) — js/10, js/15, js/94
- Toilet success graph + phase lines (v-FM) — js/15, js/32, js/40, js/94
- B7 fixes: toilet day memory, tally goal edit, QCD team notes, strip marks (v-FN) — js/80, js/86, js/92, js/94
- Load back puts back first-trial results; School file notes (v-FO) — js/15
- Add BIP start choice (v-FA) — js/90
- Sup Notes by day, General / Parent (v-EZ) — js/85, js/92
- Full archive (v-DC)
- Two archives (v-DT)
- Clean up after an archive (v-DU)
- Archived terms and new academic year (v-DU) — js/40
- Load an archive back (v-DV)
- One archive system, Close / Reopen / Delete a case (v-FP) — js/10, js/15, js/16, js/55
- Progress Report, read-only, plain words (v-FQ) — js/40, js/55, js/93
- Tally goal line per hour (v-FQ) — js/80, js/85, js/93
- File split (v-DE)


---

## Before deploying ANY change, sanity-check
- Every `js/` file passes the syntax check (`test-kit/release.py check`: also confirms all version mentions and file links match).
- These still exist in the files: `_mergeClientRow`, `_ssIsEmptyish`, `sbSaveClient`, the merge-routed `flushSave` (no bare `sbUpsert('clients'` outside `sbSaveClient`), `_restoreFieldDrafts`, `_ssRestoreShadowDraft`, `_updateNavBtn`, `_checkDailyLogout`.
- If you touched saving, syncing, drafts, update, or logout: **re-run the relevant logic test before shipping.**

## After a data-loss fix, remember the rollout
A code fix only protects a device **once that device is running the new version.** A device left open on an old cached version still runs the old, unsafe code. So after any save/sync fix: deploy to GitHub, then have **every** device fully close and reopen (not just refresh) and confirm the new version number, *before* re-entering any data.

---

_Be kind to Songg in how you explain things — plain language, reassurance, and always "your data is safe" first. Keep this file current: update the version line and add any new safeguard you introduce._
