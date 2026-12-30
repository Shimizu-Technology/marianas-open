import { expect, it } from 'vitest';
import { createInstance } from 'i18next';
import { beltName, nameWithoutYear, weightName } from './labels';

const locales = import.meta.glob<{ default: Record<string, unknown> }>('../locales/{en,ja,ko,pt,tl,zh,zh-Hant}.json', { eager: true });
const translator = async (language: string) => {
  const i18n = createInstance();
  await i18n.init({ lng: language, resources: { [language]: { translation: locales[`../locales/${language}.json`].default } } });
  return i18n.t;
};
// Every kind of value in the published results of 2022 to 2026.
const BELTS = ['white', 'gray', 'yellow', 'orange', 'green', 'blue', 'purple', 'brown', 'black'];
const WEIGHTS = ['rooster', 'light_feather', 'feather', 'light', 'middle', 'medium_heavy', 'heavy', 'super_heavy', 'ultra_heavy', 'open_weight', 'open_light', 'open_heavy',
  'teen_feather', 'teen_ultra_heavy', 'white_light_feather', 'gray_feather', 'yellow_middle', 'orange_rooster', 'black_open_weight', 'purple_open_heavy', 'brown_open_light'];

it('reads well in English', async () => {
  const t = await translator('en');
  expect(['open_weight', 'medium_heavy', 'teen_light_feather', 'gray_feather', 'black_open_heavy', 'something_new'].map(value => weightName(value, t)))
    .toEqual(['Open Class', 'Medium Heavy', 'Teen · Light Feather', 'Gray · Feather', 'Black · Open Class · Heavy', 'Something new']);
});

it.each(['ja', 'ko', 'zh', 'zh-Hant'])('leaves no English belt or weight in %s', async language => {
  const t = await translator(language);
  for (const belt of BELTS) expect(beltName(belt, t)).not.toMatch(/[a-z]/i);
  for (const weight of WEIGHTS) expect(weightName(weight, t)).not.toMatch(/[a-z]/i);
});

it.each(['pt', 'tl'])('has its own belt names in %s', async language => {
  const [t, en] = [await translator(language), await translator('en')];
  for (const belt of BELTS) expect(beltName(belt, t)).not.toBe(beltName(belt, en));
});

it('drops only the year that is shown beside the name', () => {
  expect(nameWithoutYear('Guam Copa de Marianas 2027', '2027-01-30')).toBe('Guam Copa de Marianas');
  expect(nameWithoutYear('グアム・コパ・デ・マリアナス2027', '2027-01-30')).toBe('グアム・コパ・デ・マリアナス');
  expect(nameWithoutYear('Marianas Open 2026', '2027-01-30')).toBe('Marianas Open 2026');
  expect(nameWithoutYear('Marianas Open 2026', '')).toBe('Marianas Open 2026');
});
