import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import Header from './Header';
import { api } from '../services/api';
import { invalidateSeasonReportStatus, resetSeasonReportStatusForTests } from '../hooks/useSeasonReportStatus';

const events: never[] = [];
const translated = vi.hoisted(() => ({ tf: () => '' }));
vi.mock('../hooks/useApi', () => ({ useEvents: () => ({ events }) }));
vi.mock('../contexts/OrganizationContext', () => ({ useOrg: () => ({ name: 'Marianas Open', logo_url: null }) }));
vi.mock('../hooks/useTranslatedField', () => ({ useTranslatedField: () => translated }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }) }));
vi.mock('./LanguageSwitcher', () => ({ default: () => <button>Language</button> }));
vi.mock('../services/api', () => ({ api: {
  getSiteContents: async () => ({}),
  getImpactStatus: async () => ({ visible: false }),
  getSeasonReportStatus: vi.fn(async () => ({ visible: false, latest: null })),
  getCompetitors: async () => ({ competitors: [] }),
  getAcademies: async () => ({ academies: [] }),
} }));
afterEach(() => { cleanup(); resetSeasonReportStatusForTests(); document.body.style.cssText = ''; });

it('closes mobile navigation before shortcut search and releases all scrolling locks on Escape', () => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  render(<MemoryRouter><Header /></MemoryRouter>);
  fireEvent.click(screen.getByRole('button', { name: 'nav.toggleMenu' }));
  expect(document.body.style.overflow).toBe('hidden');
  fireEvent.keyDown(document, { key: 'k', ctrlKey: true });
  expect(screen.queryByRole('navigation', { name: 'nav.toggleMenu' })).toBeNull();
  expect(screen.getByRole('dialog')).toBeTruthy();
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.body.style.overflow).toBe('');
  expect(document.body.style.position).toBe('');
});

it('keeps the season report link hidden until a report is published', async () => {
  vi.mocked(api.getSeasonReportStatus).mockResolvedValue({ visible: false, latest: null });
  await act(async () => { render(<MemoryRouter><Header /></MemoryRouter>); });
  expect(screen.queryByText('nav.seasonReport')).toBeNull();
  expect(screen.queryByText('nav.impact')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'nav.toggleMenu' }));
  expect(screen.getByRole('navigation', { name: 'nav.toggleMenu' }).textContent).not.toContain('nav.seasonReport');
});

it('links the header to the latest published report on desktop and mobile', async () => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  vi.mocked(api.getSeasonReportStatus).mockResolvedValue({ visible: true, latest: { year: 2031, title: 'Sample season' } });
  await act(async () => { render(<MemoryRouter initialEntries={['/reports']}><Header /></MemoryRouter>); });
  const desktop = screen.getByRole('link', { name: 'nav.seasonReport' });
  expect(desktop.getAttribute('href')).toBe('/reports/2031');
  expect(desktop.getAttribute('aria-current')).toBe('page');
  fireEvent.click(screen.getByRole('button', { name: 'nav.toggleMenu' }));
  expect(screen.getAllByRole('link', { name: 'nav.seasonReport' })).toHaveLength(2);
});

it('shows the season report link as soon as staff publish, without a reload', async () => {
  vi.mocked(api.getSeasonReportStatus).mockResolvedValueOnce({ visible: false, latest: null })
    .mockResolvedValue({ visible: true, latest: { year: 2031, title: 'Sample season' } });
  await act(async () => { render(<MemoryRouter><Header /></MemoryRouter>); });
  expect(screen.queryByText('nav.seasonReport')).toBeNull();
  await act(async () => { await invalidateSeasonReportStatus(); });
  expect(screen.getByRole('link', { name: 'nav.seasonReport' }).getAttribute('href')).toBe('/reports/2031');
});
