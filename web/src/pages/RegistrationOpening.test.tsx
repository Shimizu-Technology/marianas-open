import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createInstance } from 'i18next';
import { I18nextProvider } from 'react-i18next';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import en from '../locales/en.json';
import ja from '../locales/ja.json';
import ko from '../locales/ko.json';
import pt from '../locales/pt.json';
import tl from '../locales/tl.json';
import zh from '../locales/zh.json';
import zhHant from '../locales/zh-Hant.json';
import { eventEditorFixture } from '../components/admin/event-editor/eventEditorFixtures';
import { EventsProvider } from '../contexts/EventsContext';
import { api, type Event } from '../services/api';
import CalendarPage from './CalendarPage';
import EventDetailPage from './EventDetailPage';
import HomePage from './HomePage';

vi.mock('../services/api', () => ({ api: {
  getEvents: vi.fn(),
  getSiteContents: vi.fn(async () => ({})),
  getSponsorPlacements: vi.fn(async () => ({ sponsor_placements: [] })),
  getEventResultsSummary: vi.fn(async () => ({ total_results: 0 })),
} }));
vi.mock('../hooks/useApi', async () => ({
  useEvents: (await import('../contexts/EventsContext')).usePublicEvents,
  useOrganization: () => ({ org: null, loading: false }),
  useSponsors: () => ({ sponsors: [] }),
}));
vi.mock('../hooks/useSeasonReportStatus', () => ({ useSeasonReportStatus: () => ({ latest: null }) }));
vi.mock('../hooks/useSiteImages', () => ({ useSiteImages: () => ({ images: [] }), getImageUrl: (_images: unknown, _key: string, fallback: string) => fallback }));
vi.mock('../components/ScrollReveal', () => ({ default: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock('../components/SEO', () => ({ default: () => null }));
vi.mock('../providers/PostHogProvider', () => ({ usePostHog: () => null }));

const asjjf = (id: number) => `https://asjjf.org/main/eventInfo/${id}`;
const stop = (id: number, slug: string, name: string, date: string, opens: string, gi: number, rest: Partial<Event> = {}) => ({
  ...eventEditorFixture({ id, slug, name, date, end_date: null, status: 'upcoming', is_main_event: false }),
  registration_steps: [], registration_info_items: [], registration_fee_sections: [], ticket_sales_status: 'unavailable', ticket_sales_url: null,
  poster_image_url: null, registration_url: null, registration_url_gi: asjjf(gi), registration_url_nogi: asjjf(gi + 1),
  registration_not_open: false, registration_opens_on: opens, translations: {}, ...rest,
} as unknown as Event);
const copa = stop(1, 'copa', 'Copa', '2027-01-30', '2026-10-31', 2258);
const tokyo = stop(2, 'tokyo', 'Tokyo', '2027-02-20', '2026-10-16', 2233);
const manila = stop(3, 'manila', 'Manila', '2027-04-24', '2027-01-01', 2211, { poster_image_url: 'https://cdn.example.com/manila.jpg' });
const taiwan = stop(4, 'taiwan', 'Taiwan', '2027-05-22', '2027-01-01', 2235);
const season = [copa, tokyo, manila, taiwan];

// 11:59 PM on December 31 and midnight on January 1, in Guam.
const BEFORE = '2026-12-31T13:59:00Z';
const OPENING = '2026-12-31T14:00:00Z';
const NOTE = 'Registration opens January 1, 2027';

async function open(path: string, now: string, events = season, lng = 'en') {
  vi.setSystemTime(new Date(now));
  vi.mocked(api.getEvents).mockResolvedValue(events);
  const i18n = createInstance();
  const resources = Object.fromEntries(Object.entries({ en, ja, ko, pt, tl, zh, 'zh-Hant': zhHant }).map(([key, translation]) => [key, { translation }]));
  await i18n.init({ lng, resources, interpolation: { escapeValue: false } });
  await act(async () => {
    render(<I18nextProvider i18n={i18n}><HelmetProvider><MemoryRouter initialEntries={[path]}><EventsProvider><Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/calendar" element={<CalendarPage />} />
      <Route path="/event" element={<EventDetailPage />} />
      <Route path="/events/:slug" element={<EventDetailPage />} />
    </Routes></EventsProvider></MemoryRouter></HelmetProvider></I18nextProvider>);
  });
}
const linksTo = (...ids: number[]) => [...document.querySelectorAll('a')].filter(link => ids.some(id => link.href === asjjf(id))).length;
const passMidnight = () => act(async () => { vi.advanceTimersByTime(2 * 60_000); });

beforeEach(() => {
  vi.useFakeTimers();
  Element.prototype.scrollTo = vi.fn();
  vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

it.each([
  ['Home, with its journey section', '/', 2],
  ['the calendar, with its posters', '/calendar', 3],
  ['the event page', '/events/manila', 1],
])('%s says when registration opens, then shows the buttons at midnight in Guam by itself', async (_page, path, notes) => {
  await open(path, BEFORE);
  expect(screen.getAllByText(NOTE).length).toBeGreaterThanOrEqual(notes);
  expect(linksTo(2211, 2212, 2235, 2236)).toBe(0);
  const others = linksTo(2258, 2259, 2233, 2234);
  await passMidnight();
  expect(screen.queryByText(NOTE)).toBeNull();
  expect(linksTo(2211)).toBeGreaterThan(0);
  expect(linksTo(2212)).toBe(linksTo(2211));
  if (path !== '/events/manila') expect(linksTo(2235)).toBeGreaterThan(0);
  expect(linksTo(2258, 2259, 2233, 2234)).toBe(others);
  expect(api.getEvents).toHaveBeenCalledTimes(1);
  vi.mocked(api.getEvents).mockClear();
});

it.each([['copa', 2258], ['tokyo', 2233]])('%s keeps both registration buttons on both days', async (slug, gi) => {
  for (const now of [BEFORE, OPENING]) {
    await open(`/events/${slug}`, now);
    expect(linksTo(gi)).toBeGreaterThan(0);
    expect(linksTo(gi + 1)).toBeGreaterThan(0);
    expect(screen.queryByText(/Registration opens|Registration Coming Soon/)).toBeNull();
    cleanup();
  }
});

it('says when registration opens on Home when the next event is not open yet', async () => {
  await open('/', BEFORE, [manila]);
  expect(linksTo(2211, 2212)).toBe(0);
  // The season section, and the journey's phone and desktop versions.
  expect(screen.getAllByText(NOTE)).toHaveLength(3);
});

it('does not promise registration for the main event before it opens', async () => {
  const main = stop(5, 'open', 'Marianas Open', '2027-10-23', '2027-01-01', 2300, { is_main_event: true });
  await open('/', BEFORE, [main]);
  expect(screen.queryByText('Register Now')).toBeNull();
  await passMidnight();
  expect(screen.getAllByText('Register Now').length).toBeGreaterThan(0);
});

it('has no empty registration button beside spectator tickets', async () => {
  await open('/events/manila', BEFORE, [{ ...manila, ticket_sales_status: 'on_sale', ticket_sales_url: 'https://tickets.example.com' } as Event]);
  expect(screen.getAllByText('Buy Spectator Tickets').length).toBeGreaterThan(0);
  expect(screen.queryByText(/^Register to Compete/)).toBeNull();
  expect([...document.querySelectorAll('a')].filter(link => !link.getAttribute('href'))).toEqual([]);
});

it('keeps the How to Register steps readable before opening day, and links them only once registration opens', async () => {
  const step = { title: 'Enter on ASJJF', description: 'Pick your division.', url: asjjf(2211), link_label: 'Go to ASJJF' };
  await open('/events/manila', BEFORE, [{ ...manila, registration_steps: [step] } as Event]);
  expect(screen.getByText('How to Register')).toBeTruthy();
  expect(screen.getByText('Pick your division.')).toBeTruthy();
  expect(screen.queryByText('Go to ASJJF')).toBeNull();
  expect(linksTo(2211, 2212)).toBe(0);
  await passMidnight();
  expect(screen.getByText('Go to ASJJF').closest('a')?.href).toBe(asjjf(2211));
});

it('has no How to Register section for a step that is only a link', async () => {
  await open('/events/manila', BEFORE, [{ ...manila, registration_steps: [{ title: '', description: '', url: asjjf(2211) }] } as Event]);
  expect(screen.queryByText('How to Register')).toBeNull();
  expect(linksTo(2211, 2212)).toBe(0);
});

it('says coming soon while staff hold registration back without a later day', async () => {
  await open('/events/manila', '2027-01-02T00:00:00Z', [{ ...manila, registration_not_open: true } as Event]);
  expect(screen.getByText('Registration Coming Soon')).toBeTruthy();
  expect(linksTo(2211, 2212)).toBe(0);
});

it.each([
  ['ja', '登録開始日：2027年1月1日'],
  ['ko', '등록 시작일: 2027년 1월 1일'],
  ['pt', 'As inscrições abrem em 1 de janeiro de 2027'],
  ['tl', 'Magbubukas ang rehistrasyon sa Enero 1, 2027'],
  ['zh', '报名将于2027年1月1日开放'],
  ['zh-Hant', '報名將於2027年1月1日開放'],
])('writes the opening day in %s', async (lng, text) => {
  await open('/events/manila', BEFORE, season, lng);
  expect(screen.getByText(text)).toBeTruthy();
});

it('opens the 2027 Copa page from its logo when the site has no other link saved', async () => {
  await open('/', BEFORE);
  expect(screen.getByAltText('Copa de Marianas').closest('a')?.href).toBe('https://marianasopen.com/events/copa-de-marianas-2027');
});
