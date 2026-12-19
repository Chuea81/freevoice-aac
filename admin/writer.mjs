import { readFile, writeFile, mkdir, readdir } from 'fs/promises';
import { existsSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';
import { tsImport } from 'tsx/esm/api';

const __dir = dirname(fileURLToPath(import.meta.url));
const ROOT  = join(__dir, '..');
const SYMBOLS_DIR = join(ROOT, 'public', 'symbols', 'custom');
const ARASAAC_IDS_FILE = join(ROOT, 'src', 'data', 'arasaacIds.ts');

function labelToFileName(label) {
  return label.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '');
}

export async function getCategories() {
  return [
    { id: 'feelings',  label: 'Feelings',      subcategories: [] },
    { id: 'food',      label: 'Food',           subcategories: ['American', 'Mexican & Latin', 'African American', 'East Asian', 'South Asian', 'Middle Eastern', 'African', 'Caribbean', 'European', 'Snacks', 'Desserts'] },
    { id: 'drinks',    label: 'Drinks',         subcategories: [] },
    { id: 'activities',label: 'Play',           subcategories: ['Sports', 'Creative', 'Outdoor', 'Games'] },
    { id: 'school',    label: 'School',         subcategories: ['Supplies', 'Academic', 'Routines'] },
    { id: 'social',    label: 'Social',         subcategories: ['Greetings', 'Phrases', 'Manners'] },
    { id: 'body',      label: 'Body',           subcategories: ['Parts', 'Health', 'Hygiene'] },
    { id: 'family',    label: 'People',         subcategories: ['Family', 'School', 'Community'] },
    { id: 'places',    label: 'Places',         subcategories: ['Home', 'School', 'Community'] },
    { id: 'bedtime',   label: 'Bedtime',        subcategories: [] },
    { id: 'clothing',  label: 'Clothing',       subcategories: [] },
    { id: 'animals',   label: 'Animals',        subcategories: [] },
    { id: 'custom',    label: 'My Words',       subcategories: [] },
  ];
}

export async function getExistingSymbols() {
  if (!existsSync(SYMBOLS_DIR)) return [];
  try {
    const files = await readdir(SYMBOLS_DIR);
    const symbols = [];
    for (const f of files) {
      if (!f.endsWith('.png') && !f.endsWith('.webp')) continue;
      const base = f.replace(/\.(png|webp)$/, '');
      const metaFile = join(SYMBOLS_DIR, base + '.json');
      let boardName = 'Unknown Board';

      // Try to read metadata
      if (existsSync(metaFile)) {
        try {
          const meta = JSON.parse(await readFile(metaFile, 'utf8'));
          boardName = meta.boardName || boardName;
        } catch {}
      }

      symbols.push({
        fileName: f,
        label: base.replace(/_/g, ' '),
        url: `/symbols/custom/${f}`,
        boardName,
      });
    }
    return symbols;
  } catch {
    return [];
  }
}

// Read the app's catalog so exports carry the same permanent IDs as the board.
export async function getBoardsWithSymbols() {
  const { getDefaultBoards, getDefaultSymbols } = await tsImport('../src/data/defaultBoards.ts', import.meta.url);
  const symbols = getDefaultSymbols();
  return getDefaultBoards().map(board => ({
    ...board,
    symbols: symbols.filter(symbol => symbol.boardId === board.id),
  }));
}

export async function approveSymbol({ label, category, subcategory, phrase, imageBase64, arasaacFallbackId }) {
  await mkdir(SYMBOLS_DIR, { recursive: true });

  const fileName = labelToFileName(label) + '.png';
  const filePath = join(SYMBOLS_DIR, fileName);
  const imageBuffer = Buffer.from(imageBase64, 'base64');

  // Resize, then make Gemini's dark bg transparent so the card bg shows through
  const { data, info } = await sharp(imageBuffer)
    .resize(500, 500, { fit: 'cover', position: 'center' })
    .flatten({ background: { r: 12, g: 20, b: 40 } })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const pixels = Buffer.from(data);
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i], g = pixels[i+1], b = pixels[i+2];
    // Any dark blue Gemini generates as "background" — make transparent
    if (r < 55 && g < 75 && b < 110 && (r + g + b) < 180) {
      pixels[i+3] = 0;
    }
  }

  await sharp(pixels, { raw: { width: info.width, height: info.height, channels: 4 } })
    .png({ compressionLevel: 8 })
    .toFile(filePath);

  // Save metadata (category/subcategory for tooltip)
  const metaPath = join(SYMBOLS_DIR, fileName.replace(/\.png$/, '.json'));
  await writeFile(metaPath, JSON.stringify({
    label,
    category,
    subcategory: subcategory || category,
    boardName: subcategory ? `${category} > ${subcategory}` : category,
    savedAt: new Date().toISOString(),
  }, null, 2), 'utf8');

  const publicPath = `/symbols/custom/${fileName}`;
  const upperLabel = label.toUpperCase();

  // Add to CUSTOM_SYMBOL_IMAGES in arasaacIds.ts
  try {
    let content = await readFile(ARASAAC_IDS_FILE, 'utf8');

    // Add to ARASAAC_IDS (ID=-1 for custom)
    if (!content.includes(`'${upperLabel}'`)) {
      content = content.replace(
        /};\s*\n\s*\/\*\*\s*\n\s*\* Custom symbol/,
        `  '${upperLabel}': -1,\n};\n\n/**\n * Custom symbol`
      );
    }

    // Add to CUSTOM_SYMBOL_IMAGES
    const entryValue = '`${B}symbols/custom/' + labelToFileName(label) + '.png`';
    if (!content.includes(`'${upperLabel}':`)) {
      content = content.replace(
        /};\s*$/,
        `  '${upperLabel}': ${entryValue},\n};`
      );
    }

    await writeFile(ARASAAC_IDS_FILE, content, 'utf8');
    console.log(`✅ Updated arasaacIds.ts with ${upperLabel}`);
  } catch (e) {
    console.warn(`⚠️ Could not update arasaacIds.ts: ${e.message}`);
    console.warn(`   Add manually: '${upperLabel}': -1, and customPath entry`);
  }

  return {
    success: true,
    fileName,
    publicPath,
    message: `✅ ${label} saved to ${publicPath}`,
  };
}
