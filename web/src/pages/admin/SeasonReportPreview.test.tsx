import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { HelmetProvider } from 'react-helmet-async'
import SeasonReportPreview from './SeasonReportPreview'
import { api, type SeasonReport } from '../../services/api'

vi.mock('../../services/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../services/api')>()),
  api: { admin: { getSeasonReport: vi.fn(), getSeasonReportPdfLink: vi.fn() } },
}))
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }) }))
vi.mock('../../components/ScrollReveal', () => ({ default: ({ children }: { children: React.ReactNode }) => <>{children}</> }))

const report: SeasonReport = {
  id: 7, year: 2031, title: 'Sample season', subtitle: null, summary: 'Sample intro.', cover_image_url: null, published_at: null,
  published: false, pdf_public: true, pdf_available: true, pdf_attached: true, pdf_filename: 'sample.pdf', highlights: [],
  sections: [], items: [], photos: [], content_revision: 3,
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('shows a failed PDF download and clears the message on retry', async () => {
  vi.mocked(api.admin.getSeasonReport).mockResolvedValue({ season_report: report })
  vi.mocked(api.admin.getSeasonReportPdfLink).mockRejectedValueOnce(new Error('Sample link failure'))
  const assign = vi.fn()
  vi.stubGlobal('location', { ...window.location, assign })
  await act(async () => {
    render(<HelmetProvider><MemoryRouter initialEntries={['/admin/reports/7/preview']}><Routes>
      <Route path="/admin/reports/:id/preview" element={<SeasonReportPreview />} />
    </Routes></MemoryRouter></HelmetProvider>)
  })

  const download = () => screen.getAllByRole('button', { name: 'reports.downloadPdf' })[0]
  await act(async () => { fireEvent.click(download()) })
  expect(screen.getByRole('alert').textContent).toBe('Sample link failure')

  vi.mocked(api.admin.getSeasonReportPdfLink).mockResolvedValueOnce({ url: 'https://files.example.test/signed', expires_in: 300 })
  await act(async () => { fireEvent.click(download()) })
  expect(screen.queryByRole('alert')).toBeNull()
  expect(assign).toHaveBeenCalledWith('https://files.example.test/signed')
})
