/* The interlocking edge of a competition mat tile, drawn once and reused for every seam and tile.
   All four sides use the same wave, so any tile fits any neighbour. */
const TEETH = 6;
const DEPTH = 3.4;

function wave(reverse: boolean, vertical: boolean, offset: number): string {
  const step = 100 / TEETH;
  const parts: string[] = [];
  for (let i = 0; i < TEETH; i += 1) {
    const index = reverse ? TEETH - 1 - i : i;
    const side = (index % 2 ? 1 : -1) * DEPTH * 1.33;
    const from = reverse ? (index + 1) * step : index * step;
    const to = reverse ? index * step : (index + 1) * step;
    const pull = (to - from) * 0.08;
    const point = (along: number, across: number) => {
      const a = along.toFixed(2);
      const b = (across + offset).toFixed(2);
      return vertical ? `${b} ${a}` : `${a} ${b}`;
    };
    parts.push(`C${point(from + pull, side)} ${point(to - pull, side)} ${point(to, 0)}`);
  }
  return parts.join('');
}

export const TILE_PATH = `M0 0${wave(false, false, 0)}${wave(false, true, 100)}${wave(true, false, 100)}${wave(true, true, 0)}Z`;

const seams = `M0 0${wave(false, false, 0)}M0 0${wave(false, true, 0)}`;
const cell = (x: number, y: number, shade: string) =>
  `<g transform="translate(${x} ${y})"><path d="${TILE_PATH}" fill="${shade}"/></g>`;
const cells = [-100, 0, 100, 200].flatMap(x => [-100, 0, 100, 200].map(y =>
  cell(x, y, (Math.abs(x + y) / 100) % 2 ? '#2769c9' : '#2a6ed0'))).join('');
const lines = [0, 100, 200].flatMap(x => [0, 100, 200].map(y =>
  `<g transform="translate(${x} ${y})"><path d="${seams}" transform="translate(1.1 1.4)" stroke="#6ba0ea" stroke-opacity=".38"/><path d="${seams}" stroke="#123a80" stroke-opacity=".62"/></g>`)).join('');
const floor = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><defs><pattern id="r" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><path d="M0 0h2.2v5H0z" fill="#fff" fill-opacity=".045"/><path d="M2.6 0h1v5h-1z" fill="#0b1f55" fill-opacity=".06"/></pattern></defs>${cells}<path fill="url(#r)" d="M0 0h200v200H0z"/><g fill="none" stroke-width="1.5">${lines}</g></svg>`;

export const MAT_SEAMS = `url("data:image/svg+xml,${encodeURIComponent(floor)}")`;

/** Three by five numerals, one mat tile per dot. */
export const NUMERALS: Record<string, string> = {
  '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111',
  '4': '101101111001001', '5': '111100111001111', '6': '111100111101111', '7': '111001001010010',
  '8': '111101111101111', '9': '111101111001111',
  // Two tiles wide, between two days; and the mark for a day nobody has announced yet.
  '–': '0000110000', '-': '000000111000000',
};

/** One yellow tile with a little room round it for its teeth and the shade under it. */
const tile = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -6 114 114"><path d="${TILE_PATH}" fill="#0b2a6b" fill-opacity=".55" transform="translate(1.6 4.2)"/><path d="${TILE_PATH}" fill="#e6e62e" stroke="#a9ab12" stroke-width="1.6"/><path d="M10 26 26 10M10 50 50 10M10 74 74 10M12 94 94 12M34 94 94 34M58 94 94 58M80 94 94 80" stroke="#c9cb1c" stroke-opacity=".5" stroke-width="2.4" stroke-linecap="round"/></svg>`;
export const MAT_TILE = `url("data:image/svg+xml,${encodeURIComponent(tile)}")`;

/** What the mat shows for an event: "30", "5", "24–25", or a blank mark when the day is not announced. */
export function matLabel(date: string | null | undefined, endDate?: string | null): string {
  const day = (value: string) => String(Number(value.slice(8, 10)));
  if (!date) return '--';
  return endDate && endDate !== date ? `${day(date)}–${day(endDate)}` : day(date);
}
