// Crops the 2027 design's photos out of the official Guam Marianas Open 2026 gallery originals.
// Usage: node scripts/generate-site-photos.mjs <folder with <galleryId>.jpg originals>
// Crop only: nothing in a photo is retouched. The outputs are committed; the originals are not.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const source = process.argv[2];
if (!source) throw new Error('Pass the folder that holds the gallery originals.');
const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public/images/site');
fs.mkdirSync(out, { recursive: true });

// [name, gallery image id, [left, top, width, height] in the 5430x3620 original, output widths]
const crops = [
  ['win-tall', 3529, [1330, 0, 2900, 3620], [480, 800, 1160]],
  ['win-wide', 3529, [0, 180, 5430, 3440], [960, 1440, 2000]],
  ['guard', 3726, [600, 120, 4500, 3000], [480, 800, 1280]],
  ['control', 3536, [300, 300, 4900, 3267], [480, 800, 1280]],
  ['flags', 3852, [0, 0, 5430, 3620], [480, 800, 1280]],
  ['standup', 3494, [0, 0, 5430, 3620], [480, 800, 1280]],
];

for (const [name, id, [left, top, width, height], widths] of crops) {
  for (const w of widths) {
    await sharp(path.join(source, `${id}.jpg`)).rotate().extract({ left, top, width, height }).resize({ width: w })
      .webp({ quality: 72 }).toFile(path.join(out, `${name}-${w}.webp`));
  }
}
