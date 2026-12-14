import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { HelmetProvider } from 'react-helmet-async'
import SeasonReportPage from './SeasonReportPage'
import { api, ApiError, type SeasonReport } from '../services/api'

const language = { current: 'en' }
vi.mock('../services/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../services/api')>()),
  api: { getSeasonReport: vi.fn(), seasonReportPdfUrl: (year: number) => `http://localhost:3000/api/v1/season-reports/${year}/pdf` },
}))
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) => options?.event ? `${key}:${options.event}` : key,
    i18n: { language: language.current },
  }),
}))
vi.mock('../components/ScrollReveal', () => ({ default: ({ children }: { children: React.ReactNode }) => <>{children}</> }))
vi.mock('../components/ImageWithShimmer', () => ({ default: ({ src, alt, className }: { src: string; alt: string; className?: string }) => <img src={src} alt={alt} className={className} /> }))

function sampleReport(overrides: Partial<SeasonReport> = {}): SeasonReport {
  return {
    id: 1, year: 2031, title: 'Sample season in review', subtitle: 'A made-up season', summary: 'Opening paragraph.\n\nSecond paragraph.',
    cover_image_url: null, published_at: '2031-12-01T00:00:00Z', published: true, pdf_public: false, pdf_available: false,
    translations: { title: { ja: 'サンプルシーズン' } },
    highlights: [{ value: '9+', label: 'sample countries' }, { value: '$1,000', label: 'sample prizes' }],
    sections: [{ id: 11, heading: 'Objectives', body: 'Why we ran it:\n- Grow the sport\n- Welcome visitors', position: 0 }],
    items: [
      { id: 21, kind: 'tournament', event_id: 5, name: 'Sample Pro Cup', date_text: null, start_date: '2031-03-08', end_date: '2031-03-09', location: 'Sample City, Japan', local_attendance: '1,200+', visitor_attendance: '400+', notes: null, position: 0,
        event: { id: 5, slug: 'sample-pro-cup-2031', name: 'Sample Pro Cup', status: 'completed', date: '2031-03-08', gallery_images_count: 12 } },
      { id: 22, kind: 'campaign', event_id: null, event: null, name: 'Sample interview series', date_text: 'May', start_date: null, end_date: null, location: 'Korea', local_attendance: null, visitor_attendance: null, notes: '- Sample Academy A\n- Sample Academy B', position: 1 },
    ],
    photos: [{ id: 31, alt_text: 'Sample podium', caption: null, width: 800, height: 600, image_url: '/sample.jpg', thumbnail_url: '/sample-thumb.jpg', large_url: null, event_slug: 'sample-pro-cup-2031', event_name: 'Sample Pro Cup' }],
    ...overrides,
  }
}

function renderPage(path = '/reports/2031') {
  return render(<HelmetProvider><MemoryRouter initialEntries={[path]}><Routes><Route path="/reports/:year" element={<SeasonReportPage />} /></Routes></MemoryRouter></HelmetProvider>)
}

beforeEach(() => { language.current = 'en' })
afterEach(cleanup)

it('renders the hero, highlights, sections, timeline and photo links', async () => {
  vi.mocked(api.getSeasonReport).mockResolvedValue({ season_report: sampleReport() })
  await act(async () => { renderPage() })

  expect(api.getSeasonReport).toHaveBeenCalledWith('2031')
  expect(screen.getByRole('heading', { level: 1, name: 'Sample season in review' })).toBeTruthy()
  expect(screen.getByText('9+')).toBeTruthy()
  expect(screen.getByText('sample prizes')).toBeTruthy()
  const objectives = screen.getByRole('region', { name: 'Objectives' })
  expect(within(objectives).getAllByRole('listitem').map(item => item.textContent)).toEqual(['Grow the sport', 'Welcome visitors'])

  const table = screen.getByRole('table')
  expect(within(table).getAllByRole('columnheader').map(cell => cell.textContent)).toEqual([
    'reports.columns.date', 'reports.columns.event', 'reports.columns.attendance', 'reports.columns.entries',
  ])
  const row = within(table).getAllByRole('row')[1]
  expect(row.textContent).toContain('Mar 8 – Mar 9')
  expect(row.textContent).toContain('1,200+')
  expect(within(row).getByRole('link', { name: 'Sample Pro Cup' }).getAttribute('href')).toBe('/events/sample-pro-cup-2031')
  expect(within(row).getByRole('link', { name: /reports\.photos/ }).getAttribute('href')).toBe('/events/sample-pro-cup-2031/gallery')
  const campaign = within(table).getAllByRole('row')[2]
  expect(within(campaign).getAllByText('reports.notReported')).toHaveLength(2)
  expect(within(campaign).getAllByRole('listitem')).toHaveLength(2)

  expect(screen.getByText('reports.attendanceNote')).toBeTruthy()
  expect(screen.getByText('reports.attendanceAwayNote')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'reports.seeAllPhotos:Sample Pro Cup' }).getAttribute('href')).toBe('/events/sample-pro-cup-2031/gallery')
  expect(screen.queryByText('reports.downloadPdf')).toBeNull()
})

it('shows the PDF download only when the API says it is available, through the checked route', async () => {
  vi.mocked(api.getSeasonReport).mockResolvedValue({ season_report: sampleReport({ pdf_available: true, pdf_public: true }) })
  await act(async () => { renderPage() })
  const downloads = screen.getAllByRole('link', { name: 'reports.downloadPdf' })
  expect(downloads.length).toBeGreaterThan(0)
  expect(downloads[0].getAttribute('href')).toBe('http://localhost:3000/api/v1/season-reports/2031/pdf')
})

it('uses the visitor language and falls back to English for missing translations', async () => {
  language.current = 'ja'
  vi.mocked(api.getSeasonReport).mockResolvedValue({ season_report: sampleReport() })
  await act(async () => { renderPage() })
  expect(screen.getByRole('heading', { level: 1, name: 'サンプルシーズン' })).toBeTruthy()
  expect(screen.getByText('A made-up season')).toBeTruthy()
})

it('renders the 404 page for unpublished or unknown reports', async () => {
  vi.mocked(api.getSeasonReport).mockRejectedValue(new ApiError('Season report not found', 404))
  await act(async () => { renderPage('/reports/2030') })
  expect(screen.getByText('404')).toBeTruthy()
  expect(screen.queryByRole('table')).toBeNull()
})

it('keeps a failed load retryable instead of showing a 404', async () => {
  vi.mocked(api.getSeasonReport).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ season_report: sampleReport() })
  await act(async () => { renderPage() })
  expect(screen.getByRole('alert').textContent).toBe('reports.loadError')
  expect(screen.queryByText('404')).toBeNull()
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'reports.retry' })) })
  expect(screen.getByRole('heading', { level: 1, name: 'Sample season in review' })).toBeTruthy()
})
