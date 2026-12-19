# FreeVoice character art

Use a unique, permanent ID for each portrait. Backups store this ID. Keep the existing IDs and manifest order when adding options. A name can belong to several characters.

| Asset | Path under this directory | Format |
| --- | --- | --- |
| Picker and profile | `preview/char_NNN.webp` | Square WebP |
| Expression | `symbols/char_NNN/emotions/label.webp` | 500 × 500 WebP with alpha |

Follow the 24 labels in [characterUtils](../../src/utils/characterUtils.ts) in lowercase, using underscores between words. The active Feelings board keeps its own pictures. Age group and presentation describe illustrations only. Never derive either from a user profile.

## Adult characters

FreeVoice uses three original illustrations made with the built-in OpenAI image generation tool. [Approved source art, credits and exact prompts](../../docs/aac-review/design/adults/prompts.md) are stored outside the app. Review [all 72 expressions](../../docs/aac-review/design/adults/expressions.png) before replacing any assets.

- `char_028` is Ren, a younger adult with a neutral presentation.
- `char_029` is Marcus, a middle-aged adult. The existing child Marcus remains `char_011`.
- `char_030` is Elena, an older adult.

Run `node scripts/build-adult-avatars.mjs` from the repository root to rebuild these assets from the approved sources. The app caches full portraits on demand. It bundles a separate 112 px copy of each adult in [Avatar](../../src/components/Avatar/) to keep the chosen face available offline. Do not deploy the source sprite sheets.
