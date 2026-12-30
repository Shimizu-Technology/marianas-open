import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createInstance } from 'i18next';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';
import { api } from '../services/api';
import CompetitorsPage from './CompetitorsPage';
import TeamsPage from './TeamsPage';

vi.mock('../services/api', () => ({ api: { getCompetitors: vi.fn(), getAcademies: vi.fn(), getSiteContents: vi.fn(async () => ({})) } }));
vi.mock('../components/SEO', () => ({ default: () => null }));

const locales = import.meta.glob<{ default: Record<string, unknown> }>('../locales/{en,ja,ko,pt,tl,zh,zh-Hant}.json', { eager: true });
type Answer = (names: string[], total?: number) => Promise<void>;
let waiting: { params: Record<string, string>; answer: Answer }[] = [];

async function open(page: 'competitors' | 'teams', language = 'en') {
  const row = (name: string, id: number) => page === 'competitors'
    ? { id: name + id, first_name: name, last_name: '', country_code: 'MP', gold_medals: 0, silver_medals: 0, bronze_medals: 0, events_competed: 1 }
    : { id: name + id, name, slug: name, athletes: 1, gold: 0, silver: 0, bronze: 0, events_competed: 1 };
  const request = (params?: Record<string, string>) => new Promise<never>(resolve => {
    waiting.push({ params: params ?? {}, answer: async (names, total = 9) => {
      const rows = names.map(row);
      await act(async () => { resolve({ competitors: rows, academies: rows, total, page: 1, per_page: 3, available_countries: ['MP', 'GU'] } as never); });
    } });
  });
  vi.mocked(api.getCompetitors).mockImplementation(request);
  vi.mocked(api.getAcademies).mockImplementation(request);
  const i18n = createInstance();
  await i18n.init({ lng: language, resources: { [language]: { translation: locales[`../locales/${language}.json`].default } }, interpolation: { escapeValue: false } });
  render(<I18nextProvider i18n={i18n}><MemoryRouter>{page === 'competitors' ? <CompetitorsPage /> : <TeamsPage />}</MemoryRouter></I18nextProvider>);
}
const names = () => screen.queryAllByRole('listitem').map(item => item.textContent?.match(/^(old|new|more)\d?/)?.[0]);
const more = () => screen.getByRole('button', { name: /\d+ .*\d+/ }) as HTMLButtonElement;

beforeEach(() => { waiting = []; vi.useFakeTimers(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

it.each(['competitors', 'teams'] as const)('%s: holds "Load more" until a new filter has replaced the list', async page => {
  await open(page);
  await waiting[0].answer(['old1', 'old2']);
  expect(more().disabled).toBe(false);

  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'new' } });
  // The new words are typed but not sent yet: the old list must not grow under them.
  expect(more().disabled).toBe(true);
  await act(async () => { vi.advanceTimersByTime(400); });
  expect(waiting).toHaveLength(2);
  expect(more().disabled).toBe(true);
  fireEvent.click(more());
  expect(waiting).toHaveLength(2);

  await waiting[1].answer(['new1', 'new2']);
  expect(names()).toEqual(['new1', 'new2']);
  fireEvent.click(more());
  expect(waiting[2].params).toMatchObject({ page: '2', search: 'new' });
  await waiting[2].answer(['more1']);
  expect(names()).toEqual(['new1', 'new2', 'more1']);
});

it.each(['competitors', 'teams'] as const)('%s: drops a "Load more" answer that arrives after a newer filter', async page => {
  await open(page);
  await waiting[0].answer(['old1', 'old2']);
  fireEvent.click(more());
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'new' } });
  await act(async () => { vi.advanceTimersByTime(400); });
  await waiting[2].answer(['new1', 'new2']);
  await waiting[1].answer(['old3']);
  expect(names()).toEqual(['new1', 'new2']);
  expect(more().disabled).toBe(false);
});

it.each(Object.keys(locales).map(path => path.match(/([\w-]+)\.json$/)![1]))('names the Northern Mariana Islands in %s', async language => {
  await open('competitors', language);
  await waiting[0].answer(['old1']);
  const countries = locales[`../locales/${language}.json`].default.countries as Record<string, string>;
  expect(screen.getByRole('option', { name: countries.nMarianIslands })).toBeTruthy();
  expect(document.body.textContent).not.toMatch(/countries\.|\bMP\b/);
});
