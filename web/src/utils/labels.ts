import type { TFunction } from 'i18next';

const BELTS = ['white', 'gray', 'grey', 'yellow', 'orange', 'green', 'blue', 'purple', 'brown', 'black'];
const WEIGHTS: Record<string, string> = {
  rooster: 'rooster', light_feather: 'lightFeather', feather: 'feather', light: 'light', middle: 'middle', medium_heavy: 'mediumHeavy',
  heavy: 'heavy', super_heavy: 'superHeavy', ultra_heavy: 'ultraHeavy', open_weight: 'openClass', open_class: 'openClass',
};
const words = (value: string) => value.replace(/[_-]+/g, ' ').replace(/^\w/, char => char.toUpperCase());

/** "gray" in the reader's language. */
export function beltName(value: string, t: TFunction): string {
  const belt = value.trim().toLowerCase().replace(/\s+belt$/, '');
  return BELTS.includes(belt) ? t(`watch.belt.${belt === 'grey' ? 'gray' : belt}`) : words(value);
}

/** ASJJF weight classes such as "medium_heavy", and the older ones that carry a belt or an age: "gray_light", "teen_feather". */
export function weightName(value: string, t: TFunction): string {
  const name = value.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (WEIGHTS[name]) return t(`watch.weight.${WEIGHTS[name]}`);
  const [, first, rest] = name.match(/^([a-z]+)_(.+)$/) ?? [];
  if (rest && BELTS.includes(first)) return `${beltName(first, t)} · ${weightName(rest, t)}`;
  if (rest && first === 'teen') return `${t('site.teen')} · ${weightName(rest, t)}`;
  if (rest && first === 'open' && WEIGHTS[rest]) return `${t('watch.weight.openClass')} · ${t(`watch.weight.${WEIGHTS[rest]}`)}`;
  return words(value);
}

/** The event's name without its year, for places where the year is already written large beside it. */
export function nameWithoutYear(name: string, date: string | null | undefined): string {
  const year = date?.slice(0, 4);
  return year && name.endsWith(year) && name.length > year.length ? name.slice(0, -4).trim() || name : name;
}
