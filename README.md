# FreeVoice AAC

**Free, open-source communication app for children and adults who use AAC.**

FreeVoice is a nonprofit project. Every feature is free forever, with no subscription, account, ads or data collection. Donations are optional and never change what you can use.

[Open FreeVoice](https://freevoiceaac.app/app/)

---

## If this helps your family, please star the repo so other families can find it

Every star helps FreeVoice appear in GitHub search results. Many parents of nonverbal children search GitHub for free AAC alternatives. Your star is how they find us.

[![GitHub stars](https://img.shields.io/github/stars/Chuea81/freevoice-aac?style=social)](https://github.com/Chuea81/freevoice-aac)

---

## What is FreeVoice?

FreeVoice is a symbol-based AAC (Augmentative and Alternative Communication) app that runs entirely in the browser. It's designed for nonverbal and minimally verbal children, but works for anyone who communicates with symbols.

- **Picture boards** for everyday words, feelings, food, play, school and more
- **AI voices** via Kokoro TTS — natural, warm, human-sounding speech running 100% on-device
- **Offline access** — open the app online first, then check your chosen voice and saved board offline on the device you use
- **Installable PWA** — add to home screen on iPad, Android, Chromebook, or any device
- **Zero cost** — no subscription, no in-app purchases, no locked features, no account required
- **Zero tracking** — no analytics, no data collection, no cookies, no ads

## Why?

Commercial AAC apps cost $100-$400/year. Communication is a human right, not a subscription service.

FreeVoice was built by a parent of a nonverbal child.

## Quick Start

Open [freevoiceaac.app/app/](https://freevoiceaac.app/app/) on any device with a browser. That's it.

For the best experience on iPad: tap Share > Add to Home Screen.

## Tech Stack

- React 19 + TypeScript + Vite
- Zustand (state management)
- Dexie / IndexedDB (local database)
- Kokoro TTS (on-device AI voice synthesis)
- ARASAAC symbols (CC BY-NC-SA 4.0)
- PWA with Workbox (offline support)

## Development

```bash
npm install
npm run dev          # Start dev server at localhost:5174
npm run build        # Production build
npm run type-check   # TypeScript check
npm run lint         # ESLint
```

### Compare English and Spanish AAC pictures

Run `npm run review:pictures` after installing dependencies. Open `review-results/bilingual/index.html` directly in a browser. The file works offline and contains the built-in entries and pictures. It has no access to a communicator’s profile and saves no feedback. Keep it for private review while [image permissions](public/symbols/pilot-v1/CREDITS.md) are pending.

Start with **Picture trial**. Choose **All entries** to see all 285 positions. Search for a word in either language or an ID such as `default-19`. Open an entry to compare the button, speech text, message word or category destination. Check actual speech in the app with the [Spanish review guide](TRANSLATING.md#spanish-aac-review). Run `npm run test:vocabulary` to check the catalog and the offline comparison.

### Practice with a communication partner

Run `npm run review:partners` and open `review-results/partners/index.html` in a browser. The private file works offline. **Practice together** has eight examples. **All 340 entries** lists the English buttons from 19 boards. Choose **Shared emoji** to compare buttons such as Mom and Aunt that use the same picture. Open an entry to see the original path, position, spoken phrase and message text. A category shows the board it opens.

The guide stays silent and saves no responses. Model an example on your own board and let your partner decide how to respond. See the [session notes and blank worksheet](AAC_SPRINT_PLAN.md#partner-practice) for voluntary comparisons. The guide and the bilingual comparison remain outside the installed app.

### Compare food and drinks

Run `npm run review:food` and open `review-results/food/index.html` offline. Explore eight family examples and 258 English entries across 15 boards. Try searching for “phở” or “mac & cheese”. Open Roti to compare the two boards where it appears. **Shared emoji** includes fallback pictures. A familiar photo or a different word may work better for your family. The guide saves no responses.

### Preview the public homepage

After `npm run build`, use `npm run preview -- --base / --outDir dist`. Open the printed root URL for the website and `/app/` for the communication board. Run `npm run test:review` on the built files to check both paths.

Edit [the homepage](public/index.html) and [its assets](landing/) together. The build copies local Nunito fonts and their license alongside the page assets, outside the board’s offline cache. To refresh the social preview, run `node scripts/generate-landing-preview.mjs` after building and rebuild to include the new image. Keep screenshots free of personal content. Check the [homepage tests](tests/landing.test.mjs) with `npm run test:review` after building.

## License

FreeVoice source code uses the [MIT License](LICENSE). Third-party artwork, fonts and voice models have their own notices. See the [picture trial credits](public/symbols/pilot-v1/CREDITS.md) and the attributions below.

## Attribution

- Symbols: [ARASAAC](https://arasaac.org) (CC BY-NC-SA 4.0) — Government of Aragon, Spain
- AI Voice: [Kokoro TTS](https://github.com/hexgrad/kokoro) (Apache 2.0)

---

*Built with love by Shellcraft Labs LLC — Roswell, Georgia*
