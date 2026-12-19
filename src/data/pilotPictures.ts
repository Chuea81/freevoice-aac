// Keys are meanings, not labels. In particular Cold and Spanish No are ambiguous.
export const pilotPictures = {
  14: 'yes', 15: 'no', 18: 'physical-hurt', 19: 'help', 20: 'stop', 21: 'more', 23: 'wait',
  24: 'help', 27: 'done', 30: 'break', 34: 'bathroom',
  36: 'i', 37: 'you', 46: 'want', 47: 'go', 64: 'need', 77: 'not',
  88: 'dont-understand', 118: 'hurt-feelings', 680: 'feeling-cold',
  711: 'inhaler', 716: 'oxygen', 750: 'having-a-cold', 755: 'hard-to-breathe',
} as const;

export type PilotPicture = typeof pilotPictures[keyof typeof pilotPictures];
export const packVersion = 'pilot-v1';
export const pilotKeys = [...new Set(Object.values(pilotPictures))];

export function pilotForId(id: number): PilotPicture | undefined {
  return pilotPictures[id as keyof typeof pilotPictures];
}

// Saved messages predating catalog references and text suggestions have
// only a drawing key. New tiles resolve the active drawing by slot instead.
const drawingsBySlot = new Map(Object.entries(pilotPictures).map(([id, key]) => ['default-' + id, key]));
export function draftPicture(token: { pictureId?: string; pilot?: PilotPicture }) {
  return token.pictureId ? drawingsBySlot.get(token.pictureId) : token.pilot;
}

const packRoot = `${import.meta.env?.BASE_URL ?? '/app/'}symbols/${packVersion}/`;

export function pilotUrl(key: PilotPicture) {
  return packRoot + key + '.webp';
}

// No label lookup for saved tiles or free text. Suggestions come from a
// finite model, so only unambiguous suggestions get a matching picture.
const suggestions = {
  en: new Map<string, PilotPicture>([
    ['i', 'i'], ['you', 'you'], ['want', 'want'], ['go', 'go'], ['need', 'need'],
    ['not', 'not'], ['yes', 'yes'], ['no', 'no'], ['help', 'help'], ['more', 'more'],
    ['stop', 'stop'], ['wait', 'wait'], ['done', 'done'], ['bathroom', 'bathroom'], ['break', 'break'],
  ]),
  es: new Map<string, PilotPicture>([
    ['yo', 'i'], ['tú', 'you'], ['quiero', 'want'], ['ir', 'go'], ['voy', 'go'],
    ['necesito', 'need'], ['más', 'more'], ['ayuda', 'help'], ['frío', 'feeling-cold'],
    ['al baño', 'bathroom'], ['ir al baño', 'bathroom'], ['un descanso', 'break'],
  ]),
};

export function suggestionPicture(word: string, spanish: boolean) {
  return suggestions[spanish ? 'es' : 'en'].get(word.toLowerCase());
}

// The optional pack has its own versioned cache. A broken trial must not
// prevent installation of the board. Verify cached bytes before switching.
async function checkPicture(response: Response) {
  const src = URL.createObjectURL(await response.blob());
  try {
    const image = new Image();
    image.src = src;
    await image.decode();
    if (image.naturalWidth !== 256 || image.naturalHeight !== 256) throw new Error('Invalid pilot image');
  } finally {
    URL.revokeObjectURL(src);
  }
}

export async function verifyPilot() {
  const cache = await caches.open('freevoice-pictures-' + packVersion);
  const credits = packRoot + 'CREDITS.md';
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    await Promise.all([...pilotKeys.map(pilotUrl), credits].map(async url => {
      let saved = await cache.match(url);
      if (!saved) {
        const response = await fetch(url, { mode: 'same-origin', cache: 'reload', signal: controller.signal });
        if (!response.ok) throw new Error('Picture unavailable');
        // Also covers first use before the worker controls this tab.
        await cache.put(url, response);
        saved = await cache.match(url);
      }
      if (!saved) throw new Error('Could not store picture');
      try {
        if (url !== credits) await checkPicture(saved);
        else if (!(await saved.text()).startsWith('# FreeVoice')) throw new Error('Invalid credits');
      } catch (error) {
        await cache.delete(url);
        throw error;
      }
    }));
  } finally {
    clearTimeout(timeout);
    controller.abort();
  }
}
