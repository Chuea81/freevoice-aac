# FreeVoice AAC implementation plan

**Release pending** · [Latest board review](#sprint-19--app-design-review) · [Picture trial](#sixth-review-sprint) · [Community and device checks](#community-and-device-checks) · [App design](#sprint-19--app-design-review) · [Adult avatars](#sprint-18--adult-avatars) · [Scorecard](status/ARCHITECT.md) · [First safety sprint](#first-safety-sprint) · [Full AAC symbol redesign](#full-aac-symbol-redesign) · [Baseline 1–10 review](docs/aac-review/1-10_FreeVoice.md) · [Follow-up sprints](#follow-up-sprints) · [Earlier AAC review](#aac-review-on-december-16-2026) · [Start screen](docs/aac-review/start.png) · [Landscape board](docs/aac-review/landscape.png) · [Spanish Medical board](docs/aac-review/medical-es.png)

Start with the two failures that can erase a person's vocabulary or communicate something they did not choose. The sequence below assumes a small volunteer engineering team. Estimates are working days for engineering and internal testing. Scheduling AAC-user review, translation review, and device testing may extend the calendar.

| Sprint | Outcome and scope | Acceptance evidence | Estimated effort |
| --- | --- | --- | --- |
| 1 | **Preserve vocabulary and intentional selection** (audit items 1 and 2). Replace destructive reseeding with an atomic update, give built-in tiles permanent identities, and correct tile press, preview, and cancellation handling. Add the first automated release checks. | A populated older profile survives an upgrade. A swipe sends nothing. A preview adds nothing. One confirmed selection adds exactly one word. | 4–6 days |
| 2 | **Recover the person's voice** (3 and 9). Version the backup format, include built-in overrides and binary recordings, support existing exports, and distinguish playback failure from an intentional stop. Add retry and a large-text message view. | On a fresh device restore a personal board, a custom recording, and an edited built-in tile. Play both recorded and synthesized messages. Disable the available voice, keep the message visible, then retry or show it to a partner. Repeat after an offline restart. | 4–7 days |
| 3 | **Make the first message and everyday controls reachable** (7 and 8). Add a first-screen Start talking action, keep setup available later, align character-picker wording with the renderer, enable pinch zoom, and reserve usable grid space in landscape. | From fresh setup, reach No or Help without entering a name or choosing a character. At 200% zoom and on an 844 × 390 landscape phone, select a fully visible tile, inspect the sentence, correct it, and reach Speak. Check keyboard and screen-reader navigation. | 3–5 days |
| 4 | **Keep words recognizable and in familiar places** (4 and 5). Review the Health and Medical boards with AAC users. Pilot distinct artwork for easily confused messages. Offer a fixed core row and independently selectable predictions. | At actual tile size, users can distinguish the revised concepts that matter to them. Existing users choose whether to adopt artwork changes. Pinned words stay in their slots after composing, deleting, reopening, and changing prediction preferences. | 5–8 days plus participant review |
| 5 | **Deliver multilingual communication and a repeatable release review** (6 and 10). Use stable IDs for localized labels, sentence words, phrases, search terms, predictions, and accessible names. Pilot English/Spanish. Extend language by language with fluent reviewers. Turn the release checks and manual tasks into a shared project skill. | A Spanish-speaking user finds Ayuda, hears Necesito ayuda, and switches languages without moving tiles. Publish verified coverage per language. Demonstrate the release checks on a candidate build and record device, access method, result, and unresolved issues. | 5–8 days for the pilot and skill. Estimate each remaining language after review. |

## Sprint 1 work and exit criteria

**Engineering checks passed locally. Device and AAC-user verification is open.** Six database tests and seven Chromium interaction tests cover this sprint. The symbol-authoring export also round-tripped all 1,222 released tile IDs. Testing surfaced a board-navigation race when returning from Settings. Sprint 1 fixes it and checks that the selected tab and displayed words agree.

The migration appends missing vocabulary and preserves existing profile rows, including older inline edits. Keep the legacy version marker at 100 so a cached v100 app can reopen the same profile. Future catalog additions increment the separate catalog revision. For a deliberate change to an existing caption or picture, provide a targeted migration or an opt-in replacement.

| Work | Owner | Verification |
| --- | --- | --- |
| Preserve built-in identity and update existing profiles | Data implementation | Upgrade an older populated profile containing a personal board, image, recorded audio, and a built-in override. Check IDs, board membership, order, media bytes, and settings after a second open. Fresh installs still receive the current vocabulary. |
| Commit only intended tile activations | Board input implementation | Exercise a tap, drag off, cancelled gesture, auditory preview and confirmation, keyboard activation, and the configured hold. Check exact sentence contents and activation count. Keep the existing edit and category paths reachable. |
| Run focused regressions on the production web build | Release engineering | Build the app and run the migration and Chromium interaction suites before publishing the build artifact. Use synthetic profile data and an isolated browser context. |
| Check real output and access methods on a release candidate | Device tester and AAC reviewer | With consent, use a test profile on iOS with VoiceOver and Android with TalkBack. With a switch user, verify selecting and correcting a word. Listen for a single intended utterance, scroll without speech, and reopen the personalized board offline. Record device, browser, access settings, and result. |

Start Sprint 2's backup format after Sprint 1 establishes stable identities. Start artwork and language review with the communicator's chosen vocabulary. Invite AAC users to choose tasks and compensate them for review time. The shared release skill in Sprint 5 should capture the checks as they mature across earlier sprints.

### Running the Sprint 1 checks

From the application checkout, run `npm ci` and `npx playwright install chromium` once. Run `npm run test:upgrade` for profile migration and `npm run build` followed by `npm run test:touch` for interaction tests against the built app. The browser test starts its own local server. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to use an installed Chromium-compatible browser instead of the downloaded one.

The browser suite records speech requests in a test double. Audible playback, audio-device routing, and physical assistive technology belong in the device review.

### Release decision

Hold a candidate if it loses personal content or speaks an unintended selection. Record separately which checks passed automatically, which passed on devices, and which still need a reviewer. A code rollback after a faulty migration cannot restore erased vocabulary, so exercise the upgrade against disposable copies before deployment.

## Sprint 2 implementation and verification

**Implemented in the local release candidate.** Profile backup format 2 preserves recorded audio, personal pictures, edited built-in tiles, tile positions, and portable voice, language and avatar preferences. Replace validates the file and takes a snapshot of the destination before writing. Older exports remain readable. When an old file has lost recording bytes, the importer identifies the button that needs a new recording. An installed system voice or downloaded speech model must be available on the destination device.

Speech and recording playback now report completion, failure or cancellation. A failed communication attempt keeps the original phrase or recording available for **Try again**. **Show message** displays the text for a partner. An intentional Stop or a superseding request leaves the current message available.

| Check | Evidence |
| --- | --- |
| Backup and restore | `npm run test:backup` checks byte-for-byte media, preferences, older formats, rollback and board imports. |
| Engine outcomes | `npm run test:speech` checks recording errors, resource cleanup, worker failure, stalled synthesis and late audio after cancellation. |
| Communication in the built app | After `npm run build`, run `npm run test:recovery`. Chromium exercises export and restore through Settings on separate profiles, closes and reopens the app offline, plays a restored WAV to completion and retries a failed sentence without duplicating it. Synthesized speech uses a test double. |
| Device review before release | On physical iOS and Android devices, listen to a restored familiar voice, try Stop and Retry with installed voices, and use VoiceOver or TalkBack and a switch to reach the message display. Record the outcome with an AAC reviewer. |

## AAC review on December 16, 2026

**Local engineering checks passed. Human and device review remains open.** The candidate was the uncommitted working tree on `sprint/studio-discovery` at `bcc209a`, including the existing Sprint 1 and 2 changes. The production entry bundle was `index-CGHlwvqF.js`. No release was published.

The [FreeVoice AAC review skill](.agents/skills/freevoice-aac-review/SKILL.md) covers items 1–10. From this checkout, run `npm run review:aac` with the dependencies and Playwright Chromium installed. This builds a fresh candidate. The browser tests serve the build locally and use disposable profiles.

On Windows with Node 24.14.1 and Chromium 159.0.8154.6, lint, the TypeScript and Vite production build and **40 tests** passed. These included six upgrade, nine backup and preference, five speech engine, four vocabulary, twelve board interaction and four recovery tests. The browser used emulated touch, keyboard, pointer and programmatic button activation. Tests captured synthesized speech requests and used Chromium's media decoder for the restored WAV.

| Item | Evidence on this candidate | Remaining review |
| --- | --- | --- |
| 1. Personal vocabulary | Upgrade checks covered old schemas, shifted catalog IDs, repeated opening, failed writes, media, edits and order. The first board waits for overrides. | Check copies of representative profiles with permission. |
| 2. Intentional input | Swipe, cancellation, hold, preview, confirmation, keyboard and assistive clicks passed. Closing Type leaves typed words visible. | Observe real switch selection and listen for duplicate output. |
| 3. Backup and restore | Old imports, replacement, rollback, merging, recordings, pictures and edited built-ins passed. Restored fixed words and optional pictures worked after offline restart. | Repeat across two physical devices. |
| 4. Recognizable pictures | In Settings, **Alternate health pictures** enables nine local pictures on 13 tiles across Body, Health and Medical. Checks covered decoding, position, reverting and keeping personal images. The original pictures remain the default. | Ask AAC users to identify pictures at their own tile size. Include the inhaler and oxygen pair. Record preferences and confusion before changing any defaults. |
| 5. Stable words | **Fixed core words** adds twelve consistent slots. **Word suggestions** retains the old prediction preference and can be switched independently. Slot positions survived composing, deleting, disabling suggestions and reopening. | Check reach and word choice with the communicator. |
| 6. Language | The Spanish pilot uses catalog IDs. Searching for Ayuda requested “Necesito ayuda” in Spanish. Composing with predictions, switching languages, English fallback and retry passed. | Fluent review of labels, sentences, regional vocabulary and installed voices is pending. |
| 7. First message | **Start talking** reached Help without a name or avatar. **Personalize FreeVoice** remained available in Settings. Avatar guidance matches the message bar. | Observe first use with a child and communication partner. |
| 8. Access | The initial 844 × 390 layout previously left 20 px for the grid. A full row of five tiles now fits. Selection, correction, speech, keyboard category navigation, 200% browser scaling and a 422 × 195 layout passed. | Check physical pinch zoom, system text size, VoiceOver and TalkBack. |
| 9. Playback recovery | Failed, stalled and stopped requests, retry, large text, late events, offline recording playback and stopping a fast phrase passed. | Listen on iOS and Android with device voices and real audio routing. |
| 10. Repeatable review | The project skill passed validation. Its full command exited successfully on the candidate above. | Append evidence for each device, browser, access method, outcome and unresolved issue. |

### Vocabulary coverage

The catalog contains 1,222 built-in tiles. English is the source language for all of them. The Spanish pilot covers all 285 tiles on Home, Fast Phrases, Core Words, Repairs, Feelings, Food, Drinks, Social, Body, Hygiene, Medical, Body Parts and Health. Sub-boards count separately. The other 937 tiles keep their English text and speech language. The other interface languages have no translated tile catalog in this pilot.

Translation and alternate artwork apply at display time. They leave the stored board order, family edits and recordings intact. A sentence composed entirely in one language retains that language after an interface switch. Mixed-language sentences use the current interface voice. Coverage counts verify the presence of translations. A fluent reviewer still needs to assess wording and pronunciation.

## Follow-up sprints

**Hold the original candidate.** The [independent review](docs/aac-review/1-10_FreeVoice.md) covers `review/aac-1-10-20261217` at `62f8820deb7ae770cc1621c142637364afde1b15`. The [scorecard](status/ARCHITECT.md) lists the original 15 modules and a separate public website assessment. All 40 existing automated tests passed. [Additional checks](docs/aac-review/evidence/cross-checks.md) reproduced vocabulary loss and unintended speech requests. The release rule above applies independently of the 9-per-area review gate.

Start with the release holds and the message shown to a partner. Next close the outstanding requirements, prioritizing the lowest areas. Finish the remaining layout work and repeat access checks with the people who will use the app. Each linked report ID gives the detailed tests and evidence for the named owner. The 34 items total **147 agent-hours** including preparation for participant review. Physical testing, participant time, scheduling and compensation are separate. Estimates assume the recommendations below. Sprints 6–9 cover 121 of the original 147 agent-hours and six additional hours for C15 and C16. The original Sprint 10 covers 26 hours. Two findings from Sprint 7 add four hours, bringing the Sprint 10 estimate to **30 agent-hours**. [Artwork](#full-aac-symbol-redesign) and the independent [website refresh](#sprint-17--refresh-the-public-homepage--24-agent-hours) are estimated separately. No below-threshold result has been accepted.

### Decisions for Mike

The decisions below were requested together. A dash in a sprint table means the item follows existing requirements. For numbered items, proceed with the parts already covered by the current rules. For example, the reset must reject digits left over from another operation, and Search must honor Touch Delay, regardless of the choices below.

| Decision | Recommendation | Affected items | Status |
| --- | --- | --- | --- |
| 1 | With Auditory Touch enabled, preview on first touch and require the same selection for every communication shortcut and Search. Keep ordinary one-tap shortcuts when off. | B1 | Approved by Mike and implemented |
| 2 | Delete a typed word or one selected tile. In First/Then, keep quick speech out of the hidden draft, make the transition to Type explicit and clear the most recently filled slot. | R2, C7 | Approved by Mike. Core, predictions and search fill the slots. Exit & type returns to the preserved sentence. |
| 3 | With PIN enabled, re-lock on leaving Settings and request fresh input for protected actions. Clearly label Replace, ensure recovery first and preview shared or imported media. | C1, R5, R6 | Mike approved re-locking Settings and selecting the downloaded copy for verification before Replace all. C1 and R5 implemented. On 19 December 2026 Mike approved the English and Spanish Replace all warnings and Spanish PIN confirmation. He kept the existing R6 board sharing and import previews, wording and actions. |
| 4 | Offer My Profile without an avatar. Explain what backups include. Accept optional international regions, flag invalid contacts and give families clear controls to recover, move, hide and restore words and boards. | C3, C4, C5 | Mike approved C5. Give Settings a recovery list, Add to Home, Add inside, Move, Hide and Show. Preserve other positions. Mike approved C3 and C4. Include My Profile in Settings, disclose full backup contents, accept an optional region and preserve edits on errors. |
| 5 | Allow deferring voice downloads. Use one selected voice with explicit retry and localized previews. Describe actual model support. Require a playable clip or a deliberate choice of speech synthesis. | C6, C9, C10 | Mike approved C6. Require playable audio or an explicit switch to text-to-speech. Keep the prior recording until a successful save. Mike approved C9 and C10. Honor Not Now across restarts, retry the chosen voice and localize preview speech. |
| 6 | Allow delaying updates while preserving the message. Name the iOS close action “Dismiss install instructions”. | R7, R8 | Mike approved Update or Later with message recovery and the proposed dismissal label. |
| 7 | Lead the homepage with Open FreeVoice, an accurate board image and short setup guidance. Correct the public claims and clipboard feedback. | L1–L6, L8 | Mike approved the illustrated opening, wording, real board example, setup order and sharing guidance on 19 December 2026. Publication is separate. |
| 8 | Use the captions in the currently displayed language for an explicit Sort A-Z. Include personal edits. Never sort automatically on language change. | C14 | Implemented for review in the Sprint 10 candidate. Pending Mike’s choice. |
| 9 | In First/Then with Speak on Tap off, show a fast phrase silently to the partner. Close returns to the same pair and draft. | C15 | Mike approved the silent partner display. |
| 10 | Keep Retry when an English device voice disappears. Offer “Choose another device voice” in Settings and require an explicit selection. | C16 | Mike approved explicit device voice replacement. I-001 added temporary default speech while the saved voice is unavailable. |
| 11 | Use Ocean when there is no saved appearance, including older profiles. Keep saved Classic or Ocean choices. Tell existing users how to return to Classic once. Keep the picture trial, alternate Health pictures and fixed words optional. | I-004, D2 | Mike approved the new default and both notice translations on 19 December 2026. The default supersedes the original Classic rollout. |
| 12 | Explain that the website uses device voices in English and Spanish. Investigate website AI speech separately. | I-004, C10 | Mike approved both lines on 19 December 2026. The guide and speech engine are unchanged. |
| 13 | List device voices for the speech language, with a preview for each, explicit selection, Automatic and recovery of missing voices. Test single-threaded AI speech separately. | I-006 | Mike approved the list and private experiment. English and Spanish labels are proposed for review. The guide and any public AI change require separate approval. |

### First safety sprint

This is the first sprint requested after the 1–10 review. It is numbered **Sprint 6** to retain the original AAC implementation history above.

**Local engineering checks passed. Release pending.** Source commit `cb42fc4` and test revision `c977c43` produced the same application. The [updated scorecard](status/ARCHITECT.md) links fresh evidence. The full local command passed 50 tests. Physical-device and participant review remains open.

The caregiver now chooses the incoming profile, downloads a safety copy, selects that copy for verification and explicitly chooses **Replace all**. With a PIN, a fresh confirmation follows. Cancellation or a changed destination leaves the current profile intact. With Auditory Touch on, touch the same item twice to confirm. Switching to another shortcut starts a new preview. Keyboard and assistive clicks still select once. Stop and Show message follow the current speech request and visible text.

### Sprint 6 · Protect vocabulary and intentional speech · 32 agent-hours

| Report | Owner | Work and acceptance check | Hours | Decision |
| --- | --- | --- | ---: | --- |
| [C1](docs/aac-review/1-10_caregiver.md) | Parent Settings | Separate PIN operations. Wait for lock state. Verify a canceled or unanswered reset preserves a saved word, and Change and Remove each require fresh digits. | 7 | 3 |
| [R3](docs/aac-review/1-10_reliability.md) | Speech | Keep Stop bound to the utterance at press time. Finish playback during touch or key contact. Check that no new request fires. | 4 | — |
| [R5](docs/aac-review/1-10_reliability.md) | Profile storage | Require a recoverable snapshot or abort Replace. Block downloads and verify the old profile is recoverable, including recordings. Report only verified outcomes. | 8 | 3 |
| [B1](docs/aac-review/1-10_board.md) | Board input | Honor delay in Search and invalidate stale previews across surfaces. Test short taps, changing shortcuts and deliberate confirmations with Auditory Touch on and off. | 7 | 1 |
| [B2](docs/aac-review/1-10_board.md) | Board input | Ignore held-key repeats. Verify exactly one word and speech request per distinct press and preserve switch-style activation. | 3 | — |
| [R4](docs/aac-review/1-10_reliability.md) | Speech | Clear stale failures after silent edits. Simulate a failed “No”, add Help with speech off and confirm Show message includes the edited text. | 3 | — |

### Second safety sprint

Mike’s second sprint after the 1–10 review is **Sprint 7** in this file. The [scorecard](status/ARCHITECT.md) tracks the re-score on `review/aac-editing-layout-20261217` at `ce5f6b1` with the exact Home test selector on `4c646e4`. All 58 automated tests, lint and the production build passed. The three reviewed app modules remain below the five-area gate. [Board and search evidence](docs/aac-review/1-10_editing-board.md) · [Editing and recording evidence](docs/aac-review/1-10_editing-caregiver.md)

- **Find a missing board** in Settings → My Custom Content → Boards without a link. Add to Home appends the category and retains the board, its existing words, pictures and recordings. This section appears only if a board is missing a link.
- **Manage words** in the same Settings section. Pick a board to add inside a category, move a personal word or hide a word. Hidden words can be shown from their board or from the combined Hidden words list. Moving a personal word leaves the following tile in its slot. The device remembers measured tile heights for moves made after reopening the app. Built-ins remain on their original boards.
- **Replace a recording** by editing a word. Recording mode requires an audio clip that the browser can play. A failed attempt leaves the stored recording alone. To remove that recording, choose Use TTS Voice and save. Cancel keeps the original.
- **Search** prioritizes exact visible labels and shows the source board. Ayuda in Inicio and Frases rápidas has distinct accessible names. The board reserves room for the taller English or Spanish caption so a language switch can keep tile positions stable.

### Sprint 7 · Make boards editable and words reachable · 30 agent-hours

| Report | Owner | Work and acceptance check | Hours | Decision |
| --- | --- | --- | ---: | --- |
| [C11](docs/aac-review/1-10_caregiver.md) | Board editor | Keep the editor open through the initiating touch. Tap once to open a tile in Edit Mode. Check saving, focus return and long captions on phone and tablet. | 5 | — |
| [C6](docs/aac-review/1-10_caregiver.md) | Board editor | Require a playable clip or explicit speech synthesis. Test empty, interrupted and failed recordings and reuse after reopening. | 4 | 5 |
| [C5](docs/aac-review/1-10_caregiver.md) | Board editor | Create the board and its Home link together. Recover unlinked boards. Move words and hide built-ins reversibly without changing IDs, pictures or recordings. | 10 | 4 |
| [B4](docs/aac-review/1-10_board.md) | Board layout | Fit long labels and pictures across 3–8 columns at 390 × 844 with Large and High Contrast. Recheck default landscape and enlarged text. | 5 | — |
| [B8](docs/aac-review/1-10_board.md) | Vocabulary | Use localized board names in results and breadcrumbs. Change languages in a nested board and verify names, locations and personal edits. | 3 | — |
| [B9](docs/aac-review/1-10_board.md) | Vocabulary | Rank exact matches before limiting results. Find I, In and On and avoid a premature empty state during a search. | 3 | — |

**Additional checks during Sprint 7** · The original 30-hour estimate above covered six items. Independent retests exposed three related issues. The extra estimates below are separate from the original 147 hours.

| Review | Owner | Fix and verification | Additional agent-hours |
| --- | --- | --- | ---: |
| [C5 follow-up](docs/aac-review/1-10_editing-caregiver.md) | Board layout | Preserve row height after hiding or moving a long word. Keep the Reorder toolbar below the grid. Compare every tile location on a dense board after a restart and on a board with exactly two personal items. | 4 |
| [C12](docs/aac-review/1-10_editing-caregiver.md) | Settings | Keep keyboard focus in delete confirmations, identify the word or board and return focus on Escape without removing anything. | 2 |
| [C13](docs/aac-review/1-10_editing-caregiver.md) | Settings | Wrap full personal names and phrases. Give each action its item name and a minimum 44 px target. Test similar names at phone size and enlarged text. | 2 |

### Third safety sprint

**Sprint 8** covers the third set of changes from the 1–10 review. All eight planned items passed their scoped checks on `1203bfd`. The production build, lint and 68 automated tests passed. Two of four reviewed modules reached 9 in every area in the emulated checks. [Review and release status](status/ARCHITECT.md) · [Composition and voice checks](docs/aac-review/1-10_communication-caregiver.md) · [Typing, updates and offline checks](docs/aac-review/1-10_communication-reliability.md)

- **Editing** · A typed draft stays in memory through Settings and Profile. Delete removes a typed word before or after Enter or closing Type. A single selected tile still comes out as one unit. Show message reveals the whole sentence.
- **First/Then** · Grid words, fixed words, predictions and search fill the visible slots. With Speak on Tap enabled, a completed pair is spoken once. Fast phrases can speak separately. Delete removes the most recently filled slot. Clear empties the pair. Exit & type returns to the original draft. Changing a slot or exiting discards stale retry and partner text.
- **Voice** · Start with device speech. On supported English setups, Settings offers an optional Kokoro download. Not Now persists. Choosing or previewing a voice uses one engine. If a selected voice fails, retry explicitly. Non-English speech uses the device with the requested language. The device must have a suitable voice for audible output.
- **Updates** · Later leaves the current session untouched. Return to the board from Settings or bring the tab back to see a waiting update again. Update waits for speech to stop. It uses a one-time, tab-scoped session storage entry to restore the board and message, including First/Then, and clears the entry on startup. If saving fails the app stays open. Ordinary navigation never stores a draft. Avatar names are available offline and missing portraits use fallback artwork.

### Sprint 8 · Preserve messages and the selected voice · 37 agent-hours

| Report | Owner | Work and acceptance check | Hours | Decision |
| --- | --- | --- | ---: | --- |
| [R7](docs/aac-review/1-10_reliability.md) | Web app | Let families defer updates. Change the active service worker during composition, accept later and verify a single reload preserves the message. | 5 | 6 |
| [R8](docs/aac-review/1-10_reliability.md) | Web app | Make install actions reachable and named. Check iOS dismissal, Android target size and manifest screenshots against the built app. | 3 | 6 |
| [R9](docs/aac-review/1-10_reliability.md) | Web app | Keep character metadata available offline. Relaunch without network and confirm avatar choices still work with a fallback for missing artwork. | 2 | — |
| [C7](docs/aac-review/1-10_caregiver.md) | Composition | Keep First/Then slots separate from ordinary drafts. Verify quick speech, Type, Delete, Clear and returning to the original sentence. | 8 | 2 |
| [C9](docs/aac-review/1-10_caregiver.md) | Voice | Honor Not Now. Document actual voice model support and test one chosen voice across cold starts, deferred download, cancellation and retry. | 6 | 5 |
| [C10](docs/aac-review/1-10_caregiver.md) | Voice | Name all sliders and localize voice tests. Show one accurate state during download, failure and retry. Test Spanish and interrupted downloads. | 6 | 5 |
| [R1](docs/aac-review/1-10_reliability.md) | Composition | Keep unsubmitted typing beside committed words across Settings and Profile without duplicating or speaking the draft. | 3 | — |
| [R2](docs/aac-review/1-10_reliability.md) | Composition | Delete one typed word consistently before and after commit. Preserve whole-tile deletion. Signal overflow and check the 80 px cap at 200%. | 4 | 2 |

### Fourth safety sprint

**Sprint 9** includes both follow-ups approved by Mike. The final review of `6295ac0` passed lint, TypeScript, the production build and 76 automated tests. [Scorecard](status/ARCHITECT.md) · [Board and pictures](docs/aac-review/1-10_vocabulary-board.md) · [Profile, partner display and voice](docs/aac-review/1-10_vocabulary-caregiver.md) · [Release review](docs/aac-review/1-10_vocabulary-reliability.md) · [Ten-item record](docs/aac-review/evidence/vocabulary-candidate.md)

- **Communication** · Fast phrases reserve space for both English and Spanish. The scrolling rows indicate where more words are available. The sentence retains a selected medical picture or personal photo for correction. Personal pictures take priority in Search. With Speak on Tap off, choosing a fast phrase in First/Then shows the partner that phrase silently. Closing it restores the same pair and hidden draft.
- **My Profile** · Settings offers this button with or without an avatar. Opening Profile leaves Settings and re-locks PIN protection. State, province or region is optional. The form accepts a blank caregiver email and validates other entries before saving. A failed write leaves edits open. The communicator can return to the board with unsaved edits in memory. A reload discards unsaved edits. Full exports include the saved profile and personal media.
- **Voice replacement** · Retry still uses the original selection. If a saved device voice is missing, choose a different available English voice in Settings. Cancel keeps the original. Use this voice commits the replacement and previews it once.
- **Review** · Run `npm run review:aac`. The new file in `review-results/` records each stage and keeps human observations pending. In CI the same command runs once after Chromium setup. The evidence artifact is separate from the deployable site. A release hold requires review before merging to main. This command does not enforce that decision on GitHub Pages.

### Sprint 9 · Finish vocabulary, profile and release checks · 28 agent-hours

The original six items total 22 agent-hours. Decisions 9 and 10 add six hours for silent quick phrases and a device voice chooser. C8 remains in Sprint 10 and is counted there once.

| Report | Owner | Work and acceptance check | Hours | Decision |
| --- | --- | --- | ---: | --- |
| [B6](docs/aac-review/1-10_board.md) | Board layout | Hold all twelve fixed slots steady through Help, editing and preference changes. Keep phrase positions stable on language switch and indicate overflow. | 5 | — |
| [B7](docs/aac-review/1-10_board.md) | Vocabulary | Carry distinct opt-in pictures into the sentence. Compare inhaler and oxygen before and after selection and verify personal images survive. | 3 | — |
| [C3](docs/aac-review/1-10_caregiver.md) | Profile | Expose My Profile without requiring an avatar. Explain what a full export contains. Compare the explanation with a synthetic export. | 3 | 4 |
| [C4](docs/aac-review/1-10_caregiver.md) | Profile | Allow optional international regions and keyboard selection. Keep invalid or unsaved details editable and confirm only successful writes. | 5 | 4 |
| [R10](docs/aac-review/1-10_reliability.md) | Release engineering | Include lint and vocabulary tests in CI. Confirm the build workflow fails if either check fails. | 2 | — |
| [R11](docs/aac-review/1-10_reliability.md) | Release engineering | Add repeatable regression coverage and record the ten AAC results per revision, environment and access method. Separate automated outcomes from human checks. | 4 | — |
| [C15](docs/aac-review/1-10_communication-caregiver.md) | Composition | With First/Then active and Speak on Tap off, tap Help. Show the phrase without playing it. Close the partner display and confirm both slots and the original draft are unchanged. | 2 | 9 |
| [C16](docs/aac-review/1-10_communication-caregiver.md) | Voice | Restore a profile with a missing device voice. Keep the original on Retry or Cancel. Select a replacement explicitly, preview it once and confirm it persists after restart. | 4 | 10 |

### Fifth safety sprint

**Sprint 10** is the fifth sprint after the 1–10 review. [Candidate 89f799e](docs/aac-review/evidence/access-candidate.md) covers seven software changes. [Scorecard](status/ARCHITECT.md#fifth-safety-sprint) · [First use and navigation](docs/aac-review/1-10_access-board.md) · [Settings and editing](docs/aac-review/1-10_access-caregiver.md) · [Sharing](docs/aac-review/1-10_access-reliability.md)

- **Finding words** · Home and each board remember their own scroll position during the session. Restart opens at the top. Short captions wrap more evenly in dense grids. First use keeps one scroll area for avatars and moves navigation into the reading order on short screens.
- **Caregiver access** · PIN entry takes physical digits and Backspace. Settings controls expose their names and states. The highlight palette sits in the speech bar. First/Then gives both labels room to wrap. At high zoom the editing banner scrolls out of the way of personal words.
- **Sort A-Z proposal** · Only this command sorts by the current display language, including edited captions. It preserves gaps, hidden slots, media, IDs and links. Switching language alone leaves tile positions unchanged.
- **Sharing proposal** · A preview shows the board name and counts for tiles, words, embedded pictures, recordings and hidden tiles. Share opens the system sheet. Copy link is available where sharing is unavailable. Import creates a single copy on Home. Cancel and invalid links leave the saved boards alone. A failed transaction can be retried. The two proposals still await Mike’s choices on decisions 8 and 3.
- **Human review** · The [session kit](docs/aac-review/access/README.md) covers 16 [access trials](docs/aac-review/access/access.csv), [13 current picture slots](docs/aac-review/access/pictures.csv) and [285 Spanish entries](docs/aac-review/access/spanish.csv). B10–B12 preparation is complete. Sessions, consent, physical devices, screen readers, switch access, pronunciation and recognition remain pending. The release hold stays in place. Mike subsequently approved the [art samples](docs/aac-review/symbol-samples.html) for the Sprint 11 pilot.

### Sprint 10 · Improve controls and sharing, then verify access with users · 30 agent-hours

| Report | Owner | Work and acceptance check | Hours | Decision |
| --- | --- | --- | ---: | --- |
| [C14](docs/aac-review/1-10_editing-caregiver.md) | Board editor | On explicit Sort A-Z only, sort displayed labels in the current language, including personal edits. Rename Happy to ZZ basket, sort and reopen. Confirm it sorts last. Check Spanish order, no automatic sorting on language switch, and unchanged IDs, links and media. | 2 | 8 |
| [C2](docs/aac-review/1-10_caregiver.md) | Parent Settings | Label row controls and support keypad and keyboard. Reach 0 and Cancel at both 844 × 390 and 422 × 195, with focus visible. | 4 | — |
| [C8](docs/aac-review/1-10_communication-caregiver.md) | Board layout | Fit all seven color choices, full slot labels, active shortcuts and a full tile in the viewport. Check keyboard and touch at 200% scale. Repeat in landscape First/Then with both word strips and an install notice. | 3 | — |
| [R6](docs/aac-review/1-10_reliability.md) | Sharing | Preview content and embedded media before sending or importing a board. Cancel without sharing or writing any rows. Test valid and malformed links. | 5 | 3 |
| [B5](docs/aac-review/1-10_board.md) | Board navigation | Isolate scroll positions. Scroll Feelings, open Home, and verify the first Home row is reachable at the expected position. At 422 × 195 check the viewport after a restart and a move from another board in Settings. | 3 | — |
| [B4a](docs/aac-review/1-10_editing-board.md) | Board layout | Balance short labels in dense grids. At 390 × 844, check Happy, Fiebre and Malestar at 7 and 8 columns without an isolated final letter, shrinking Large text, changing words or moving tiles on a language switch. | 2 | — |
| [B3](docs/aac-review/1-10_board.md) | Onboarding | Keep avatar selection and navigation reachable without nested scrolling. Check filters, Next and No avatar in landscape and portrait. | 3 | — |
| [B10](docs/aac-review/1-10_board.md) | AAC review | Prepare and record consented first use and fixed-word tasks, real switch selection, VoiceOver, TalkBack, text scaling and zoom. On physical touchscreens compare a slow drag and a rapid flick to the last fixed word, then tap once. Check for missed or repeated speech. | 3 | — |
| [B11](docs/aac-review/1-10_board.md) | AAC review | Compare opt-in artwork at actual tile sizes with AAC participants. Record recognition and confusion, including inhaler and oxygen. | 2 | — |
| [B12](docs/aac-review/1-10_board.md) | Language review | Prepare a fluent review of the 285 Spanish pilot entries, search, pronunciation and fallback. Record coverage and regional issues. | 3 | — |

### Sixth review sprint

**Sprint 11 · Optional AAC pictures** · Mike approved the six sample concepts and then the 24-position pilot on 18 December 2026. The [review build](docs/aac-review/evidence/pilot-candidate.md) uses 23 local drawings in 24 positions across eight boards. Help appears on Home and Fast Phrases. The Drink sample belongs to Sprint 12. [Compare the pictures](docs/aac-review/pilot/index.html) · [Single page preview](docs/aac-review/evidence/pilot-sheet.png) · [Scorecard](status/ARCHITECT.md#sixth-review-sprint)

Open Settings → Display → Try new AAC pictures. The original pictures remain the default. The first switch checks and stores this pack separately from the board. The communicator can return to familiar pictures without losing a message, personal edits or the separate Health setting. All other 1,198 positions remain unchanged.

| Review finding on `5397b6e` | Change tested on `6f4c5ac` | Evidence |
| --- | --- | --- |
| Switching pictures moved matching suggestions and Search rows. | Keep the original target dimensions when adding art. Verify both languages and unchanged results. | [Board and shortcuts](docs/aac-review/1-10_pilot-board.md) |
| An existing message or pair could revert to two identical equipment symbols after switching Health settings. A missing preview could stay blank after retry. | Resolve saved picture keys using the current choices, refresh examples and retain personal images. | [Caregiver and composition checks](docs/aac-review/1-10_pilot-caregiver.md) |
| A failed optional picture could prevent offline installation. Reconnecting could restore a file only for the current visit. | Isolate the picture cache from installation. Check cached bytes, restore missing pictures on retry and show recovery actions in compact views. | [Offline and transfer checks](docs/aac-review/1-10_pilot-reliability.md) |

The candidate passed lint, the production build and 93 automated tests. The independent reviewers scored all ten pilot modules 9 in each software area. Feel remains provisional.

**Before expanding the picture trial** · Keep release and assignment of pictures to the next 261 positions on hold. [Sprint 12 engineering](#sprint-12--bilingual-pictures) can proceed independently. Use the [session guide](docs/aac-review/pilot/README.md) and a private copy of the [blank comparison sheet](docs/aac-review/pilot/comparison.csv). New pilot feedback is pending. Use the [Reddit feedback route](#community-and-device-checks) for voluntary, anonymous comparisons at the sizes people use. Review corrections, preferences, language, access and urgent confusions before any expansion. Verify physical devices, review distribution rights and retain the existing release checks. These activities are within the Sprint 11 estimate below. Mike resolved decision 3 in Sprint 19. Decision 8 about multilingual sorting remains open.

### Community and device checks

Mike chose the [r/SpicyAutism discussion](https://www.reddit.com/r/SpicyAutism/comments/1s6h31q/i_built_a_free_aac_app_because_i_watched_a/) for feedback from AAC users and communication partners. He reports roughly 50,000 views on the original thread. That measures reach. Count experiences with the new pictures only when a reply describes them. The [feedback plan](docs/aac-review/community/README.md) links previous reports to specific checks, with a [draft update](docs/aac-review/community/reddit-update.md) for Mike. No post has been sent.

| Owner | Next check | Evidence to record |
| --- | --- | --- |
| Mike and the community | Offer the 24-position preview. Invite adult AAC users and partners to describe one helpful or confusing picture. Accept observations about a child’s choice without asking children to post. | Separate direct AAC-user experience, a partner’s observation and a partner’s own preference. Record image-only feedback separately from use on a named build. |
| Spanish contributor already connected to the repo | Follow the [Spanish AAC review](TRANSLATING.md#spanish-aac-review) for 285 entries on 13 boards. Begin with the 24 trial positions. | Reviewed IDs, disagreements, wording and actual voice output. Contributor access is confirmed by Mike. Results are pending. |
| Mike | Use the [device checks](docs/aac-review/community/device-checks.md) on iPad and Samsung Galaxy. Include speech after typing, voice changes, name entry, Back, offline use and recovery. | Model, OS, browser or installed mode, build, access method and result. Preserve untested items as pending. |
| Engineering | Turn reproducible reports into tests, fix them and repeat the affected 1–10 checks. | Investigate wrong speech, lost words, urgency or refusal confusion and crashes before widening the trial. Keep device results separate from Chromium scores. |

Review these observations before expanding the art batch. The Reddit route lets people contribute in their own time. A like or a view cannot establish recognition. A report of a child’s choice is useful even if the child never opens Reddit. Keep private details out of reports. [Sprint 18](#sprint-18--adult-avatars) includes adult feedback on the proposed portraits.

### Re-score before release

Use the [candidate record](docs/aac-review/evidence/vocabulary-candidate.md) as an example. Generate a fresh record for each build. Use a new commit for each re-score. Have the independent reviewers repeat the affected checks with fresh evidence and update [the scorecard](status/ARCHITECT.md). Run `npm run review:aac` and every new case in [the cross-checks](docs/aac-review/evidence/cross-checks.md). Use disposable profiles for destructive cases. Test a failed download, canceled PIN operation, fresh confirmed reset, restored recording and offline reopen across devices. Check that each deliberate selection produces exactly one audible message and the partner sees the current words.

Record hardware, browser, access method, outcome and remaining issues for each AAC item. Include physical iOS and Android, switch access, installed voices, fluent review and consented AAC-user feedback. Keep feel provisional until that feedback is available. Only Mike can accept a module below 9. Document any such decision separately. The content-loss and unintended-speech release hold still applies.

## Full AAC symbol redesign

**Scope approved by Mike** · Redesign all built-in communication imagery using AAC symbols. [Research, design brief and acceptance tasks](docs/aac-review/AAC_SYMBOL_REDESIGN.md) · [1,222-row inventory](docs/aac-review/symbol-inventory.csv)

Every built-in message and category gets a reviewed, meaning-specific AAC symbol. Use the same picture for that meaning in search, shortcuts, the board, sentence, First/Then and editor. Include board tabs, breadcrumbs, matching suggestions and category links. Give communication controls a consistent visual style while keeping them distinct from words, especially the Stop control and the message “Stop”. Keep typed text, personal photos, custom images, avatars, recordings, hidden tiles and every learned word location intact. Keep current pictures available and allow reversible trials.

The research supports matching a symbol system to the individual communicator and testing it at the size and layout they use. [ASHA’s guidance on symbol assessment](https://www.asha.org/practice-portal/professional-issues/augmentative-and-alternative-communication/) and [Light and colleagues’ review of display design](https://pmc.ncbi.nlm.nih.gov/articles/PMC6436972/) inform the checks. The plan compares established AAC pictograms with original, co-designed artwork. No library, license commitment, new default or final wording has been chosen.

**Sample direction and pilot approved by Mike on 18 December 2026** · [Six draft concepts](docs/aac-review/symbol-samples.html) · [Pilot sheet](docs/aac-review/pilot/index.html) · [Style guide and session tasks](docs/aac-review/pilot/README.md). The sixth review sprint implements Sprint 11 as an opt-in trial. Five sample concepts are in scope now. Drink remains in Sprint 12. Both Help buttons use the same drawing. No participant preferences have been recorded. Keep current pictures as the default and pause expansion until participants have compared the alternatives.

**Sprint 12 preparation** · The [261-position review list](docs/aac-review/sprint-12-review.csv) preserves every English and Spanish caption, spoken phrase, position and destination. It covers 222 messages and 39 category links across 13 boards. Compare 10 positions with pilot pictures and one with the Drink sample. Another 25 could share a drawing with a different entry in this batch. That leaves 225 distinct drawings to plan if all of those proposals work. Review the 52 positions flagged for same-board emoji overlap in context. No proposed match changes a board or counts as participant approval.

Coordinate the pilot with B7 and B11. Use B4, B6 and B8 to check dense layouts, stable positions and language switching. Keep the safety and release work independent. Sprint numbers below identify the added scope. Pilot feedback determines whether the following batches proceed or need revision.

| Sprint | Owner and scope | Exit evidence | Additional agent-hours |
| --- | --- | --- | ---: |
| 11 | AAC design and engineering · Pilot 24 priority slots from Home, Fast Phrases, Core, Repairs, Feelings, Body, Medical and Health. Establish the style guide, local asset resolver, credits and reversible pack switch. | Compare Help, No, Stop, I, You, Not, different meanings of Cold, physical and emotional hurt, Inhaler, Oxygen and breathing difficulty in place. Record child and partner preferences before expanding. | 40–60 |
| 12 | AAC design and language review · Finish the other 261 slots on the 13 English/Spanish pilot boards. Carry stable picture IDs through composition, editing and sharing. | All 285 pilot entries resolve offline. Ayuda keeps the Help picture. Labels, phrases, navigation paths and positions survive a language switch. Recheck with fluent speakers. | 64–104 |
| 13 | Vocabulary and education · Cover 340 entries for people, social phrases, questions, verbs, descriptors, time, numbers, school and routines. | Verify actions, pronouns, relationships and abstract concepts after partner modeling. Test one-word requests, refusal, a question and a repair. | 85–136 |
| 14 | Vocabulary and cultural review · Cover 258 remaining food and drink entries, including cuisine boards and beverage subcategories. | Review dishes and drink variants in context with families. Preserve locally preferred photos and words. Resolve visually similar neighbors and check category links. | 65–104 |
| 15 | AAC design and board engineering · Cover the final 339 entries for play, sports, music, animals, places, clothing, weather, travel, technology and nature. Finish navigation and control imagery. | Verify all 1,167 message slots and 55 category links. Review all 256 same-board emoji flags. Check My Words and custom content separately. No unmatched built-in ID or broken destination. | 85–136 |
| 16 | Release engineering and AAC review · Verify every pack, offline recovery, credits, personalization, rollback and access. | Test untouched, edited and imported profiles at 3–8 columns, 200% zoom, high contrast, screen reader and switch input. Record real-device and participant evidence, revisit confusable pairs and run the 1–10 skill on the release candidate. | 24–40 |

**Sizing assumption** · 363–580 additional agent-hours for engineering, curation and checks with substantial reuse of licensed or existing art. This is separate from the original 147-hour improvement plan. Re-estimate after the 24-slot pilot using actual curation time and the number of original drawings needed. Commissioned illustration, permissions, translation, device sessions and paid participant time are separate. The inventory is a work list. All artwork review states start as pending.

### Sprint 12 · Bilingual pictures

**In progress** · The [private comparison](README.md#compare-english-and-spanish-aac-pictures) and [Spanish instructions](TRANSLATING.md#spanish-aac-review) support review of the current catalog. The file shows the 24 trial positions first. The 261 remaining positions keep their current pictures. A possible match or sample is a question for reviewers. It never assigns a drawing to a communicator.

| Work | Owner and check | Agent-hours |
| --- | --- | ---: |
| P12.1 | Engineering · Keep each original catalog ID across display, search, shortcuts, messages, First/Then and editing. Preserve the two Help locations and honor edited words, recordings and images. Check all 285 references through share, repeat share and full merge. | 6–9 |
| P12.2 | Language tools · Compare the current English and Spanish text and imagery in a standalone file. Verify real board positions, category destinations, 48/96/128 px views, all worksheet links, both languages, touch, keyboard and offline use. | 5–8 |
| P12.3 | AAC design · After pilot feedback, review the 52 same-board emoji conflicts, 36 possible matches and unresolved images in context. Agree on meanings, usage rights and which entries need separate drawings. | 9–15 |
| P12.4 | AAC design and engineering · After review, finish and verify the 261 remaining positions. Check 285 pictures offline in context with fluent speakers and communication partners. Preserve a reversible trial, navigation, familiar layouts and personal content. Re-score on a new build. | 44–72 |

These estimates divide the existing 64–104 hours. Only P12.1 and P12.2 are in the current software review. Real device, access, voice, participant and distribution checks remain open.

#### Sprint 12 engineering checks

The [first candidate](docs/aac-review/evidence/bilingual-initial.md) kept 285 references through sharing and merging. The [independent review](docs/aac-review/1-10_bilingual-pictures.md) scored the picture handling 9.0 and the private comparison 8.4. Both fixes below are part of P12.2. They leave the board and its settings unchanged.

| Finding | Check on `2d399d7` | Agent-hours |
| --- | --- | ---: |
| BP1 · In short landscape views, resizing scrolled both pictures out of sight. | Put sizes beside the pictures and keep the pair visible after tap or Space. Check 48, 96 and 128 px at 422 × 195 and verify focus stays usable. | 1 |
| BP2 · Searching for a complete ID returned unrelated entries with the same prefix. | Find one entry for `default-1` or `default-54`. Offer to search the whole catalog if a filter hides it. Preserve ordinary bilingual search, including `frio` for Frío. | 0.5 |

**Recheck** · BP1 and BP2 passed. The [scorecard](status/ARCHITECT.md#sprint-12--bilingual-pictures) records 9 in each area for both modules, with Feel provisional. In a separate offline check at 320 × 568, each of the 285 IDs opened its own detail in both languages. All 128 related links per language opened the intended position. In a disposable database, sharing the 13 boards and sharing their copies again preserved 285 original references and 39 destinations on each pass. Shared text remains the sender’s saved text. Picture references do not translate it or opt the recipient into the trial.

**First comparisons** · Look up `default-745` (bottom / Trasero). Its [current image](src/data/arasaacIds.ts#L193) is a solid red square. Compare it with `default-746` (Bottom Hurts) before selecting meaningful distinct pictures. Compare Headache at `default-752` and `default-776` with Hurt at `default-761`. Keep the two identical Headache entries and both Toothache entries (`default-771` and `default-778`) in their learned positions. Keep the Drink sample (`default-54`) out of the app until review. Use IDs to cross-reference the zero-based worksheet with positions numbered from 1 in the comparison.

### Sprint 13 · Everyday vocabulary and education

**In progress** · 334 messages and six links on 19 boards. The 340 entries retain their original English wording and positions. The previous 285 bilingual entries remain separate. Stable picture references now cover 625 positions. Artwork stays at the existing 24-position trial. These estimates divide the 85–136 hours already in the plan.

| Work | Owner and exit check | Agent-hours |
| --- | --- | ---: |
| P13.1 | Engineering · Preserve references through language changes, Search, messages, First/Then, editing, sharing and merge. Check all six links and distinguish a request, refusal, question and repair. Respect photos, recordings, custom emoji and text-only choices. | 7–11 |
| P13.2 | Education and engineering · Build a silent [partner guide](README.md#practice-with-a-communication-partner) for the 340 entries. Compare the 67 positions that share an emoji with another meaning on the same board. Show the correct navigation path, button text, phrase and message word. | 6–10 |
| P13.3 | Communication partners and AAC design · After [pilot feedback](#community-and-device-checks), compare interpretations in context. Check speaker perspective, family terms, roles, time, counting, shapes, actions and routines. Include personal and culturally preferred images. | 14–24 |
| P13.4 | Design and engineering · Review picture proposals, usage rights and participant preferences. Cover each approved position, verify offline fallback and test again in place. Re-score on a new candidate before rollout. | 58–91 |

**EW1 · 1 agent-hour within P13.1** · The [initial review](docs/aac-review/1-10_education-words.md) scored the app flow 8.2 on `538d892`. Changing the emoji or choosing None for Bedtime Water kept the old picture on the board. Use the exact original entry to resolve bundled pictures. Save, reload, share, merge and reset the button. Confirm a personal choice survives and that blocking the original file leaves a usable fallback. Check Brush Teeth and Bath in First/Then without a remote request.

**Software verification** · The [candidate](docs/aac-review/evidence/education-candidate.md) passed lint, the production build and 126 tests. In a separate disposable database, both passes through sharing the 32 boards preserved the 625 references, captions, phrases, positions and 45 destinations. With network access disabled, all 340 guide details and 112 cross-links between similar pictures opened correctly in four layouts, including two with doubled root text. The [independent report](docs/aac-review/1-10_education-words.md) separates these software checks from recognition and usage with partners.

#### Partner practice

Use the [session protocol](docs/aac-review/AAC_SYMBOL_REDESIGN.md#participant-review-and-release). Let the communicator choose the topic, skip an example or stop. Keep their regular way to communicate available. Use your own board to model a message, then wait. Accept any method of responding. Honor refusal immediately.

| Example | What to try on the current board |
| --- | --- |
| A request | Search for Dance under Action Words. It says one word. A different Dance button says “Dance class”. |
| A refusal | Home → Social → Social Phrases. Compare No Thank You with Leave Me Alone. |
| A question | Home → Social → Questions. Ask Where Is It or What Is It in context. |
| A repair | Home → School → Do Not Understand. Try explaining differently. Help Me on Social Phrases asks for help. |
| Speaker, relationships, time and action | Try My Turn and Your Turn with different speakers. Compare Mom with Aunt, Yesterday with Tomorrow, and Clean under Describing Words with Clean under Action Words. |

Positions in the guide start at 1. Use Search for Colors & Shapes, Time Words, Describing Words, Action Words and Numbers, which have no default Home link or tab. A partner’s own board may have different links. Try the actual app to check voice output and access.

For voluntary observations, make a private copy of the [blank worksheet](docs/aac-review/partner-examples.csv). Use anonymous observations only. Record what was modeled, a spontaneous response or correction, any assistance and a later observation if offered. Keep the communicator’s own preferences separate from partner impressions. Leave untried examples pending. No responses, personal content or new artwork are stored in this project.

### Sprint 14 · Food and drinks

**Software reviewed, family review open.** The 258 entries span 15 boards reached through Food and Drinks. Together with the earlier groups, 883 of 1,222 positions now have stable picture references. The picture trial remains at 24 positions. The estimates below divide the existing 65–104 agent-hours.

| Work | Owner and exit check | Agent-hours |
| --- | --- | ---: |
| P14.1 | Engineering · Check 17 links, 258 slots, English search variants, saved words and images, recordings, message composition, First/Then, editing, sharing, import and cold offline use. | 8–13 |
| P14.2 | Education and engineering · Offer eight examples and all 258 entries in a [private, silent family guide](README.md#compare-food-and-drinks). Show repeated names with their board and compare emoji used as fallbacks. | 5–8 |
| P14.3 | Families and AAC design · Invite voluntary comparisons of dishes, drinks, utensils and family terms. Check whether the intended food or drink can be distinguished at actual size. Respect refusal, other ways to communicate and local preferences. | 12–20 |
| P14.4 | Design and engineering · After participant feedback, review samples, permissions and positions with families. Recheck approved symbols in the app, including fallback and offline use, before expanding the trial. | 40–63 |

**Approved words.** Untouched Chopsticks now says “Chopsticks, please”. Horchata, Agua Fresca, Green Tea, Bubble Tea, Chai Tea, Lassi and Mint Tea say “Drink” followed by the drink name. Original labels, message words and positions remain. Old built-in rows display the correction without rewriting storage. Saved personal overrides, including the old wording, take priority.

**Verification.** The [initial food review](docs/aac-review/1-10_food-choices.md) found split words in short captions. FC1 took a 1.5 agent-hour estimate within P14.1. The [recheck](docs/aac-review/1-10_food-choices-recheck.md) found none on the five default layouts. The [guide review](docs/aac-review/1-10_food-guide.md) also checked the single-word balance at seven and eight columns. FG1, a 0.25 agent-hour follow-up, now tests that a separator-only search returns no matches.

**Family session.** Start with a familiar meal if the communicator wants to participate. Compare Roti on two boards, Tacos and Enchiladas with the same emoji, or a fruit and its juice. Try the family's own words and preferred photos privately. Record the position ID, the intended difference, what the communicator indicated and what the partner inferred separately. Leave skipped examples open. Of 258 positions, 98 share a fallback emoji with a different label on the same board and 27 use one of 13 names repeated across boards. These are prompts for discussion. The guide records nothing.

## I-001 · Local release review

**Dependency follow-up completed in I-002. Human review remains open.** The production PIN fix is in the local candidate's history. Mike approved the device fallback and bilingual notices, replacement voices matched to the current language, the final PIN-change warning after backup verification, Enter PIN after Cancel, and one-tap message reading during speech while Stop stays immediate. A saved voice is kept until explicitly replaced. Its return takes effect on the next matching request. Kokoro failures retain their existing retry behavior.

| Item | Required change and check | Estimate in agent-hours |
| --- | --- | ---: |
| RV1 | [Voice review](docs/aac-review/1-10_release-voice.md) · Show missing voice and replacement picker in English and Spanish. Test empty inventory, returning choice, other-device restore, Cancel and a confirmed preview. | 2.5 |
| RV2 | Give keyboard users the same immediate draft reading as touch. Verify short and overflowing messages, repeats, delayed activation and Stop in the [recheck](docs/aac-review/1-10_release-voice-recheck.md). | 2 |
| RD1 | [Dialog review](docs/aac-review/1-10_release-dialogs.md) · Keep a 46 px retry target and remove the decorative lock on short displays. Verify no inherited PIN digits or errors. | 0.5 |
| RD2 | Show the full PIN and draft consequences above the final action. Check Spanish, long filenames, high contrast and canceled PIN at 422 × 195 in the [recheck](docs/aac-review/1-10_release-dialogs-recheck.md). | 1 |
| I-001.4 | Release engineering · Resolve the remaining high findings in the dependency tree, check the impact of any breaking upgrade separately and rerun the production audit and the complete gate. No forced upgrade or audit exception approved. | 3–6 |

**Release sequence.** Keep the current line first. Retain only credited sources and required inputs from the review folder when assembling a single public commit. Test the workflow on a branch with deployment disabled. Require review of the audit, device results, live upgrade and rollback before approval. The nonprofit and optional donations wording remains.

**Separate sprint after this release.** Review and port the remaining work from `neon-review` independently. Cover Profile and image search PIN protection, attempt limits and per-device salt, switch scanning, route and dialog code splitting, accessible replacements for browser prompts, a bounded worker audio cache and a start watchdog for slow Kokoro loads. Verify each feature independently before inclusion.

## I-002 · Dependency and Android voice follow-up

**Local checks.** The approved overrides resolve `tar` 8.1.10 and `sharp` 0.35.6 on a clean install. The high and critical production audit passes. Three moderate findings remain in `glob`, `minimatch` and `i18next`. Keep i18next on 25 for this release and review the breaking upgrade separately. All 23 pilot pictures and all 78 adult WebP files regenerated byte for byte. No extra artwork or review evidence is required in the public release.

**Device speech.** Treat underscore and hyphen separators alike when matching a voice to the language of the message. Keep the saved URI through a temporary fallback. The [Android voice recheck](docs/aac-review/1-10_android-voice.md) covers English and Spanish selection, loss, fallback and return. Physical speech and device behavior remain open.

| Next check | Owner and acceptance evidence |
| --- | --- |
| Galaxy | Device review · Confirm the saved voice audibly speaks, the replacement picker offers the appropriate language, fallback speaks and the original returns. Include TalkBack. |
| Next Android build | Android engineering · Run `npx cap sync` with tar 8 in the Android build environment and verify the web assets and plugins sync correctly. No Android build or sync was run for I-002. |
| GitHub dry run | Release engineering · Recheck the filtered candidate. Watch the 10-second worker-control wait during offline restore. The earlier timeout was intermittent. The test remains unchanged. |
| Follow-up dependencies | Engineering · Reassess the three remaining moderate findings and test translation compatibility before a major i18next upgrade. |

## I-003 and I-004 · Ocean on first use and website speech

The two editor checks now wait for the name and phrase fields as in the deployed version `58c9a7e`. The release comparison includes the same 30 source inputs under `docs/aac-review`.

**First paint.** Read the saved appearance before showing the board. New installs and older profiles with no preference see Ocean. People who chose Classic or Ocean keep that choice online and offline. Only people moving from the old default get a dismissible explanation of Settings → Display → Classic. The notice leaves speech and composition available. No words move between boards and no optional pictures or fixed words turn on automatically.

**OD1 · 1.5 agent-hours · Board.** The [first review](docs/aac-review/1-10_ocean-default.md) found that closing the app while another tab held a database write could bring the notice back. Wait for the dismissal to save before it disappears. If storage rejects the write, allow dismissal for this session. Verify both phone orientations with another tab holding a transaction, immediate close and offline reopen. The [recheck](docs/aac-review/1-10_ocean-default-recheck.md) records the outcome.

**Public information.** The [homepage board](landing/board.png) and [social image](landing/share.png) show the real Ocean board. The [independent website review](docs/aac-review/1-10_website-voices-images.md) covers those images and the English and Spanish device voice explanation. Correcting the guide needs separate approval. Website AI voice support remains research only.

## I-005 and I-006 · Opening tiles and choosing a device voice

**Editor and startup.** The [independent review](docs/aac-review/1-10_editor-startup.md) covers the selected tile on its first frame, focus and unsaved edits when board choices arrive. The deployed Apple Juice wait remains. A rejected setup write leaves the board usable in the current session. Delayed settings show a neutral loading message after half a second until the saved look is known.

**Device voices.** [Review the voice list](docs/aac-review/1-10_device-voice-list.md) with empty, single and long lists. Check that a sample leaves the saved selection alone. Keep the previous automatic recommendation, refresh the device list while Settings is open and preserve a missing choice until an explicit replacement. Confirm actual voice identity and offline behavior separately on Galaxy Chrome, Samsung Internet and iPad. Include TalkBack, VoiceOver and fluent Spanish review.

**DV1 · 2 agent-hours · Voice selection.** The [first independent review](docs/aac-review/1-10_device-voice-list.md) scored Ease, Feel and Requirements at 8. A failed sample in a long list gave no visible recovery near the selected row. Keep Retry beside the failed preview and return focus to that sample after keyboard retry. Test the last of 40 voices across both languages and all five layouts. Keep the saved voice unchanged when a preview fails or disappears. [Recheck evidence](docs/aac-review/1-10_device-voice-list-recheck.md).

**Private AI voice study.** In a local single-threaded desktop test, the first three-word request needed 5.44 seconds to start after model readiness. Both CPU-limited simulations timed out before first audio. Keep AI downloads off on the website. A private trial with real isolation headers needs Mike’s decision. Estimate 6–9 agent-hours for feasibility or 22–34 total if that succeeds and a release candidate is requested. The public guide needs a separate approved rewrite.

## Sprint 17 · Refresh the public homepage · 24 agent-hours

This independent web sprint covers [freevoiceaac.app](https://freevoiceaac.app/) in `public/index.html`. Schedule it independently of the art batches. Preserve the direct [communication board](https://freevoiceaac.app/app/) URL, installed app, stored profiles and offline scope. The [independent 1–10 baseline](docs/aac-review/1-10_landing.md) scored **5.8/10**, with Requirements lowest at 4. Five links worked. The landscape launch action started below the fold and the preview looked interactive.

| Review ID | Owner | Change and exit check | Agent-hours |
| --- | --- | --- | ---: |
| L2 | Web content | Verify claims on the released app. Distinguish translated menus, vocabulary and speech. Check Spanish Help, the picker, fixed words, editing and PIN defaults. Omit changing counts unless verified. | 4 |
| L3 | Web and privacy | Explain local storage, backup contents, the saved app link and how to test a chosen voice offline. Host fonts locally. Reopen the installed board offline and check missing-voice guidance and network requests. | 4 |
| L5 | Web and release | Lead with browser access. Keep installation optional. Fix duplicated steps and point Android users to the versioned release. Verify the link and actual download size before publication. | 2 |
| L6 | Web content | Avoid the [price confusion readers reported](https://www.reddit.com/r/SpicyAutism/comments/1s6h31q/comment/od5edqf/). Keep the story brief. Remove competitor prices and clinical or insurance promises. Describe the nonprofit project, MIT-licensed code and optional donations. Link sources beside retained figures. | 2 |
| L4 | Design | Replace inert controls and mock boards with a real release screenshot using synthetic content, alternative text and a social preview. Only actual actions receive focus or pointer styling. | 3 |
| L8 | Web engineering | Report successful copying only on success. Test denial, unavailable clipboard, failed fallback and manual selection. Announce the result and verify the copied app link without sending it. | 2 |
| L1 | Design | Explain picture-based communication in one line, state that every feature is free before mentioning optional donations, then put Open FreeVoice and first-use help before the story. The entire primary action must be visible and first in keyboard order at all five test sizes. | 4 |
| L7 | Accessibility | Meet 4.5:1 contrast for action text, respect reduced motion, keep content readable without reveal scripts and move focus to the story heading. Verify keyboard navigation, zoom and touch. | 3 |

**Decision 7 · 19 December 2026** · Mike approved the illustrated opening and copy for L1–L6 and L8. “Your words. Your voice.” introduces “Tap pictures or type a message and hear it spoken. Every feature is free.” Keep Open FreeVoice first, then first-use steps and the [released board](landing/board.png). Explain the nonprofit project, MIT-licensed code, optional donations, data storage, backups, offline speech, language limits and optional Android download. The copy action shares only the app address. L7 follows existing access requirements.

**Independent findings on `6a8bda8`** · Follow-up work from the [homepage review](docs/aac-review/1-10_homepage.md) adds 1.5 agent-hours to the original estimate.

| ID | Change and exit check | Agent-hours | Status |
| --- | --- | ---: | --- |
| L9 | Check the actual voice controls. Remove instructions to select a voice that the released app does not offer. Try the equivalent control online and offline. | 0.5 | Voice guidance pending |
| L10 | Keep the selected link, button and response visible after keyboard copy. Test success and denial with Tab and Space at 422 × 195. | 0.5 | Passed on `09fe784` |
| L11 | Wrap the header before enlarged text overlaps the logo or moves Open offscreen. Check 200% text separately from page zoom, including 768 × 1024. | 0.5 | Passed on `09fe784` |

**Verification on `09fe784`** · Lint, build and all 116 automated tests passed. The reviewer checked ordinary and doubled text at eight viewport sizes. All 16 launches reached Help once. On the shortest screen, keyboard copy left the link, button and full status together in view. L9 is open because the public browser offers Test Voice and lacks a general voice picker.

**Review checkpoint** · [Released app and link checks](docs/aac-review/evidence/homepage-release.md) · [Automated evidence](docs/aac-review/evidence/homepage-candidate.md) · [Independent review](docs/aac-review/1-10_homepage.md). Keep publication separate from design approval. Repeat the release checks after changes to the app, hosting or Android package.

## Sprint 18 · Adult avatars

**Goal** · Adults who use FreeVoice can choose a portrait that looks like them, keep a familiar character or use no avatar. In the [launch discussion](https://www.reddit.com/r/SpicyAutism/comments/1s6h31q/comment/19rly7c36ftfk/), an adult described using FreeVoice for their own communication. Mike requested grown-up avatars. This sprint makes the [adult character set](MASTER_PLAN.md#adult-character-set) actionable. It can run independently of the adult vocabulary boards and the 1,222 AAC positions.

**Starting point** · Before Sprint 18 the [manifest](public/characters/manifest.json) had 27 choices. The [picker](src/components/CharacterPicker/CharacterPicker.tsx) filtered by Boy, Girl, Neutral and skin tone. The [avatar fallback](src/components/Avatar/Avatar.tsx) used a child for unknown IDs. The [board renderer](src/components/SymbolCard/SymbolCard.tsx) currently keeps Feelings pictures independent of the avatar. Preserve that behavior.

| ID | Owner and work | Acceptance check | Agent-hours |
| --- | --- | --- | ---: |
| A1 | Design · Prepare three sample portraits spanning young adulthood, middle age and older adulthood. Match the existing illustration style with adult proportions, hairlines and clothing. Vary skin tone, hair texture, gender presentation and accessories such as glasses or hearing aids. | Show samples in the message bar (40 px), First/Then (48 px), picker and Settings (80 px), and Profile (120 px). Ask adult AAC users which look adult and which choices are missing. Review the direction with Mike before expanding the set. | 6–10 |
| A2 | Artwork · Produce the first approved portraits, stable IDs, offline fallbacks and source credits. Include the 24 expression states per character in the master plan. | For a three-person set, check three portraits and 72 expression images at small sizes. Verify face identity, legibility and missing assets. Keep expression art separate from the active vocabulary. Estimate again if the set changes. | 18–30 |
| A3 | App and translation · Add an adult option in onboarding, Settings and My Profile. Use age-appropriate filters, include neutral presentation and keep skin tone independent. Make English and Spanish labels accessible. | Reach adults without first choosing Boy or Girl. Select, change, remove or skip. Start talking and No avatar remain available. Never require a birth date or infer age from profile data. | 6–8 |
| A4 | App and storage · Apply the chosen portrait in the message bar, First/Then, Settings and Profile. Preserve old IDs through upgrades and full backup restores. | Restore a child, an adult and a no-avatar profile. Reopen offline and force a missing portrait. Use a neutral or matching adult fallback. Changing a portrait must leave voice, words, drafts, positions, personal media, picture preferences and PIN settings intact. | 5–7 |
| A5 | Review · Check the picker and identity displays with adult AAC users, Mike on iPad and Samsung Galaxy, and the Spanish reviewer. Run the independent 1–10 review on a named build. | Check five standard layouts, zoom, high contrast, keyboard, touch, switch access and screen readers. Verify no clipped filters or nested scrolling. Score design, ease, look, provisional feel and requirements. Record untested methods separately. | 5–7 |

**Planning estimate** · 40–62 agent-hours for a three-person first set, separate from Sprints 11–17. The approved set includes three adults. Allowing portraits to change Feelings tiles would be a separate opt-in decision.

### Adult portrait samples

[Compare both styles](docs/aac-review/design/adults/comparison.png) · [Try the sizes and screens](docs/aac-review/design/adults/index.html) · [Review guide and invitation](docs/aac-review/design/adults/README.md) · [Source images and prompts](docs/aac-review/design/adults/prompts.md) · [Independent review](docs/aac-review/1-10_adult-samples.md)

**A1 · 18 December 2026** · The original comparison shows Ren, Marcus and Elena in two styles. Simple keeps the eyes and smiles distinct at 40 px. Detailed makes age cues clearer at larger sizes. Ask how old Ren looks in the smallest Simple portrait without prompting with the intended age. The gallery switches between English and Spanish, Classic and Ocean, and five sets of app screenshots. It also lets reviewers compare the same portraits at 40, 48, 80 and 120 px. The screenshots preserve the actual 82 px Settings and 124 px Profile images.

**A1a · Fixed** · The gallery lost the selected comparison after opening a full-size image. Restore language, style, size, appearance, screen and keyboard focus on Back. Check a portrait, a screen capture and the full sheet. The [initial review](docs/aac-review/1-10_adult-samples.md) estimated 1–2 agent-hours for this fix. No change to application rules or wording.

**A1b · Fixed** · Back, Forward and Back again could leave the size selector at 48 px with a much larger portrait. Keep the current comparison in the browser history entry and refresh it on control changes. Verify both languages and all three types of link after the second return. The [second review](docs/aac-review/1-10_adult-samples.md) estimated 0.5–1 agent-hour.

**Gallery review** · The independent score on `2e7563b` reached 9 in all five areas, with Feel provisional. All 90 history checks passed. The score covers the comparison gallery only.

**A2 approved · 18 December 2026** · Mike chose **Simple** for Ren, Marcus and Elena. Invite adult AAC users to identify the portraits they would choose, if any, and what is missing. No responses to these samples have been recorded. The 27 existing characters and Feelings tiles are unchanged. The first set includes 24 expressions per person. Keep these images separate from the active vocabulary.

### Integrated adult avatars

[See all 72 expressions](docs/aac-review/design/adults/expressions.png) · [Production files and credits](public/characters/README.md) · [Independent review](docs/aac-review/1-10_adult-avatars.md)

**A2 · Artwork** · The 27 existing IDs and their order remain unchanged. Ren is `char_028`, adult Marcus is `char_029` and Elena is `char_030`. Child Marcus remains `char_011`. Each new character has the approved Simple portrait, a smaller offline copy and 24 separate expression files. The app downloads full portraits on demand. The expression files stay outside the offline installation and the active vocabulary.

**A3 · Selection** · In setup, Settings or My Profile, choose **Adults** or **Adultos**. The three adult portraits appear together. The Neutral filter also includes Ren. The skin tone filter stays independent. Clear filters returns to all 30 choices. No avatar, Start talking and the original child choices remain available. The app never asks for age to show an avatar.

**A4 · Recovery** · Changing portraits keeps the version-0 selection format. A failed save keeps the prior selection. Full backup checks restored child Marcus, adult Marcus and no avatar to fresh profiles. An offline first visit to the picker displayed three matching 112 px portraits and retained the selection on relaunch. Unknown IDs use a neutral image. The draft, Feelings tiles, picture preferences and Settings PIN remained in place.

**A5a · High contrast fixed** · The [initial review](docs/aac-review/1-10_adult-avatars.md) on `8ab0931` found that gold names on white cards and white checks on gold were hard to read in Ocean. Use the theme’s background for cards and checkmarks. Repeat the three picker entry points in both languages at all five sizes and check selected and unselected controls. Estimate 1–2 agent-hours. No rule or wording change.

**Independent recheck** · On `e489d9d` all five areas reached 9, with Feel provisional. The 60 High Contrast checks covered all three entry points in English and Spanish, Classic and Ocean, across the five standard layouts.

**Automated checks** · Build and lint passed on `review/aac-adult-contrast-20261218` at `e489d9d`. All 109 tests passed, including [keyboard, touch, missing image and contrast checks](tests/touch.test.mjs) and [offline restore and image checks](tests/recovery.test.mjs). The 72 distinct WebP expressions total 2,525,892 bytes. Each has a transparent margin. All three fallback images are in the service worker cache.

**Field review remains open.** Invite adult AAC users to try the portraits. Review English and Spanish with the contributor. Mike will check iPad and Samsung Galaxy. Record real touch, switch and screen reader observations separately from emulation. Release and community posting are separate decisions.

## Sprint 19 · App design review

**Approved direction · 18 December 2026** · Mike approved the board redesign shown in the five comparisons. The first implementation covers the communication board and the choice under Settings → Display → Board appearance. Choose **Ocean** for the redesign or **Classic** for the familiar board. The first rollout used Classic by default. On 19 December Mike chose Ocean for every profile without a saved choice. This setting is independent of the picture pilot, high contrast, word positions, speech and avatars. Keep the existing selection if a save fails. A full backup includes the setting. Restoring an older profile without it now uses Ocean.

The approval covers the visual direction. Adult artwork, wider app screens and the public site have separate work and review. Keep user observations, Spanish review, physical-device checks and the final release decision open.

Run the design review before expanding the app styling across Sprints 12–18. Sprint 17 covers the separate public website. This sprint covers the communication app. Test the proposed design with people who use the board every day, including adults, and with partners who support children. Keep the familiar design available. Choosing an avatar must never change the interface automatically.

**First comparison** · [Switch between Classic and Ocean](docs/aac-review/design/index.html) or open the [tablet](docs/aac-review/design/tablet-concept.png), [phone](docs/aac-review/design/phone-concept.png), [Spanish](docs/aac-review/design/spanish-concept.png), [landscape](docs/aac-review/design/landscape-concept.png) and [Medical](docs/aac-review/design/medical-concept.png) previews. Both views use the same picture preference, content and app build. A navy message area groups speech actions, a mint Speak button remains easy to find, and simple line icons separate commands from vocabulary. Mixed-case labels use more of the available space. A circled arrow marks a category. These screenshots preserve the approved study. Compare the working implementation separately.

| ID | Work and decision | Evidence for completion | Agent-hours |
| --- | --- | --- | ---: |
| D1 | Review hierarchy with AAC users. Compare the message strip, speech controls, categories, suggestions, fixed words and tabs. Ask which version they prefer and why. | Find Help, request a break, correct a word and speak. Observe unexpected activations, corrections, lost place and preferences. Keep the existing layout and settings as the starting point. | 4–6 |
| D2 | Prototype an optional appearance in the app. Define shared type, spacing, color, focus, pressed and disabled states. Retain the current high-contrast, pastel, label-size, placement and category color options. | Compare positions and text at 3–8 columns, long names, hidden tiles, personal photos, offline pictures, RTL, English and Spanish. Check contrast, target size, wrapping and enlarged text. Preserve Back, speaking Stop and the separate word Stop. | 8–12 |
| D3 | Apply the reviewed design to Search, First/Then, typing, partner view, setup, adult and child avatar selection, Settings, Profile and editing. Make Retry and data-loss warnings unambiguous. | Complete a first message without setup, repair an error, preview a board link, back up a disposable profile and return to the same message. Confirm no false success cues, blocked exits or lost edits. | 8–14 |
| D4 | Check with Mike on iPad and Galaxy and with the Spanish contributor. Repeat the independent 1–10 review of each changed module on a named build. | Record side-by-side examples, keyboard and touch, 200% zoom, screen readers and switch access. Keep feel provisional until user feedback. Every area needs 9 or an explicit exception from Mike. | 5–8 |

**Estimate** · 25–40 agent-hours for the app design work, excluding artwork and user sessions. The original [capture script](docs/aac-review/design/capture.mjs) applies [the proposed styles](docs/aac-review/design/board.css) only in a disposable Chromium tab. Against the local Sprint 11 build, all 455 measured button rectangles and labels matched across seven comparisons at six viewport sizes. The comparisons include Home at 390 × 844, 844 × 390, 422 × 195, 1024 × 768 and 1366 × 768, Medical at 390 × 844 and Spanish Home at 768 × 1024. This checks positions and control labels in the tested states. It does not measure ease of use or recognition. The design study does not alter the running app or carry a release score.

### Ocean board implementation

**D2 software review passed** · [Independent 1–10 report](docs/aac-review/1-10_ocean-board.md) · [Automated results](docs/aac-review/evidence/ocean-candidate.md) · [Display choices](docs/aac-review/evidence/ocean-board/chooser390.png) · [Working board](docs/aac-review/evidence/ocean-board/study1024.png)

The board and chooser on `1e31842` earned 9 in each area, with Feel provisional. The working version keeps longer captions at the familiar size where larger type could shift a row. Dense grids may wrap words. The Home breadcrumb gains a house icon and extra width. The [automated comparisons](tests/touch.test.mjs) cover switching both ways, including the message and the 455 measured controls from the study.

| Follow-up from the first review | Work and verification | Estimate |
| --- | --- | ---: |
| D2a · Save failure | Completed. Fit both choices and the full error at 422 × 195, keep the saved choice and retry. | 0.5–1 hour |
| D2b · Keyboard visibility | Completed. Check white focus on dark navigation controls and dark focus on the selected yellow control in High Contrast. | 0.5–1 hour |

D1 feedback and D4 [physical testing](docs/aac-review/community/device-checks.md) and [Spanish review](TRANSLATING.md#spanish-aac-review) remain open. The public site and the larger picture collection have separate approvals.

### Ocean screens and recovery

[Compare eight Classic and Ocean screens](docs/aac-review/design/screens.html) · [Scorecard](status/ARCHITECT.md#sprint-19--ocean-screens-and-recovery) · [Latest test record](docs/aac-review/evidence/ocean-confirm-candidate.md)

**Local review only** · The first D3 candidate was `288813c`. The independent recheck of `20a840b` passed ten of eleven modules. The [Backup and Replace all recheck](docs/aac-review/1-10_ocean-confirm.md) brought the last module to 9 in every area on `194851d` and confirmed that score on `5780cf7`. Keep the current design optional. Ocean adds Settings shortcuts, a clearer distinction between button name and spoken phrase, and coordinated visuals across communication tools, setup, Profile, editing and data dialogs. Start talking still bypasses setup. Reopen Personalize FreeVoice in Settings to see Ocean during setup. The first ten reviews predate the [Sprint 18 adult portraits](#integrated-adult-avatars). The new picker has its own score.

The estimates below break down the design and verification work above. They exclude device and participant sessions.

| Item and owner | Change and verification | Agent-hours | Result |
| --- | --- | ---: | --- |
| [OE3 · Backup](docs/aac-review/1-10_ocean-confirm.md) | Show “This will clear the current message and typed draft.” or “Se borrarán el mensaje actual y el borrador escrito.” after safety copy verification. Try a 213-character filename at 422 × 195. Check retention on Cancel and clearing after confirmed replacement. | 1 | Passed on `223495e` |
| [OE4 · PIN language](docs/aac-review/1-10_ocean-confirm.md) | Show “Se requiere el PIN” and “Introduce tu PIN para confirmar esta acción.” for protected actions in Spanish. Check visible and accessible text, Escape, touch and keyboard. Keep the English wording. | 0.5 | Passed on `194851d` |
| [OE5 · PIN contrast](docs/aac-review/1-10_ocean-confirm.md) | Fix white instructions on a white panel in Ocean High Contrast. Check the title, instructions, focus ring, empty and filled circles, keypad and wrong PIN error in portrait and compact landscape. | 0.75 | Passed on `194851d` |
| [OE6 · Classic PIN circles](docs/aac-review/1-10_ocean-confirm.md) | Darken empty circles against white. Measure translucent outlines and labels against their actual backgrounds. Check keyboard entry, Backspace and the four empty circles after a wrong PIN. | 0.5 | Passed on `5780cf7` |
| [C17 · Personalization](docs/aac-review/1-10_ocean-caregiver.md) | Wait for name storage before finishing. Reject a write, check the retained name and unsaved exit, then retry and reload. | 2 | Passed |
| [C20 · Avatar selection](docs/aac-review/1-10_ocean-caregiver.md) | Save before updating the portrait. Reject selection and removal from setup, Settings and Profile. Check the previous choice, recovery and reload. | 2–3 | Passed |
| [OE2 · Backup](docs/aac-review/1-10_ocean-editing.md) | Start each step at its heading, show verification failures, and keep Cancel accessible with a 213-character filename. | 1.5 | Passed |
| [OE1 · Editor](docs/aac-review/1-10_ocean-editing.md) | Reveal errors after an invalid recording and a refused Enter save. Retry with unchanged edits. | 1.5 | Passed |
| [OC1 · Speech recovery](docs/aac-review/1-10_ocean-communication.md) | Show both recovery actions above the tabs before a second input at high zoom. Check Type, Search and First/Then failures. | 0.75 | Passed |
| [OC3 · Partner message](docs/aac-review/1-10_ocean-communication.md) | Reopen long messages at the start after a partner scrolls to the end. Check an edited opening. | 0.5 | Passed |
| [C18 · Profile](docs/aac-review/1-10_ocean-caregiver.md) | Keep the entire unsaved exit visible with a focused invalid email in Spanish at 422 × 195. | 1 | Passed |
| [C19 · Settings](docs/aac-review/1-10_ocean-caregiver.md) | Check the current section for PIN Lock and About at the same scroll limit using pointer and Enter. | 1 | Passed |
| [OC2 · Keyboard focus](docs/aac-review/1-10_ocean-communication.md) | Tab to Retry on red, then Type and dismiss on black. Check the white inset ring. | 0.5 | Passed |

**Earlier verification** · Lint, production build and [104 automated tests](docs/aac-review/evidence/ocean-screens-candidate.md) passed on `20a840b`. The first run measured an Inhaler tile mid-animation. The [geometry check](tests/touch.test.mjs) now waits for the pulse to finish before comparing the same rectangles with exact equality. A separate local update from `1e31842` retained the typed message, Ocean and the picture trial. Reopening offline reached Ocean Settings in a disposable Chromium profile. The [comparison script](docs/aac-review/design/screens.mjs) captures both real appearances using synthetic data.

**Final review** · Lint, the production build and [110 automated tests](docs/aac-review/evidence/ocean-confirm-candidate.md) passed. [All 30 emulated recovery checks](docs/aac-review/1-10_ocean-confirm.md) passed on `5780cf7`. The reviewer tested five layouts in English and Spanish with Classic, Ocean and Ocean High Contrast. Empty Classic PIN circles rose from 1.32∶1 to 5.74∶1 contrast against white.

**Local update** · Two disposable Chromium profiles tested the updates from `223495e` to `194851d` and from `194851d` to `5780cf7`. Both kept the selected word “Yes”, the draft “later please”, Ocean and the Elena avatar. Both reopened offline and reached the verified warning. Cancel left each profile intact.

**Decision 3 · 19 December 2026** · Mike approved both warning lines and the Spanish PIN prompt. Mike kept the existing board link preview. Retain the board name, tile and media counts, warning about hidden and personal content, and Cancel with Share, Copy link or Import as appropriate. The [existing sharing review](docs/aac-review/1-10_ocean-editing.md) scored 9 in all five areas. No board link behavior changed.

**Still open** · Keep Feel provisional until the [community review](docs/aac-review/community/README.md) records direct feedback. Complete the device checklist, including real speech, installed mode, keyboard, switch access and screen readers, plus fluent review of Spanish controls and speech. No public deployment or Reddit post is part of this review.
