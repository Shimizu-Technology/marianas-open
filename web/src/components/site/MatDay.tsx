import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { MAT_TILE, NUMERALS } from './matShapes';

const SLOT = 7;
const FALL = 360;

type Cell = { key: string; col: number; row: number; on: (label: string) => boolean; delay: number };

/** A single day keeps two numeral places, so moving between days relays the same thirty tiles. */
const SINGLE: Cell[] = [0, 1].flatMap(place => Array.from({ length: 15 }, (_, i) => {
  const col = (i % 3) + place * 4;
  const row = Math.floor(i / 3);
  return { key: `${place}-${i}`, col, row, delay: (row * 2 + col) / 14, on: (label: string) => !label.includes('–') && NUMERALS[label[place]]?.[i] === '1' };
}));

/** "24–25" is laid in smaller tiles, five tall like the big numerals, so both days are on the mat. */
function rangeCells(label: string) {
  let col = 0;
  const cells: Cell[] = [];
  for (const char of label) {
    const wide = char === '–' ? 2 : 3;
    const glyph = NUMERALS[char] ?? '';
    [...glyph].forEach((dot, i) => {
      if (dot !== '1') return;
      const x = col + (i % wide);
      const row = Math.floor(i / wide);
      cells.push({ key: `${x}-${row}`, col: x, row, delay: x + row, on: value => value === label });
    });
    col += wide + 1;
  }
  const last = Math.max(...cells.map(cell => cell.delay));
  return { width: col - 1, cells: cells.map(cell => ({ ...cell, delay: cell.delay / last })) };
}

const reduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * The day, or the days, of an event laid in yellow mat tiles, seven tiles wide and five tall. Decorative: the date is
 * always in text beside it. `all` lists every label this mat can switch to, so each range has its own tiles waiting.
 */
export default function MatDay({ label, laid: wanted, all = [label], drop = false }: { label: string; laid: boolean; all?: string[]; drop?: boolean }) {
  // With drop, the tiles fall in once the page is up instead of being there from the first frame.
  const [ready, setReady] = useState(() => !drop || reduced());
  useEffect(() => {
    if (ready) return;
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => setReady(true)));
    return () => cancelAnimationFrame(frame);
  }, [ready]);
  const laid = (wanted || reduced()) && ready;
  const ranges = [...new Set([...all, label])].filter(value => value.includes('–'));

  const tiles = (cells: Cell[]) => cells.map(cell => {
    const on = laid && cell.on(label);
    return (
      <div
        key={cell.key}
        className="mat-tile"
        data-on={on}
        style={{
          left: `calc(var(--tile) * ${cell.col})`,
          top: `calc(var(--tile) * ${cell.row})`,
          transitionDelay: `${Math.round(on ? 60 + cell.delay * FALL : ((cell.col * 3 + cell.row) % 5) * 14)}ms`,
          '--turn': `${((cell.col * 7 + cell.row * 5) % 7) - 3}deg`,
        } as CSSProperties}
      />
    );
  });

  return (
    <div aria-hidden="true" className="mat-day" style={{ '--mat-tile': MAT_TILE } as CSSProperties}>
      {(!label.includes('–') || all.some(value => !value.includes('–'))) && tiles(SINGLE)}
      {ranges.map(range => {
        const { width, cells } = rangeCells(range);
        const size = Math.min(0.75, 8.4 / width);
        return (
          <div key={range} className="absolute" style={{ '--tile': `calc(var(--mat-unit) * ${size})`, left: `calc(var(--mat-unit) * ${(SLOT - width * size) / 2})`, top: `calc(var(--mat-unit) * ${(5 - 5 * size) / 2})` } as CSSProperties}>
            {tiles(cells)}
          </div>
        );
      })}
    </div>
  );
}
