---
name: freevoice-aac-review
description: Run FreeVoice’s AAC 1–10 review on a local web release candidate. Use for board, speech, language, access, upgrade, or backup acceptance checks and release evidence.
---

Find the checkout containing AAC_SPRINT_PLAN.md, package.json and tests/touch.test.mjs. Record branch, revision and dirty state so results stay with that candidate. Use synthetic vocabulary and disposable profiles. Keep family names, messages, photos and audio out of test logs.

Run `npm run review:aac` from that checkout. It lints, builds the production web app and runs the migration, backup, speech, vocabulary, touch and recovery checks. The browser suites serve dist/app locally. They need Playwright Chromium or PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH pointing to a compatible browser. Use the lockfile and the repo's Playwright version for setup. If a check fails, isolate it with its test script, rebuild after source changes and repeat the full review. Avoid testing stale dist files.

Open the new Markdown file in `review-results/` for that run. It includes the revision, source state, bundle hash, browser, automated results and a blank observation log. A failure or incomplete suite stops the build. CI keeps successful records in the separate `aac-review` artifact. Do not publish this file with the site. Keep the release hold until every applicable check has human evidence. If reviewing a Git archive outside a checkout, set `AAC_ARCHIVE_BRANCH` and `AAC_ARCHIVE_REVISION` from the verified source before running the command.

Review the ten items below against the candidate. Record automated evidence separately from observed device results. Follow the detailed tasks and release criteria in AAC_SPRINT_PLAN.md.

1. Upgrade an older populated profile twice. Compare stable IDs, order, hidden words, edits, settings, pictures and recording bytes.
2. Try cancel, swipe, preview, confirmation, configured hold, keyboard and switch input. A completed selection adds exactly one intended word. Preview adds none.
3. Restore the backup in a clean profile and restart offline. Check a personal recording, a photo and a built-in edit.
4. With a consenting AAC reviewer, compare original and optional Health and Medical pictures at the person's actual tile size. Include breathing, inhaler, oxygen, fever and cold. Confirm switching back preserves positions.
5. Turn on fixed words. Compose, correct, change suggestions and relaunch. Compare the same slots.
6. Find Ayuda, listen for Necesito ayuda and change languages. Check sentence words, preview, predictions, accessible names and English fallback. Have a fluent reviewer assess wording and voice.
7. Start talking from a fresh launch without typing a name or selecting an avatar. Reach Help and reopen personalization from Settings.
8. At 844 × 390 and 200% zoom, select a visible tile, inspect the sentence, correct and speak it. Check keyboard focus, VoiceOver on iOS and TalkBack on Android.
9. Disable speech, retry, show the message and stop playback. Listen to both synthesized and recorded output on the intended device. The automated speech double only checks requests.
10. Report the candidate, device/browser, access method, tests run, outcome and open issues for each item. Mark unavailable human or device checks pending. Hold a candidate for vocabulary loss or unintended speech. This review does not publish a build.
