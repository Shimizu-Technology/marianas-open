import { renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useEventDates } from './ui';

const lang = vi.hoisted(() => ({ current: 'en' }));
vi.mock('../../hooks/usePublicCopy', () => ({ usePublicCopy: () => ({ t: (key: string) => key, i18n: { language: lang.current } }) }));
const read = (language: string, date: string, end_date: string | null) => {
  lang.current = language;
  const dates = renderHook(() => useEventDates()).result.current;
  return [dates.short({ date, end_date }), dates.long({ date, end_date }), dates.monthParts({ date, end_date }).map(part => part.value).join('')].map(value => value.replace(/\s/g, ' '));
};

it('writes two-day events the way the single days beside them are written', () => {
  expect(read('en', '2027-04-24', '2027-04-25')).toEqual(['Apr 24 – 25', 'April 24 – 25, 2027', 'April 2027']);
  expect(read('ja', '2027-04-24', '2027-04-25')).toEqual(['4月24日〜25日', '2027年4月24日〜25日', '2027年4月']);
  expect(read('zh', '2027-04-24', '2027-04-25')).toEqual(['4月24日至25日', '2027年4月24日至25日', '2027年4月']);
  expect(read('zh-Hant', '2027-04-30', '2027-05-01')).toEqual(['4月30日至5月1日', '2027年4月30日至5月1日', '2027年4月至5月']);
  expect(read('ja', '2026-12-31', '2027-01-01')[1]).toBe('2026年12月31日〜2027年1月1日');
});

it('says plainly when there is no date yet', () => {
  expect(read('en', '', null)[1]).toBe('event.date');
});
