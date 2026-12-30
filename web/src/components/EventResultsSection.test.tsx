import { createElement, type ComponentProps, type PropsWithChildren } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { api } from '../services/api';
import EventResultsSection from './EventResultsSection';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock('framer-motion', () => ({ useReducedMotion: () => true, motion: { div: ({ children }: PropsWithChildren) => createElement('div', null, children) }, AnimatePresence: ({ children }: PropsWithChildren) => children }));
const show = (props: ComponentProps<typeof EventResultsSection>) => render(createElement(MemoryRouter, null, createElement(EventResultsSection, props)));
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it('unblocks the archive layout after a failed result fetch without claiming there are no results', async () => {
  vi.spyOn(api, 'getEventResults').mockRejectedValue(new Error('Unavailable'));
  vi.spyOn(api, 'getEventResultsSummary').mockRejectedValue(new Error('Unavailable'));
  const onReady = vi.fn();
  show({ eventSlug: 'published-results', onReady });
  await waitFor(() => expect(onReady).toHaveBeenCalledWith('published-results'));
  expect(screen.getByText('season.resultsUnavailable')).toBeTruthy();
  expect(screen.queryByText('results.noResults')).toBeNull();
});

it('keeps published divisions when only optional summary statistics fail', async () => {
  vi.spyOn(api, 'getEventResults').mockResolvedValue([{ division: 'Adult Black', results: [{ id: 1, placement: 1, competitor_name: 'Athlete One', academy: 'Academy', belt_rank: 'black' }] }] as Awaited<ReturnType<typeof api.getEventResults>>);
  vi.spyOn(api, 'getEventResultsSummary').mockRejectedValue(new Error('Summary unavailable'));
  const onReady = vi.fn();
  show({ eventSlug: 'published-results', onReady });
  await waitFor(() => expect(onReady).toHaveBeenCalledWith('published-results'));
  expect(screen.getByText('Athlete One')).toBeTruthy();
  expect(screen.queryByText('season.resultsUnavailable')).toBeNull();
});

it('links every athlete and academy in the results to its page', async () => {
  const row = (id: number, competitor_id: number | null, competitor_name: string, academy: string, academy_id: number | null, raw_academy = academy) => ({ id, placement: id, competitor_id, competitor_name, academy, academy_id, raw_academy, belt_rank: 'black' });
  vi.spyOn(api, 'getEventResults').mockResolvedValue([{ division: 'Adult Black', results: [
    row(1, 70, 'Athlete One', 'Carbs Jiu Jitsu', 287, 'Biba Jiu Jitsu'), row(2, null, 'Athlete Two', 'Quiet Academy', 12), row(3, 71, 'Athlete Three', 'Nobody Knows', null),
  ] }] as unknown as Awaited<ReturnType<typeof api.getEventResults>>);
  vi.spyOn(api, 'getEventResultsSummary').mockResolvedValue({ total_results: 3, divisions: 1, countries: 1, academies: 3, gold_medals: 1, belt_breakdown: {}, top_academies: [{ name: 'Biba Jiu Jitsu', gold: 1, silver: 0, bronze: 0, total: 1 }] });
  // The busiest academies come first, so the quiet one is only on the second page.
  const academies = vi.spyOn(api, 'getAcademies').mockImplementation(async params => ({
    academies: [params?.page === '1' ? { id: 287, slug: 'carbs-jiu-jitsu' } : { id: 12, slug: 'quiet-academy' }], total: 201, page: 1, per_page: 200,
  }) as unknown as Awaited<ReturnType<typeof api.getAcademies>>);
  show({ eventSlug: 'published-results' });
  await waitFor(() => expect(screen.getByRole('link', { name: 'Quiet Academy' }).getAttribute('href')).toBe('/teams/quiet-academy'));
  const link = (name: string) => screen.getByRole('link', { name }).getAttribute('href');
  expect([link('Athlete One'), link('Athlete Two'), link('Athlete Three')]).toEqual(['/competitors/70', '/competitors/profile?result_id=2', '/competitors/71']);
  expect([link('Carbs Jiu Jitsu'), link('Biba Jiu Jitsu')]).toEqual(['/teams/carbs-jiu-jitsu', '/teams/carbs-jiu-jitsu']);
  expect(screen.queryByRole('link', { name: 'Nobody Knows' })).toBeNull();
  expect(academies).toHaveBeenCalledTimes(2);
});
