# MODULES - map of the binder files

The binder was split into these files on 7 Dec 2026 (v2026-12-07-DE). The code was cut in its original order and
not rewritten: gluing the files back together gives exactly the old single file. Rollback point: git tag
`pre-split-v2026-12-07-DD` (the last single-file version). No client or staff information in this file (the repo is public).

**Every chat reads this first, then `SAFEGUARDS.md`, then only the files for its lane.**
To find a function: search `FUNCTIONS.md` (function -> file, in the repo), then read about 40 lines around it. Never read a whole file.

## How the files fit together

- `index.html` is only the page shell, the stylesheet link and the list of script files.
- The script files load **in number order** as plain scripts (no modules). They all share one global space, so a
  function in any file can be called from any other file and from buttons (`onclick="..."`).
- **Load order rule:** code that runs immediately when a file loads may only use things from the same or an EARLIER
  file. Functions called later (after a click, after the page has loaded) can live in any file.
  Checked 27 Nov 2026 and again on split day (7 Dec 2026): all start-up code is safe (it waits for the page to load or is wrapped in try/catch).
- Every file link carries the version (`js/10-data-layer.js?v=v2026-...`) so a phone never mixes old and new pieces.
- After the last file, a small check in `index.html` confirms every piece loaded (one name per file); if not, staff see
  "Please refresh", the app's start-up is stopped (nothing loads or saves behind the message) and the console lists the missing names.
  If you add a new file, add it to the script list AND to this check (the split tool `test-kit/split.py` shows how).
- A section's header comment opens its own file. Two old headers stayed where they were: "Report builder" (with `_mmmD`)
  at the end of 30, and an out-of-date "SESSION ENTRY" banner at the end of 60 (School Shadow starts right after it).
- Never rename or move a function to another file as part of a feature job. Moving code is its own job.

## The files

| File | Holds | Lane | Care |
|---|---|---|---|
| `css/app.css` | All colours (`:root` palette = redesign "feel E", plus one colour per setting: `--c11` blue = 1:1, `--csc` clay = School Shadow), fonts, corners, phone layout, session banner (`sb` block), setting band (`.mode-band`) | Look & Feel | |
| `js/00-version-changelog.js` | `STORE_KEY`, `APP_VERSION`, CHANGELOG list (only data, no functions) | every release | |
| `js/05-housekeeping.js` | Update button + 5-min check, daily sign-out, `_isBusy`, typed-note drafts (`_FD_INFO`, `_restoreFieldDrafts`, `_fdSweep`), logout warning, `_todayLocal` | Data & Safety | HIGH |
| `js/10-data-layer.js` | Database address, `_sbAuth`, `sbFetch`/`sbUpsert`/`_sbDel`, row converters, **`sbSaveClient`, `_mergeClientRow`, `_mergeField`, `_ssIsEmptyish`, `flushSave`**, the safe lesson save (`_mergeLessonRow`, `_lesSaveNow`, `_lesTurn`), save baselines, per-client loading, start-up load | Data & Safety | HIGHEST |
| `js/15-archive-export.js` | Two archives (1:1 by month, School Shadow by term dates; `showArchiveModal('oneone'|'school')`, `_arcIsSchool`), Clean up (`_arcPlan`, `_arcCleanRun`) and the full archive: `runArchive`, `_arcCollect` (fresh reads, no file if any read fails), `buildOfflineArchiveHTML`, the self-contained viewer `_arcViewer`, Clean up from an archive file (`showCleanUpFile`, `_arcCleanPlanFile`, `_arcCleanAsk`, `_arcCleanRun`), Load an archive back (`showLoadArchive`, `_arcLoadPlan`, `_arcLoadRun`; v-FO also first-trial results: `_arcFtWant`, `_arcFtMissing`, `_arcFtApply`), **Full Export** (`exportDB`); toilet trips + toilet Program notes in all of them (v-FH: `_ARC_TL_KEEP`, `D.toilet`, viewer Toilet tab); `_arcChartJs` (v-FM) copies the binder's graph code into the viewer page | Data & Safety | HIGH |
| `js/16-case-file.js` | Everything archive (`_cfCollect`), Load back for all files (`_arcLoadPlan`, `_arcLoadRun`), Clean up from an Everything file, Close / Reopen a case, Closed cases list, Delete a mistake case | Data & Safety | HIGHEST |
| `js/20-state-sessions.js` | `DB` object, session start / end / edit / delete, `_workDate`, `_workKind`, session drafts | Sessions & Lessons | HIGH |
| `js/30-supervision.js` | Supervision visits, supervisor "as therapist" start; ends with the small date helper `_mmmD` used by reports | Reports & Supervision | |
| `js/32-breaks.js` | Sick / absent / holiday line (`_brkList`, `_brkAdd`, `_brkDel`, 7-day prompt) | Behaviour & Breaks | |
| `js/40-reports-print.js` | Day report, Finish & Preview, printing, `_svgChart` (all printed graphs; v-FM opt-in extras: second line `color2`, `maxPts`, `phFit`, `readable`) | Reports & Supervision | |
| `js/50-login-shell.js` | Login, resume, `enterApp`, `render` (its last lines also put the open client tab back in view, v-EN), `selectClient`, `doLogout`, top bar | People & Access | HIGH |
| `js/52-cover-days.js` | Cover days (`_coverMode`, `_cvCanManage`, cover calendar, admin Cover tab helpers) | People & Access | |
| `js/55-client-list-view.js` | Client list (`.cl-item` rows, `_clDot`), client page header (name shown once, the 12 tabs with icons), `isViewOnly`, `requireActiveSession` | People & Access | |
| `js/60-stimuli-router.js` | Stimuli checklist (local drafts), tab switching | Sessions & Lessons | |
| `js/70-school-shadow.js` | School Shadow: setup (target rows `.su-row`, icon buttons `.su-ib`, v-ER), grid + its pick sheet (`_ssPick`, `_ssSheetPick`, box tags `_ssCodeOk` / `_ssGridCollect`, v-EO), ratings, NET, Target by period cards (`_ssSchoolNotesCard`), Overview dates (`_ssOvFrom` / `_ssOvTo`), notes, **`_mergeSS` / `_ssMergeMap`** (used by the data layer), `_ssCanRecord` | School Shadow | HIGH |
| `js/72-school-info.js` | School info tab | School Shadow | |
| `js/80-session-entry.js` | Session entry screens per target type | Sessions & Lessons | |
| `js/81-pick-sheet.js` | The ONE pick sheet and the recording values: codes list `_PK_PROMPTS`, `_pkParse` / `_pkVal` (pick value <-> stored C / I / NR / P + code), `_pkPair` boxes, `_pkGet` / `_pkSet`, Mark every empty step, Same as first, draft helpers, "last trial" notes, cheat-sheet. Screen state only, never saves | Sessions & Lessons | HIGH |
| `js/82-save-mastery.js` | `saveSession`, mastery / criteria rules | Sessions & Lessons | HIGH |
| `js/83-ta-steps.js` | Task Analysis steps, one logic for all chaining labels: focus step, step counts, met / may be lost, Ready to master (`_taState`, `_taFocus`, `_taAfterSave`, `_taKeep`), the banners (`_taBanner`) and the Focus step box (`showFocusStep`) | Sessions & Lessons | HIGH |
| `js/85-lessons-view.js` | Lessons list and cards (Program Edit lesson row = status pill + Edit + "..." menu, `_lcSheet`, v-EP), graphs on screen, **notes edit/delete (`_noteApply`, `_clientListEdit`, `_lessonNoteEdit`)** | Sessions & Lessons | HIGH |
| `js/86-lesson-actions.js` | Add / edit / delete lessons, SDs, targets | Sessions & Lessons | |
| `js/87-maint-checklist.js` | Maintenance and program checklist | Sessions & Lessons | |
| `js/88-phase-lines.js` | One Edit, one Save, phase line tick box for lessons / SDs / targets: `_plBox` / `_plOpen` / `_plSave` (the box in every edit form), `_plChart` + `_makePhaseLines` (one line plugin for the Program Edit and Session graphs: changes, step moves, breaks), `_plReset` (criteria start again after a line), `showChanges` (Changes list, supervisors / directors). The same for behaviour plans at the end of the file: `_bipSave`, `showBipChanges`, `_bipLines`, `_bipSplit`, `_bipCol` | Sessions & Lessons | HIGH |
| `js/90-behavior.js` | Behaviour plans (BIP): `renderBehaviorTab` (Log | Plan | Graphs cards, v-DY), `logBIP` (one row per function since v-EW, each filled row = one normal log; ONE count per row, rate = count / hours), `_bipStep` (the - / + count box, also used by ABC), baseline -> Implement (`showBIPImplement`, `applyBIPImplement`, saved on a fresh copy by `_bipFreshEdit`, graph line `_makePhasePlugin`, v-EX), charts, add / edit / delete BIP (`editBIP`, `editBIPText`: save through `_bipSave`, js/88) | Behaviour & Breaks | |
| `js/92-abc-notes-report.js` | ABC (coloured A / B / C blocks, log as cards, v-DY), Sup Notes tab by day (General / Parent day cards `_snFeedHtml`, folded Reinforcer list, v-EZ) | Behaviour & Breaks | |
| `js/93-progress-report.js` | Progress Report (Report tab, v-FQ): `renderReport`, `_prBody` (one builder for screen and paper), period + Include boxes (`_PR`, screen state only), as-of-date statuses `_prStat` / `_prSsStat`, `_prPrint`. READ-ONLY, plain words for parents / insurance / school / doctors | Reports & Supervision | |
| `js/94-toilet.js` | Toilet tab. Screen (v-FF): `renderToiletTab`, gates `_tlTabOn` / `_tlCanRecord` / `_tlCanEdit`, Program Edit button + row (`_tlPeBtn`, `_tlPeRow`), schedule + status (`_tlSchedOpen`, `_tlSchedPut`, `_tlStatusSet`), day card + trip cards (`_tlDayCard`, `_tlCardHtml`, `_tlSave`), after-session panel (`_tlAfterOpen`, `_tlAFSave`), device drafts (`_tlDraftSave`). Data (v-FE): `toilet_trips` rows (`toiletToRow` / `rowToToilet`, `sbSaveTrip`, `_tlDelete`, optional per-child load `_tlLoad` / `_tlLoadDay` / `_tlAdopt`, trips kept in `_tlRows`, not in `DB`), schedule history helpers (`_tlSchedList`, `_tlSchedOn`, `_tlStatus`, `_tlSchedNew`), day logic (`_tlNext`, `_tlSum`, `_tlDup`, `_tlDateOk`). Summary + log (v-FG, read-only): `_tlWeekCard`, `_tlLogCard`, `_tlWeekData`, `_tlLogRows`, `_tlReloadAll`. Day card memory (v-FN): `_tlDayKey`, `_tlDayGet`, `_tlDaySet` (per person and live state, screen only). Success graph + phase lines (v-FM, read-only): `_tlGraphCard`, `_tlGraphHtml`, `_tlGraphCols`, `_tlPhaseMarks`, `_tlGraphLab`, `_tlReportGraph`, `_tlEnsure` | Data & Safety | HIGH |
| `js/95-admin.js` | Admin page (`.as-*` look, v-EQ), Staff & Access (`_asPatchUser`, `_acSave`), storage bar | People & Access | HIGH |
| `js/97-icons.js` | The Portal's Tabler outline icons as inline SVG: `ic(name,size)` (no emoji any more on redesigned screens), `_icSetting(isShadow,size)`, `_icInit` (fills `data-ic="name"` elements such as the top bar buttons). New icon = one line in `_IC`. Look only, no data | Look & Feel | |
| `js/99-helpers.js` | Small shared helpers: `esc`, `uid`, `modal`, `toast` ... (used by almost every file) | any (ask first) | |

HIGH / HIGHEST = touches saving, merging, drafts, login or access. Follow SAFEGUARDS.md, test the save path in the
test kit, and never change these as a side effect of another job.

## Things that live in a surprising place

- School Shadow merging (`_mergeSS`, `_ssMergeMap`) is in **70-school-shadow** but is called by the data layer's
  `_mergeClientRow`. Changing it is a Data & Safety job too. Breaks also merge through `_ssMergeMap`.
- The School Shadow pick sheet reuses the panel, chips, `_pkCodes` / `_pkCls` and the cheat-sheet (`_pkCheatHtml`) of **81-pick-sheet** but its handlers (`_ssPick`, `_ssSheetPick`) live in **70-school-shadow**; the NR / prompt tag of a School box is saved in `log[date].codes` (not in `cells`) and merged in `_ssMergeDay` (v-EO).
- Notes edit/delete for ALL note types lives in **85-lessons-view**.
- The ONE notes look for every notes list and add-note box (`_noteFeed`, `_noteAddBox`, `_nfBtns`, v-DG) also lives in **85-lessons-view**; its CSS is the `.nf-*` block in css/app.css. Every notes list calls it (js/70, 80, 85, 92). New notes lists must use it too.
- The ONE "Note saved ✓" message for a new note (`_noteSaved`, `_noteSavedLesson`, v-DH) also lives in **85-lessons-view**; new add-note handlers must use it.
- Text styling for Sup Notes and BIP (v-EV: `_rtFmt`, `_rtNote`, `_rtInl`, style buttons `_rtBar` / `_rtWrap`, preview `_rtPrev`) lives in **85-lessons-view** next to the shared notes look; js/40 (`_bipBlock`, `_drParas(txt,1)`), js/90 (BIP boxes) and js/92 (Sup Notes, Report tab) call it, and the archive viewer in **15** has its own copy (`RTF`).
- The criteria banner (`_critBanner`) and who may press Meet criteria (`_mcCan`, `_mcStepReady`) live in **82-save-mastery** (v-EU), but the Meet criteria pop-up and save (`showMeetCriteria`, `applyMeetCriteria`) are in **86-lesson-actions** and save through `_arcLessonEdit` from **15-archive-export** (fresh copy of the lesson).
- The Toilet tab Reinforcer list is NOT its own code: it is the Sup Notes Reinforcer card `_rfCardHtml(c,isSup,key)` in **92-abc-notes-report** with key `toiletReinforcers` (v-FF). The Toilet tab Program notes are note kind `tln` in **85-lessons-view**; the Toilet training button and row in Program Edit are drawn by js/94 (`_tlPeBtn`, `_tlPeRow`) from `renderLessonsView` (js/85). The `.tl-free` CSS rule (css/app.css, Toilet block) is the one place where inputs stay usable on a session-locked tab.
- Toilet trips are NOT in `DB` and NOT in `_ensureClientLoaded`: they load per child, optionally, in **94-toilet** (`_tlLoad`), so a missing `toilet_trips` table never blocks a client. The toilet schedule history / Program notes / toilet Reinforcer list live in the client record (`sup_notif._toiletSched`, `_toiletNotes`, `_toiletReinforcers`; mapped in **10** `rowToClient` / `clientToRow`, schedule merged by `_ssMergeMap`).
- `_todayLocal` (Thailand date) is in **05-housekeeping**; `_workDate` / `_workKind` are in **20-state-sessions**.
- `render()` (redraws the screen) is in **50-login-shell**. Since v-FC it first calls `_sessDraftFlush()` and marks the session draft restore as pending; the draft helpers (`_sessFormOnScreen`, `_sessDraftFlush`, `_sessDraftDropIfStale`) live in **82-save-mastery**, the form marker `#sess-form-mark` in **80-session-entry**.
- The child's name on a client page is drawn ONCE (v-EN): in the session strip when there is one, else at the top of the page header (`renderClientView`, js/55). Do not add it a second time. The client list rows are `.cl-item` (the older `.cl-row` is the small check line inside lessons).
- The setting band ("1:1 THERAPY" / "SCHOOL SHADOW") and the tint of the session strip (`sb-m1` / `sb-ms` classes) are drawn by `renderClientView` in **55-client-list-view** (look only, read from the state the strip already shows); the colours and the band CSS are in css/app.css. Icons come from **97-icons**.
- The offline archive page and print pages are built from text inside **15** and **40**; the `<style>` and
  `<script>` you see there belong to those generated pages, not to the binder.

## What to test, by file

| If you changed | Test in the test kit (`await KIT.smoke()` first, then) |
|---|---|
| 10 (lesson save: `sbSaveLesson`, `_mergeLessonRow`, `_lesTurn`) | `osascript -l JavaScript ~/Claude/.claude/lesson_merge_test.js <folder>`; in the kit (helpers: `~/Claude/.claude/lesson_merge_kit.js`): change a lesson row behind the page's back, then End & Save / Edit session / Meet criteria / a status button: both changes stay; `KIT.failNext('lessons',3)` = nothing written, pending, next save sends it; Load back |
| 05, 10, 15 | Save a note, a session and a BIP; simulate a failure (`KIT.failNext('clients',5)`) and check nothing is written; logout warning; Full Export |
| 15 (Load back first-trial, v-FO) | `osascript -l JavaScript ~/Claude/.claude/archive_test_fo.js <folder>`; in the kit: 1:1 archive -> Clean up -> Load back: strips byte-identical, second load adds 0, `KIT.failNext('lessons',1)` = nothing loaded; School file All notes has no 1:1 notes |
| 15 (toilet part) | `osascript -l JavaScript ~/Claude/.claude/toilet_test_fh.js <folder>`; in the kit: archive file Toilet tab, Clean up (`KIT.failNext('toilet_trips',2)` = partly done, same file finishes), Load back adds then 0, `KIT.missing('toilet_trips',true)` |
| 94 | `osascript -l JavaScript ~/Claude/.claude/toilet_test_fe.js <folder>`, `toilet_test_ff.js <folder>` and `toilet_test_fi.js <folder>` (v-FI: optional first-trip time, therapist fills an empty planned time), `toilet_test_fk.js <folder>` (v-FK: toilet section on the Day report), `toilet_test_fm.js <folder>` (v-FM: success graph, phase lines, 7-day marks, Day report + viewer copy, `_svgChart` unchanged for old graphs) (screen gates, drafts, schedule plan); in the kit: switch on in Program Edit, live trip + Wet at check-in, Add after session (and 3 days back refused for a therapist), failed save keeps a not-saved card + device copy, in the kit: save / failed save (`KIT.failNext('toilet_trips',1)`) / delete a trip, day refresh keeps an unsaved change, `KIT.missing('toilet_trips',true)` = the child still opens, Full Export has `toiletTrips`; graph: Toilet tab card + 7-day marks on phone / tablet / desktop, Day report toilet section, archive file Toilet tab |
| 20, 80, 81, 82 | Start, record, End & Save a 1:1 session; edit last session; mastery after 3 sessions; NR / prompt code / last trial saved and shown in History, Day report and the archive file; failed save (`KIT.failNext('sessions',8)`) keeps everything on screen |
| 30, 40 | Supervision visit; Day report and Finish & Preview print preview |
| 93 | Report tab as supervisor and director, with and without a visit, own case and view-only case; 4 weeks / 3 / 6 months / own dates; every Include box; print; `osascript -l JavaScript ~/Claude/.claude/progress_test_fq.js <old js/40> <new js/40>` (`_svgChart` unchanged for the other graphs) |
| 32, 90, 92 | Add/delete a break and see it on graphs; log BIP (therapist and visit with hours) |
| 50, 52, 55, 95 | Log in as each role (`director@kit.test`, `supervisor@kit.test`, `senior@kit.test`, `junior@kit.test`, `qcd@kit.test`, `admin@kit.test`); view-only rules; cover day |
| 60, 85, 86, 87 | Stimuli taps then End & Save; add/edit/delete lesson and target; notes edit/delete |
| 70, 72 | School Shadow grid incl. rating targets; supervisor + therapist editing the same case (merge) |
| css, 97 | Phone (390), tablet (768) and desktop (1280) screenshots of client list, client page, session banner (1:1 and Shadow, idle and in progress), as junior, supervisor, director, admin; no sideways scroll on any tab |

## Release checklist (every chat)

1. `test-kit/build.sh` then `await KIT.smoke()` in the test copy: must say `PASS: true`.
2. `python3 -I test-kit/release.py bump <letters>` (private kit next to the repo) bumps the version everywhere (BUILD comment,
   title, `APP_VERSION` in 00, every file link, SAFEGUARDS) and checks they match and every file parses.
3. Add the CHANGELOG entry (plain words, no real case details).
4. Commit and push (outside session hours for risky changes); check the live site shows the new BUILD, the js files load,
   and the publish run passed (if deploy-pages fails, wait a few minutes and push an empty "Re-run publish" commit).
   Re-generate `FUNCTIONS.md` if functions were added, renamed or moved.
5. Three lines in PROJECT_LOG: what changed, what is next, anything waiting on Songg.
