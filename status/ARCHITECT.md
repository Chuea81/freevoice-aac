# FreeVoice 1–10 scorecard

## I-005 and I-006 · Tile editing, startup and device voices

| Module and reviewed revision | Design | Ease | Look | Feel | Requirements | Lowest | Mean |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Tile editor](../docs/aac-review/1-10_editor-startup.md) · `4c03010` | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |
| [Delayed settings and failed setup](../docs/aac-review/1-10_editor-startup.md) · `4c03010` | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |
| [Device voice selection and preview](../docs/aac-review/1-10_device-voice-list-recheck.md) · `aee027b` | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |

The editor opened with the selected name, spoken phrase and picture across 70 emulated openings. Delayed settings used a neutral loading message before the saved appearance. A failed setup write left Help usable. The [initial device voice review](../docs/aac-review/1-10_device-voice-list.md) found that a failed preview could leave Retry several screens away. [DV1](../AAC_SPRINT_PLAN.md#i-005-and-i-006--opening-tiles-and-choosing-a-device-voice) keeps feedback and keyboard focus beside the sample.

Feel remains provisional. Device voice copy awaits Mike’s approval. Verify actual voice identity on Galaxy Chrome and Samsung Internet, iPad playback, offline speech, VoiceOver, TalkBack, fluent Spanish and participant feedback. The single-threaded AI voice experiment stayed out of the app.

## I-004 · Ocean default, website voices and board images

| Module and reviewed revision | Design | Ease | Look | Feel | Requirements | Lowest | Mean |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Ocean on first use and upgrade](../docs/aac-review/1-10_ocean-default-recheck.md) · `1e4ee4a` | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |
| [Website voice explanation](../docs/aac-review/1-10_website-voices-images.md) · `9395bb5` | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |
| [Homepage board and social preview](../docs/aac-review/1-10_website-voices-images.md) · `9395bb5` | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |

Mike chose Ocean for new and existing profiles with no saved appearance. A saved choice wins, including Classic. The one-time notice tells returning users how to switch back. The picture trial, alternate Health pictures and fixed words stay off by default. The [initial review](../docs/aac-review/1-10_ocean-default.md) scored Requirements 8 when another tab delayed a dismissal. [OD1](../AAC_SPRINT_PLAN.md#i-003-and-i-004--ocean-on-first-use-and-website-speech) now saves before hiding the notice.

The website explains device voices in English and Spanish. A simulated previously installed AI voice still required **Use device voice**. The guide needs separate approval. Feel is provisional. Physical iPad, Galaxy, VoiceOver, TalkBack, audible speech, fluent Spanish and participant review remain open for this revision.

## I-002 · Voice language matching and dependency follow-up

| Module and reviewed revision | Design | Ease | Look | Feel | Requirements | Lowest | Mean |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Device voices in English and Spanish](../docs/aac-review/1-10_android-voice.md) · `0e71d39` | 9 | 9 | 9 | 9p | 9 | 9.0 |

All 20 emulated language and viewport combinations passed in sequence. Feel remains provisional. The high and critical production audit now passes. Three moderate findings remain. [Next checks](../AAC_SPRINT_PLAN.md#i-002--dependency-and-android-voice-follow-up) include audible Galaxy testing, the GitHub dry run and Capacitor sync with tar 8 before the next Android build. No deployment has been approved.

## I-001 · Release review and Sprint 14

**Release hold.** Individual software modules cleared the 9-per-area gate. The dependency findings that blocked this checkpoint are addressed in I-002. Physical devices, audible speech, VoiceOver, TalkBack, fluent Spanish and participant observations remain open. No public release is approved. Feel scores are provisional.

| Module and reviewed revision | Design | Ease | Look | Feel | Requirements | Lowest | Mean |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Device fallback and replacement](../docs/aac-review/1-10_release-voice-recheck.md) · `1439922` | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |
| [Message bar and Stop](../docs/aac-review/1-10_release-voice-recheck.md) · `1439922` | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |
| [PIN sessions and retry](../docs/aac-review/1-10_release-dialogs-recheck.md) · `c8454ab` | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |
| [Replace all](../docs/aac-review/1-10_release-dialogs-recheck.md) · `c8454ab` | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |
| [Shared board privacy and focus](../docs/aac-review/1-10_release-dialogs.md) · `b920e76` | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |
| [P14.1 · Food and drinks](../docs/aac-review/1-10_food-choices-recheck.md) · `b920e76` | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |
| [P14.2 · Family guide](../docs/aac-review/1-10_food-guide.md) · `c8454ab` | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |

[Follow-up work](../AAC_SPRINT_PLAN.md#i-001--local-release-review) · [Sprint 14](../AAC_SPRINT_PLAN.md#sprint-14--food-and-drinks) · [Private guide](../README.md#compare-food-and-drinks)

The upgrade and rollback exercise used synthetic data and local builds of production `f0d65bb` and `1439922`. All 67 boards, 1,224 symbols and the override survived each direction. The candidate added one catalog revision setting. The earlier picture-count test treated local paths as embedded photos. Its corrected assertion now distinguishes those forms. The catalog comparison found exactly eight approved speech changes with no ID or position changes. No additional artwork was enabled.

## Sprint 13 · Everyday vocabulary and education

[Independent review and recheck](../docs/aac-review/1-10_education-words.md) · [Candidate checks](../docs/aac-review/evidence/education-candidate.md) · [Remaining work](../AAC_SPRINT_PLAN.md#sprint-13--everyday-vocabulary-and-education) · [Partner guide](../README.md#practice-with-a-communication-partner)

| Module on `48fa341` | Design | Ease | Look | Feel | Requirements | Lowest | Mean |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| P13.1 · Everyday vocabulary and saved picture choices | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |
| P13.2 · Private partner guide | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |

EW1 brought the app flow from 8.2 to 9.0 after a saved emoji or text-only choice replaced the original Water image across the app. All 126 automated tests passed. Feel remains provisional. These scores cover the software. Participant observations after modeling, physical devices, voice and access checks, fluent review, artwork and distribution permissions are still pending. No additional pictures are enabled.

## Sprint 12 · Bilingual pictures

[Independent review and recheck](../docs/aac-review/1-10_bilingual-pictures.md) · [Sprint and remaining work](../AAC_SPRINT_PLAN.md#sprint-12--bilingual-pictures) · [Private review instructions](../README.md#compare-english-and-spanish-aac-pictures)

| Module and reviewed build | Design | Ease | Look | Feel | Requirements | Lowest | Mean |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| P12.1 · Picture references in the app · `e649701` | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |
| P12.2 · Offline comparison after BP1 and BP2 · `2d399d7` | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |

The comparison improved from 8.4 after fixing exact ID search and keeping images visible when resized in landscape. The [final candidate](../docs/aac-review/evidence/bilingual-candidate.md) passed lint, the production build and all 120 tests. Both builds used the same app bundle. Feel is provisional. The 261 additional picture assignments remain pending. The scores cover software only. Child and partner observations, fluent Spanish and voice checks, hardware, assistive technology and artwork permissions are still open.

## Sprint 18 · Adult avatars

[Approved portraits](../docs/aac-review/design/adults/README.md) · [Expression sheet](../docs/aac-review/design/adults/expressions.png) · [Integration notes](../AAC_SPRINT_PLAN.md#integrated-adult-avatars)

| Module on `e489d9d` | Design | Ease | Look | Feel | Requirements | Lowest | Mean |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [A2–A5 · Adult picker and identity displays](../docs/aac-review/1-10_adult-avatars.md) | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |

A5a corrected unreadable labels and checkmarks in Ocean High Contrast. Build, lint and all 109 tests passed. Feel is provisional. Adult AAC feedback, iPad, Galaxy, switch access, screen readers and fluent Spanish review remain open.

## Sprint 18 · Adult portrait samples

[Compare the portraits](../docs/aac-review/design/adults/comparison.png) · [Interactive preview](../docs/aac-review/design/adults/index.html) · [Sprint and estimates](../AAC_SPRINT_PLAN.md#adult-portrait-samples)

| Module on `2e7563b` | Design | Ease | Look | Feel | Requirements | Lowest | Mean |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [A1 · Portrait gallery](../docs/aac-review/1-10_adult-samples.md) | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |

The gallery passed its independent recheck after A1a and A1b. Feel is provisional. All 120 examples loaded in each of five emulated layouts and all 90 navigation checks passed. Mike approved Simple for all three. Adult AAC feedback is pending.

## Sprint 19 · Ocean screens and recovery

**All eleven modules reached 9 in every area across the reviewed builds.** The first ten rows cover `20a840b`. Sprint 18 covers the adult picker separately. Feel is provisional throughout. [Compare screens](../docs/aac-review/design/screens.html) · [Sprint and estimates](../AAC_SPRINT_PLAN.md#ocean-screens-and-recovery) · [Automated evidence](../docs/aac-review/evidence/ocean-confirm-candidate.md)

| Module | Design | Ease | Look | Feel | Requirements | Lowest | Mean |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Search](../docs/aac-review/1-10_ocean-communication.md) | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |
| [First/Then](../docs/aac-review/1-10_ocean-communication.md) | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |
| [Typing](../docs/aac-review/1-10_ocean-communication.md) | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |
| [Partner view](../docs/aac-review/1-10_ocean-communication.md) | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |
| [Speech recovery](../docs/aac-review/1-10_ocean-communication.md) | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |
| [Settings navigation](../docs/aac-review/1-10_ocean-caregiver.md) | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |
| [Optional setup and original avatar picker](../docs/aac-review/1-10_ocean-caregiver.md) | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |
| [My Profile](../docs/aac-review/1-10_ocean-caregiver.md) | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |
| [Button editing](../docs/aac-review/1-10_ocean-editing.md) | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |
| [Board link dialog](../docs/aac-review/1-10_ocean-editing.md) | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |
| [Backup and Replace all](../docs/aac-review/1-10_ocean-confirm.md) · `5780cf7` | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |

Backup and Replace all rose from 8.6 on `20a840b` to 8.8 on `223495e` and 9.0 on `194851d`. The score held on `5780cf7` after Classic’s empty PIN circles gained contrast. The final warning explains that replacement clears the current message and typed draft. The confirmation PIN now stays in Spanish and remains legible in Ocean High Contrast. Mike approved the wording and retained the existing sharing and import previews.

The reports retain the original `288813c` findings. C17–20, OC1–3 and OE1–2 passed on `20a840b`. OE3–6 passed in all 30 emulated recovery scenarios on `5780cf7`. Lint, the production build and 110 automated tests passed. D1 feedback and D4 hardware, assistive technology and fluent Spanish checks remain open. Release is pending.

## Sprint 19 · Board appearance

[Independent 1–10 review](../docs/aac-review/1-10_ocean-board.md) · [Approved design](../docs/aac-review/design/index.html) · [Implementation plan](../AAC_SPRINT_PLAN.md#ocean-board-implementation) · [Ten-item record](../docs/aac-review/evidence/ocean-candidate.md)

| Module on `1e31842` | Design | Ease | Look | Feel | Requirements | Lowest | Mean |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Ocean board](../docs/aac-review/evidence/ocean-board/study1024.png) and [Display chooser](../docs/aac-review/evidence/ocean-board/chooser390.png) | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |

Mike approved the design on 18 December 2026. D2 passed after fixing [retry visibility at zoom](../docs/aac-review/evidence/ocean-board/error422.png) and [focus in High Contrast](../docs/aac-review/evidence/ocean-board/crumbfocus.png). Lint, build and 96 automated tests passed. The [board controls](../tests/touch.test.mjs) retained their positions in the seven study comparisons. In an additional Chromium layout check, the Home and Medical grids in English and Spanish matched within 0.1 CSS px across seven viewport sizes and seven column settings (Auto and 3–8). The Home breadcrumb is wider to fit the new icon. Dense captions can wrap within a word.

Feel is provisional. Mike superseded the original default in I-004. Use Ocean unless the person saved Classic. The later D3 results appear above. D1 participant feedback, D4 physical access and language checks, and release approval remain open.

## Sixth review sprint

**AAC pictures · 9/10 in all five areas for the tested software. Participant review remains open.** · 18 December 2026 · [Sprint 11](../AAC_SPRINT_PLAN.md#sixth-review-sprint) · [View all 24 positions](../docs/aac-review/pilot/index.html) · [Ten-item record](../docs/aac-review/evidence/pilot-candidate.md)

| Module on `6f4c5ac` | Design | Ease | Look | Feel | Requirements | Lowest | Mean |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Board including Health and Medical](../docs/aac-review/1-10_pilot-board.md) | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |
| [Search and bilingual vocabulary](../docs/aac-review/1-10_pilot-board.md) | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |
| [Fast Phrases](../docs/aac-review/1-10_pilot-board.md) | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |
| [Fixed words](../docs/aac-review/1-10_pilot-board.md) | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |
| [Suggestions](../docs/aac-review/1-10_pilot-board.md) | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |
| [Picture trial in Settings](../docs/aac-review/1-10_pilot-caregiver.md) | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |
| [Edit previews and personal overrides](../docs/aac-review/1-10_pilot-caregiver.md) | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |
| [Sentence pictures](../docs/aac-review/1-10_pilot-caregiver.md) | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |
| [First/Then pictures](../docs/aac-review/1-10_pilot-caregiver.md) | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |
| [Offline recovery, backups, sharing and credits](../docs/aac-review/1-10_pilot-reliability.md) | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 |

The 1–10 reviewers repeated the affected checks after fixes to Search and suggestion positions, recovery after a missing download, Settings feedback and Health pictures in existing messages. No scored software area remains below 9. The candidate passed lint, the production build and 93 automated tests. Scores describe Chromium on disposable profiles at five emulated sizes. Feel is provisional (p).

Mike approved the sample direction and the 24-position pilot. Familiar pictures remain the default. [Reddit feedback](../docs/aac-review/community/README.md), [Spanish review](../TRANSLATING.md#spanish-aac-review) by the connected contributor and [iPad and Galaxy testing](../docs/aac-review/community/device-checks.md) by Mike are the next checks. Pilot observations and device results remain pending. Keep the next batch and public release on hold while the team reviews the evidence and asset credits.

[Adult avatars · Sprint 18](../AAC_SPRINT_PLAN.md#sprint-18--adult-avatars) · Planned and unscored. Score the picker, profile and communication displays on a named build after implementation. The existing avatar scores cover the earlier set only.

## Fifth safety sprint

**Six modules reached 9 in all five areas in Chromium. Release review remains open.** · 18 December 2026 · [Sprint 10](../AAC_SPRINT_PLAN.md#fifth-safety-sprint) · [Ten-item record](../docs/aac-review/evidence/access-candidate.md) · [Human review materials](../docs/aac-review/access/README.md)

| Re-scored module | Design | Ease | Look | Feel | Requirements | Lowest | Average | Prior | Open checks or decisions |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| [First launch and avatar](../docs/aac-review/1-10_access-board.md) | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 | 8.4 | B10 |
| [Board navigation and access](../docs/aac-review/1-10_access-board.md) | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 | 8.0 | B10 |
| [Parent Settings and PIN](../docs/aac-review/1-10_access-caregiver.md) | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 | 8.0 | Physical input |
| [Custom words, media and board editing](../docs/aac-review/1-10_access-caregiver.md) | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 | 8.8 | Decision 8 |
| [First/Then and highlighting](../docs/aac-review/1-10_access-caregiver.md) | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 | 7.8 | Physical input |
| [Upgrades, backup, restore and sharing](../docs/aac-review/1-10_access-reliability.md) | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 | 8.4 | Cross-device transfer |

Each area must reach 9. The average tracks change from the previous review. **p** indicates provisional feel. Reviewers assessed the local candidate's proposed Sort A-Z and link behavior. Multilingual sorting remains open. Mike approved the sharing and import wording in Sprint 19. The table covers the six modules above. The [Sprint 17 homepage scorecard](#public-homepage--separate-web-sprint) tracks both the earlier public page and local redesign.

### Sprint 10 verification

- The first archive `7f246fb` passed 84 automated tests. Reviewers found obscured avatar focus at high zoom, awkward wraps in larger grids, a clipped laptop row, hidden transfer feedback and a failed import that could not retry. `f99f075` passed 85 tests. `79ca5e0` added a check for editing a long personal word on a short screen. A reviewer then found that Shift+Tab could leave the dialog after a transfer result.
- Final archive · `review/aac-access-focus-20261218` @ `89f799e46b828ce65efbd0f10a0f65b16729a78e`. The local and archived app entry bundles matched the SHA-256 in the [record](../docs/aac-review/evidence/access-candidate.md). Vite flagged large chunks. Lint, TypeScript, build and 86 tests passed. The suites cover 8 upgrades, 10 backup and preference cases, 5 speech, 5 vocabulary, 23 touch, 32 recovery and 3 review checks. No skips.
- At the five emulated sizes, all 400 keyboard focus checks on the avatar picker were clear and all 570 bilingual tile comparisons matched. At 844 × 390 the First/Then layout fit seven colors, both long captions, both word strips, an install notice and a whole row of tiles. At 422 × 195 a vertical pan is needed to reach the grid. In the transfer dialog, Cancel left saved boards alone, an aborted import could retry once and a reload kept just one copy. Tests captured local requests using synthetic media.
- [B10–B12](../docs/aac-review/access/README.md) remain open for consented first use and gesture timing, real switch access, VoiceOver, TalkBack, enlarged text, audible playback, recognition at actual tile sizes and fluent Spanish review. The kit includes 16 access trials, 13 picture placements and 285 language entries. No participant outcomes were inferred. Real sharing targets and physical iOS and Android transfers are unverified. Mike subsequently approved the [six symbol samples](../docs/aac-review/symbol-samples.html) as the visual direction for the pilot.

## Fourth safety sprint

**76 automated tests passed. Release review remains open.** · 17 December 2026 · [Sprint 9](../AAC_SPRINT_PLAN.md#fourth-safety-sprint) · [Ten-item record](../docs/aac-review/evidence/vocabulary-candidate.md) · [Symbol samples](../docs/aac-review/symbol-samples.html)

| Re-scored module | Design | Ease | Look | Feel | Requirements | Lowest | Average | Prior | Remaining work |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| [Fast phrases, core words and predictions](../docs/aac-review/1-10_vocabulary-board.md) | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 | 8.0 | B10 |
| [Health and Medical pictures](../docs/aac-review/1-10_vocabulary-board.md) | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 | 7.8 | B11 |
| [Search and English/Spanish vocabulary](../docs/aac-review/1-10_vocabulary-board.md) | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 | 8.8 | B12 |
| [My Profile](../docs/aac-review/1-10_vocabulary-caregiver.md) | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 | 7.2 | Device checks |
| [First/Then and highlighting](../docs/aac-review/1-10_vocabulary-caregiver.md) | 9 | 7 | 6 | 9p | 8 | 6 | 7.8 | 7.6 | C8 |
| [Voice selection and preferences](../docs/aac-review/1-10_vocabulary-caregiver.md) | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 | 8.6 | Audible device checks |
| [AAC release review tooling](../docs/aac-review/1-10_vocabulary-reliability.md) | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 | 8.0 | Hosted CI unverified |

Six modules reached 9 across all five areas in the scoped review. First/Then now handles silent fast phrases. The color palette can still open offscreen, long labels truncate, and too little of the tile row remains visible in landscape with both word strips. [Sprint 10](../AAC_SPRINT_PLAN.md#sprint-10--improve-controls-and-sharing-then-verify-access-with-users--30-agent-hours) covers C8.

The browser checks cover five emulated layouts. Each area needs 9 for the module to pass. **p** marks provisional feel pending participant feedback. Prior means the last review of that module. Tooling previously had only three scored areas. The results below describe earlier builds and remain available for comparison.

### Sprint 9 verification

- The first archive `58f0d87` passed 76 automated tests. Independent checks found a missing personal picture in Search, a profile save that accepted invalid email domains, a delayed dialog close that could blank the next silent phrase and an inaccurate status while a suite was running.
- The final archive `review/aac-vocabulary-verified-20261217` @ `6295ac02bd10be865ef41854fb2b1390f945bfe2` passed lint, TypeScript and the production build. Automated checks included 7 upgrade, 10 backup and preference, 5 speech, 5 vocabulary, 20 touch, 26 recovery and 3 release review tests. No failures or skips. The local and archived entry bundles matched the hash in the [record](../docs/aac-review/evidence/vocabulary-candidate.md). Vite continues to warn about large bundles.
- Two separate disposable copies used the same CI command. A deliberately unused variable stopped lint before the build. An intentionally failed assertion stopped the vocabulary suite before touch, recovery and upload. Both runs exited 1 and kept the release hold. No remote workflow ran. The existing Pages job can still deploy a successful push to main. The human hold is recorded in the evidence and requires a separate release decision.
- Fast Help, typed edits, correction, suggestion settings, language changes and reopening kept the shortcut positions in the tested layouts. Inhaler and oxygen retained distinct pictures through Search, composition and correction. [First/Then](../docs/aac-review/1-10_vocabulary-caregiver.md) can display a fast phrase silently and preserve both slots. A missing device voice remains selected through Retry and Cancel until a replacement is confirmed. With PIN protection enabled, visiting My Profile from Settings and returning to the board required a fresh PIN on the next Settings visit.
- After a rapid emulated flick, the next tap sometimes produced no click. Repeat on a physical touchscreen in B10. Physical devices, real voices, switch access, VoiceOver, TalkBack, fluent language review, symbol recognition and AAC user and partner sessions are pending. Sample review was pending at this stage. No production artwork or public site changed.

## Third safety sprint

**68 automated tests passed. Release review remains open.** · 17 December 2026 · [Sprint 8](../AAC_SPRINT_PLAN.md#third-safety-sprint) · [Decisions and follow-ups](../AAC_SPRINT_PLAN.md#decisions-for-mike) · [AAC symbol samples](../docs/aac-review/symbol-samples.html)

| Re-scored module | Design | Ease | Look | Feel | Requirements | Lowest | Average | Prior | Remaining work |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| [First/Then and highlighting](../docs/aac-review/1-10_communication-caregiver.md) | 9 | 7 | 6 | 8p | 8 | 6 | 7.6 | 5.8 | C8, C15 |
| [Voice selection and preferences](../docs/aac-review/1-10_communication-caregiver.md) | 8 | 8 | 9 | 9p | 9 | 8 | 8.6 | 6.4 | C16 |
| [Sentence bar, typing and correction](../docs/aac-review/1-10_communication-reliability.md) | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 | 7.0 | Physical input and participant checks |
| [Offline use, install and update](../docs/aac-review/1-10_communication-reliability.md) | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 | 5.6 | Physical install and offline checks |

Each area must reach 9. Averages track change from the original review. **p** marks provisional feel pending participant feedback. These four reviews cover the affected modules only. The [public website score](#public-homepage--separate-web-sprint) is separate.

In First/Then, some long captions truncate and the color palette can open offscreen. With both word strips on, a landscape install notice leaves only part of a tile visible in this mode. C8 remains in Sprint 10. With Speak on Tap off, a fast phrase currently gives no visible response in First/Then. If a saved device voice disappears, Retry can use it when it returns. There is no explicit device voice replacement picker. C15 and C16 are proposed for Sprint 9.

### Sprint 8 verification

- `6e4be82` passed 66 tests. Independent checks found that editing a failed First/Then pair left the old partner message in place. Retrying a candidate preview after a crash reloaded the engine without replaying the candidate. The sentence cue pointed the wrong way, mixed-language messages used the first word’s voice, and two notices hid landscape captions.
- `e11dded` passed 68 tests including the stale-pair and mixed-language cases. A single update notice still covered captions with both optional word rows enabled. At 844 × 390 the final layout puts that notice beside fast phrases and gives updates priority over installation. The regression test checks the first five cards before and after Later.
- Final archive · `review/aac-communication-layout-20261217` @ `1203bfd693fbf8cc7d9993a844c8e3caf2d41f5a`. Entry bundle `index-B5L6IWHn.js`, SHA-256 `13c720f01f071138fe72652c9834c2c8bdd0af3ddfeecc6965ae0391a448b58f`.
- `npm run review:aac` passed in the archive with Node 24.14.1 and Chromium 159.0.8154.6 on Windows. Lint, TypeScript, production build and 68 tests passed with no skips. Upgrades 7, backup and preferences 10, speech 5, vocabulary 5, touch 18 and recovery 23. The build still warns about large chunks.
- A separate two-tab test used two distinct worker scripts at the same local origin. One tab held a First/Then pair and a hidden draft. The second held a different draft. Later in the second tab and Update in the first caused one reload in the first tab, zero in the second, and no replay. The pair and both drafts survived. In another test the real Kokoro worker ran on a cross-origin isolated preview with external requests blocked. Download and Retry each ended in a single visible error with Retry.
- Device speech requests and successful model responses used test doubles. Real model download, audible playback, OS installation, device storage eviction, physical touch and switch access, screen readers, fluent language review and AAC user and partner testing remain unverified.

## Second safety sprint

**58 automated tests passed. Release review remains open.** · 2026-12-17 · [Sprint 7](../AAC_SPRINT_PLAN.md#second-safety-sprint) · [Compare six AAC symbol drafts](../docs/aac-review/symbol-samples.html)

| Re-scored module | Design | Ease | Look | Feel | Requirements | Lowest | Average | Prior | Remaining work |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| [Custom words, media and board editing](../docs/aac-review/1-10_editing-caregiver.md) | 9 | 9 | 9 | 9p | 8 | 8 | 8.8 | 5.4 | C14 |
| [Board navigation and access](../docs/aac-review/1-10_editing-board.md) | 8 | 8 | 8 | 8p | 8 | 8 | 8.0 | 7.6 | B4a, B5, B6, B10 |
| [Search and English/Spanish vocabulary](../docs/aac-review/1-10_editing-board.md) | 9 | 9 | 9 | 9p | 8 | 8 | 8.8 | 7.2 | B6, B12 |

All six planned changes passed the independent browser checks. The original positions survived hiding, moving, restarting and switching between English and Spanish in the tested grids. At 422 × 195 the page still scrolled 33 px differently in a restart test, even with identical grid positions. Sprint 10 covers scrolling, dense label breaks and sorting renamed words. Sprint 9 covers shortcut movement. [Mike’s pending choices](../AAC_SPRINT_PLAN.md#decisions-for-mike) include the explicit multilingual sort rule. Mike approved the homepage direction in Sprint 17.

The scores track reviewed modules individually. Each area must reach 9. **p** marks provisional feel until participant feedback. Physical iOS, Android, actual voice output, assistive technology, fluent review and child and partner evaluation are still open. No below-threshold module has been accepted.

### Reviewed build

- The independent reviewers found an overlapping banner, incomplete keyboard handling in board creation and changes in row height on a language switch in `abe8a14`. A placement test also read a preview before its matching tile had loaded.
- On `f274e6b`, all 57 tests passed. The independent reviewer then measured a 59.5 px shift when a personal move hid the Reorder toolbar and an 83 px phone shift after moving a long caption in an eight-column layout. Preserving slot indices alone left these issues undetected.
- `bfa85c3` passed 58 tests. On restart, moving a word before opening its board could still change a later row’s height. The revised test now moves a word from Feelings before revisiting the board, then compares all 38 slots across another restart.
- App code · `review/aac-editing-layout-20261217` @ `ce5f6b13ebcb83b555b345ef7592b97991f17ff7`. The editor keeps the banner out of the way. Bilingual captions share the same space. Reorder follows the grid. The app remembers the heights of rendered personal words locally using IDs and CSS pixel values. If local storage is unavailable it retains measurements only for the current session. A board that has never been displayed has no prior measurements.
- Test revision · `review/aac-editing-tests-20261217` @ `4c646e4f49be49b18f824b80e92a4dab03e0a7e0`. The only change selects the exact Home button in the restart test. Its prior locator matched both Home and Home Places. The independent review used the app code above.
- The final Git archive passed `npm run review:aac` on Windows with Node 24.14.1 and Chromium 159.0.8154.6. Lint, TypeScript and production build passed. Upgrades 7, backup and preferences 10, speech 5, vocabulary 5, touch 18 and recovery 13. Zero failures or skips. The reviewers used synthetic profiles, simulated microphones, Chromium playback and speech request doubles. Browserslist warned about older data and Vite reported large chunks.
- Both revisions produced `index-7blQke5J.js`, SHA-256 `58dd3ce6968ca7071c86fd1503f156006581526cd1f5d0970c8670eb449faa54`.
- [The website baseline](#public-homepage--separate-web-sprint) used the deployed homepage. Its release differs from this local app candidate.
- The six AAC drafts remain outside the app. Mike’s review comes before the pilot in Sprint 11. The [inventory](../docs/aac-review/symbol-inventory.csv) remains unchanged.

## Public homepage · separate web sprint

| Module | Design | Ease | Look | Feel | Requirements | Lowest | Average | Gate | Plan |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- |
| [FreeVoice landing page](../docs/aac-review/1-10_landing.md) | 6 | 7 | 7 | 5p | 4 | 4 | 5.8 | Below 9 | [Sprint 17](../AAC_SPRINT_PLAN.md#sprint-17--refresh-the-public-homepage--24-agent-hours) · L1–L8 · 24 agent-hours |
| [Sprint 17 first review](../docs/aac-review/1-10_homepage.md) · `6a8bda8` | 9 | 8 | 8 | 8p | 8 | 8 | 8.2 | Below 9 | L9–L11 · 1.5 agent-hours |
| [Sprint 17 access recheck](../docs/aac-review/1-10_homepage.md) · `09fe784` | 9 | 8 | 9 | 9p | 8 | 8 | 8.6 | Below 9 | L9 · 0.5 agent-hours · Needs Mike |

Mike approved Decision 7 for the local redesign. L10 and L11 passed and all 116 automated checks passed. L9 needs Mike’s wording decision for the offline FAQ. The released browser app offers Test Voice but no general voice picker. [Release checks](../docs/aac-review/evidence/homepage-release.md) · [Automated checks](../docs/aac-review/evidence/homepage-candidate.md).

The [public page](https://freevoiceaac.app/) matched `public/index.html` on `review/aac-safety-tests-20261217` at `c977c43` after line ending normalization. The independently reviewed homepage is a separate module from the original 15 app modules. All five launch links opened the board. [Landscape](../docs/aac-review/evidence/landing-844.png) required scrolling to reach Open, the preview’s Speak control did nothing and [failed copying](../docs/aac-review/evidence/landing-copy-390.png) displayed success. The first redesign review found three issues with offline instructions, copy feedback and enlarged text. No website change has been published.

## First safety sprint

**All six changes passed local retests. Release pending.** · 2026-12-17 · [Sprint work](../AAC_SPRINT_PLAN.md#first-safety-sprint) · [AAC symbol redesign](../AAC_SPRINT_PLAN.md#full-aac-symbol-redesign)

The [board](../docs/aac-review/1-10_safety-board.md), [caregiver](../docs/aac-review/1-10_safety-caregiver.md) and [reliability](../docs/aac-review/1-10_safety-reliability.md) reviewers repeated the five release-blocking cases and the stale partner message case. The blocked download, unconfirmed reset, unintended Stop replay, short Search tap and held Enter no longer reproduced. A partner now sees the edited sentence after a silent selection.

| Re-scored module | Design | Ease | Look | Feel | Requirements | Lowest | Average | Prior | Remaining work |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Board navigation and access | 8 | 8 | 6 | 8p | 8 | 6 | 7.6 | 6.2 | B4, B5, B10 |
| Fast phrases, core words and predictions | 9 | 8 | 8 | 8p | 7 | 7 | 8.0 | 7.4 | B6, B10 |
| Search and English/Spanish vocabulary | 7 | 7 | 8 | 7p | 7 | 7 | 7.2 | 6.4 | B6, B8, B9, B12 |
| Parent Settings and PIN | 9 | 7 | 8 | 8p | 8 | 7 | 8.0 | 4.8 | C2 |
| Speech, Stop, retry and partner display | 9 | 9 | 9 | 9p | 9 | 9 | 9.0 | 6.2 | Browser checks met the gate |
| Upgrades, backup, restore and sharing | 8 | 8 | 9 | 8p | 9 | 8 | 8.4 | 6.4 | R6 |

The [retested communication and caregiver paths](../docs/aac-review/1-10_safety-reliability.md#product-delta-on-this-revision) scored 7.4. Only the six affected modules received fresh scores. A full 15-module re-score is pending. **p** means provisional. Physical iOS and Android, actual audible playback, switches, screen readers, child and partner feedback and fluent review remain open. No below-gate module has been accepted. See the [remaining decisions](../AAC_SPRINT_PLAN.md#decisions-for-mike).

### Candidate and verification

- App code · `review/aac-safety-20261217` @ `cb42fc4754f300e40d7368388412d0e58bf387c5`.
- Final tests · `review/aac-safety-tests-20261217` @ `c977c431d007e87ff1a8cc2ae969ca02158710aa`. The only difference is a test double adjustment. First touch initializes Web Speech with a muted empty utterance. The initial touch test tried to finish this initialization request. The corrected test ignores only that empty, zero-volume request.
- Both revisions produced `index-D2UjZbSo.js`, SHA-256 `77cd9600cd10ca6d53369fe9492962a2d6305f46f4936951fcaa32b7816f3774`.
- On the final Git archive, `npm run review:aac` exited 0 on Windows with Node 24.14.1 and Chromium 159.0.8154.6. Lint, TypeScript, build and **50 tests** passed with none skipped. Upgrade 6, backup and preferences 10, speech 5, vocabulary 4, touch 15, recovery 10. Browserslist flagged old data and Vite flagged large chunks. The tests used synthetic data, emulated input and a speech test double. No family profiles or deployments were involved.

## Original 15-module review

**Original candidate on hold** · 2026-12-17 · `review/aac-1-10-20261217` @ `62f8820deb7ae770cc1621c142637364afde1b15`

[Product review](../docs/aac-review/1-10_FreeVoice.md) · [Reproduction steps](../docs/aac-review/evidence/cross-checks.md) · [Sprints and estimates](../AAC_SPRINT_PLAN.md#follow-up-sprints) · [Decisions for Mike](../AAC_SPRINT_PLAN.md#decisions-for-mike)

The original child and caregiver web app had two categories of release blocker under the AAC plan. Personal words can be erased, and some actions can request unintended speech. All 40 automated checks passed before the extra cases were exercised. Sprint 6 covers both blockers and stale partner text.

### Original independent scores

No module reached 9 in every applicable area. Only Mike can accept a lower score. **p** means provisional pending feedback from people who use the app. Dashes mark areas that do not apply to the release command and checklist. The product row is the reviewer's independent assessment. Averages track progress only.

| Module | Design | Ease | Look | Feel | Requirements | Lowest | Average | Gate | Sprints |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- |
| [**FreeVoice**](../docs/aac-review/1-10_FreeVoice.md) | **6** | **6** | **7** | **6p** | **4** | **4** | **5.8** | **Hold** | 6–10 |
| [First launch and avatar](../docs/aac-review/1-10_board.md) | 9 | 8 | 8 | 8p | 9 | 8 | 8.4 | Below 9 | 10 |
| [Board navigation and access](../docs/aac-review/1-10_board.md) | 7 | 7 | 6 | 6p | 5 | 5 | 6.2 | Below 9 | 6, 7, 10 |
| [Fast phrases, core words and predictions](../docs/aac-review/1-10_board.md) | 8 | 7 | 8 | 7p | 7 | 7 | 7.4 | Below 9 | 6, 9, 10 |
| [Health and Medical pictures](../docs/aac-review/1-10_board.md) | 8 | 8 | 8 | 8p | 7 | 7 | 7.8 | Below 9 | 9, 10 |
| [Search and English/Spanish vocabulary](../docs/aac-review/1-10_board.md) | 7 | 6 | 8 | 6p | 5 | 5 | 6.4 | Below 9 | 6, 7, 9, 10 |
| [Parent Settings and PIN](../docs/aac-review/1-10_caregiver.md) | 5 | 5 | 7 | 4p | 3 | 3 | 4.8 | Below 9 | 6, 10 |
| [My Profile](../docs/aac-review/1-10_caregiver.md) | 7 | 6 | 9 | 7p | 7 | 6 | 7.2 | Below 9 | 9 |
| [Custom words, media and board editing](../docs/aac-review/1-10_caregiver.md) | 6 | 5 | 7 | 4p | 5 | 4 | 5.4 | Below 9 | 7 |
| [First/Then and highlighting](../docs/aac-review/1-10_caregiver.md) | 6 | 5 | 6 | 6p | 6 | 5 | 5.8 | Below 9 | 8, 10 |
| [Voice selection and preferences](../docs/aac-review/1-10_caregiver.md) | 7 | 6 | 7 | 6p | 6 | 6 | 6.4 | Below 9 | 8 |
| [Sentence bar, typing and correction](../docs/aac-review/1-10_reliability.md) | 7 | 6 | 8 | 7p | 7 | 6 | 7.0 | Below 9 | 8 |
| [Speech, Stop, retry and partner display](../docs/aac-review/1-10_reliability.md) | 6 | 6 | 9 | 6p | 4 | 4 | 6.2 | Below 9 | 6 |
| [Upgrades, backup, restore and sharing](../docs/aac-review/1-10_reliability.md) | 6 | 6 | 8 | 7p | 5 | 5 | 6.4 | Below 9 | 6, 10 |
| [Offline use, install and update](../docs/aac-review/1-10_reliability.md) | 6 | 6 | 5 | 5p | 6 | 5 | 5.6 | Below 9 | 8 |
| [AAC release review tooling](../docs/aac-review/1-10_reliability.md) | 8 | 8 | — | — | 8 | 8 | 8.0 | Below 9 | 9 |
