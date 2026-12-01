import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import SeasonReportsAdmin from './SeasonReportsAdmin'
import { AdminAccessContext } from '../../contexts/AdminAccessContext'
import { api, type SeasonReport } from '../../services/api'

vi.mock('../../services/api', () => ({ api: { getSeasonReportStatus: vi.fn(async () => ({ visible: true, latest: null })), admin: {
  getSeasonReports: vi.fn(), getSeasonReport: vi.fn(), updateSeasonReport: vi.fn(), publishSeasonReport: vi.fn(), unpublishSeasonReport: vi.fn(),
  saveSeasonReportSection: vi.fn(), saveSeasonReportItem: vi.fn(), reorderSeasonReportEntries: vi.fn(), getEvents: vi.fn(),
  createSeasonReport: vi.fn(), getSeasonReportPdfLink: vi.fn(),
} } }))

function draft(overrides: Partial<SeasonReport> = {}): SeasonReport {
  return {
    id: 7, year: 2031, title: 'Sample season', subtitle: null, summary: 'Sample intro.', cover_image_url: null, published_at: null,
    published: false, pdf_public: false, pdf_available: false, pdf_attached: false, pdf_filename: null, highlights: [{ value: '9+', label: 'sample countries' }],
    sections: [{ id: 1, heading: 'Overview', body: 'Sample', position: 0 }, { id: 2, heading: 'Goals', body: null, position: 1 }],
    items: [], photos: [], content_revision: 3, ...overrides,
  }
}

function renderAdmin(readOnly: boolean, path = '/admin/reports?edit=7') {
  return render(
    <AdminAccessContext.Provider value={{ readOnly }}>
      <MemoryRouter initialEntries={[path]}><Routes><Route path="/admin/reports" element={<SeasonReportsAdmin />} /></Routes></MemoryRouter>
    </AdminAccessContext.Provider>
  )
}

beforeEach(() => {
  vi.mocked(api.admin.getSeasonReport).mockResolvedValue({ season_report: draft() })
  vi.mocked(api.admin.getEvents).mockResolvedValue({ events: [
    { id: 5, name: 'Sample Pro Cup', date: '2031-03-08', status: 'completed' },
    { id: 6, name: 'Unannounced Sample Cup', date: '2031-09-01', status: 'draft' },
  ] as never })
})
afterEach(cleanup)

it('lets viewers read and preview a draft without changing it', async () => {
  await act(async () => { renderAdmin(true) })
  expect(screen.getByRole('heading', { name: '2031 season report' })).toBeTruthy()
  expect(screen.getByText('Draft · not public')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Preview' }).getAttribute('href')).toBe('/admin/reports/7/preview')
  expect((screen.getByRole('button', { name: 'Publish' }) as HTMLButtonElement).disabled).toBe(true)
  expect(screen.getByLabelText('Title').matches(':disabled')).toBe(true)
  expect((screen.getByRole('button', { name: 'Add section' }) as HTMLButtonElement).disabled).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'View Overview' }))
  expect(screen.getByLabelText('Heading').matches(':disabled')).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  expect(screen.queryByLabelText('Heading')).toBeNull()
})

it('saves details, blocks publishing with unsaved changes, then publishes after confirmation', async () => {
  vi.mocked(api.admin.updateSeasonReport).mockImplementation(async (_id, data) => ({ season_report: draft({ title: data.title as string, content_revision: 4 }) }))
  vi.mocked(api.admin.publishSeasonReport).mockResolvedValue({ season_report: draft({ title: 'Renamed season', published: true }) })
  await act(async () => { renderAdmin(false) })

  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Renamed season' } })
  expect((screen.getByRole('button', { name: 'Publish' }) as HTMLButtonElement).disabled).toBe(true)
  expect(screen.getByText('Save your changes before publishing.')).toBeTruthy()
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Save' })) })
  expect(api.admin.updateSeasonReport).toHaveBeenCalledWith(7, expect.objectContaining({ title: 'Renamed season', highlights: [{ value: '9+', label: 'sample countries' }] }))

  fireEvent.click(screen.getByRole('button', { name: 'Publish' }))
  const dialog = screen.getByRole('alertdialog', { name: 'Publish report' })
  await act(async () => { fireEvent.click(within(dialog).getByRole('button', { name: 'Publish now' })) })
  expect(api.admin.publishSeasonReport).toHaveBeenCalledWith(7, 4)
  expect(api.getSeasonReportStatus).toHaveBeenCalled()
  expect(screen.getByText('Published')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Live page' }).getAttribute('href')).toBe('/reports/2031')
})

it('refuses to publish a version nobody reviewed: shows the message and reloads the latest', async () => {
  const message = 'This report changed since you loaded it. Review the latest version, then publish.'
  vi.mocked(api.admin.publishSeasonReport).mockRejectedValue(Object.assign(new Error(message), { status: 409 }))
  await act(async () => { renderAdmin(false) })
  vi.mocked(api.admin.getSeasonReport).mockResolvedValue({ season_report: draft({ title: 'Imported season', content_revision: 9 }) })

  fireEvent.click(screen.getByRole('button', { name: 'Publish' }))
  await act(async () => { fireEvent.click(within(screen.getByRole('alertdialog', { name: 'Publish report' })).getByRole('button', { name: 'Publish now' })) })
  expect(api.admin.publishSeasonReport).toHaveBeenCalledWith(7, 3)
  expect(screen.getByRole('alert').textContent).toContain(message)
  expect(screen.getByText('Draft · not public')).toBeTruthy()
  expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe('Imported season')

  vi.mocked(api.admin.publishSeasonReport).mockResolvedValue({ season_report: draft({ title: 'Imported season', published: true }) })
  fireEvent.click(screen.getByRole('button', { name: 'Publish' }))
  await act(async () => { fireEvent.click(within(screen.getByRole('alertdialog', { name: 'Publish report' })).getByRole('button', { name: 'Publish now' })) })
  expect(api.admin.publishSeasonReport).toHaveBeenLastCalledWith(7, 9)
  expect(screen.getByText('Published')).toBeTruthy()
})

it('reorders sections and adds a linked tournament to the timeline', async () => {
  vi.mocked(api.admin.reorderSeasonReportEntries).mockResolvedValue(undefined)
  vi.mocked(api.admin.saveSeasonReportItem).mockResolvedValue({ item: {} as never })
  await act(async () => { renderAdmin(false) })

  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Move Goals up' })) })
  expect(api.admin.reorderSeasonReportEntries).toHaveBeenCalledWith(7, 'sections', [2, 1])

  fireEvent.click(screen.getByRole('button', { name: 'Add timeline item' }))
  fireEvent.change(screen.getByLabelText('Event on this site'), { target: { value: '5' } })
  expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('Sample Pro Cup')
  fireEvent.change(screen.getByLabelText('Local attendance'), { target: { value: '2,000+' } })
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Save timeline item' })) })
  expect(api.admin.saveSeasonReportItem).toHaveBeenCalledWith(7, expect.objectContaining({ kind: 'tournament', event_id: 5, name: 'Sample Pro Cup', local_attendance: '2,000+' }), undefined)
})

it('creates a new draft from the list', async () => {
  vi.mocked(api.admin.getSeasonReports).mockResolvedValue({ season_reports: [] })
  vi.mocked(api.admin.createSeasonReport).mockResolvedValue({ season_report: draft() })
  await act(async () => { renderAdmin(false, '/admin/reports') })
  expect(screen.getByText(/No season reports yet/)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'New season report' }))
  fireEvent.change(screen.getByLabelText('Year'), { target: { value: '2031' } })
  let finish!: (value: { season_report: SeasonReport }) => void
  vi.mocked(api.admin.createSeasonReport).mockReturnValue(new Promise(resolve => { finish = resolve }))
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Create draft' })) })
  expect(screen.getByLabelText('Year').matches(':disabled')).toBe(true)
  expect(screen.getByLabelText('Title').matches(':disabled')).toBe(true)
  await act(async () => { finish({ season_report: draft() }) })
  expect(api.admin.createSeasonReport).toHaveBeenCalledWith({ year: 2031, title: '2031 season in review' })
  expect(screen.getByRole('heading', { name: '2031 season report' })).toBeTruthy()
})

it('never copies a draft event name into the report', async () => {
  vi.mocked(api.admin.saveSeasonReportItem).mockResolvedValue({ item: {} as never })
  await act(async () => { renderAdmin(false) })
  fireEvent.click(screen.getByRole('button', { name: 'Add timeline item' }))
  fireEvent.change(screen.getByLabelText('Event on this site'), { target: { value: '6' } })
  expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('')
  expect((screen.getByRole('button', { name: 'Save timeline item' }) as HTMLButtonElement).disabled).toBe(true)
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Sample autumn cup' } })
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Save timeline item' })) })
  expect(api.admin.saveSeasonReportItem).toHaveBeenCalledWith(7, expect.objectContaining({ event_id: 6, name: 'Sample autumn cup' }), undefined)
})

it('downloads the PDF through a short-lived admin link, never a stored URL', async () => {
  vi.mocked(api.admin.getSeasonReport).mockResolvedValue({ season_report: draft({ pdf_attached: true, pdf_filename: 'sample.pdf' }) })
  vi.mocked(api.admin.getSeasonReportPdfLink).mockResolvedValue({ url: 'https://files.example.test/signed?expires=300', expires_in: 300 })
  const assign = vi.fn()
  vi.stubGlobal('location', { ...window.location, assign })
  await act(async () => { renderAdmin(true) })
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'sample.pdf' })) })
  expect(api.admin.getSeasonReportPdfLink).toHaveBeenCalledWith(7)
  expect(assign).toHaveBeenCalledWith('https://files.example.test/signed?expires=300')
  vi.unstubAllGlobals()
})

it('asks before leaving with unsaved changes in any form', async () => {
  vi.mocked(api.admin.getSeasonReports).mockResolvedValue({ season_reports: [] })
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  await act(async () => { renderAdmin(false) })
  const unload = () => {
    const event = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(event)
    return event.defaultPrevented
  }
  expect(unload()).toBe(false)

  fireEvent.click(screen.getByRole('button', { name: 'Add section' }))
  fireEvent.change(screen.getByLabelText('Heading'), { target: { value: 'Sample impact' } })
  expect(unload()).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'All season reports' }))
  expect(confirm).toHaveBeenCalledTimes(1)
  expect(screen.getByRole('heading', { name: '2031 season report' })).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  fireEvent.change(screen.getByLabelText('Introduction'), { target: { value: 'Typed but not saved.' } })
  confirm.mockReturnValue(true)
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'All season reports' })) })
  expect(confirm).toHaveBeenCalledTimes(2)
  expect(screen.getByRole('heading', { name: 'Season reports' })).toBeTruthy()
  expect(unload()).toBe(false)
  confirm.mockRestore()
})

it('leaves a clean editor without asking', async () => {
  vi.mocked(api.admin.getSeasonReports).mockResolvedValue({ season_reports: [] })
  const confirm = vi.spyOn(window, 'confirm')
  await act(async () => { renderAdmin(false) })
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'All season reports' })) })
  expect(confirm).not.toHaveBeenCalled()
  expect(screen.getByRole('heading', { name: 'Season reports' })).toBeTruthy()
  confirm.mockRestore()
})

it('keeps "Publish now" off while any form has unsaved changes', async () => {
  vi.mocked(api.admin.publishSeasonReport).mockClear()
  await act(async () => { renderAdmin(false) })
  fireEvent.click(screen.getByRole('button', { name: 'Publish' }))
  const publishNow = within(screen.getByRole('alertdialog', { name: 'Publish report' })).getByRole('button', { name: 'Publish now' }) as HTMLButtonElement
  expect(publishNow.disabled).toBe(false)

  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Typed after opening' } })
  expect(publishNow.disabled).toBe(true)
  fireEvent.click(publishNow)
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Sample season' } })
  expect(publishNow.disabled).toBe(false)

  fireEvent.click(screen.getByRole('button', { name: 'Edit Overview' }))
  fireEvent.change(screen.getByLabelText('Text'), { target: { value: 'Sample, edited' } })
  expect(publishNow.disabled).toBe(true)
  expect(api.admin.publishSeasonReport).not.toHaveBeenCalled()
})

it('locks the forms while a publish is pending', async () => {
  let finish!: (value: { season_report: SeasonReport }) => void
  vi.mocked(api.admin.publishSeasonReport).mockReturnValue(new Promise(resolve => { finish = resolve }))
  await act(async () => { renderAdmin(false) })
  fireEvent.click(screen.getByRole('button', { name: 'Edit Overview' }))
  fireEvent.click(screen.getByRole('button', { name: 'Publish' }))
  await act(async () => { fireEvent.click(within(screen.getByRole('alertdialog', { name: 'Publish report' })).getByRole('button', { name: 'Publish now' })) })
  expect(screen.getByLabelText('Introduction').matches(':disabled')).toBe(true)
  expect(screen.getByLabelText('Heading').matches(':disabled')).toBe(true)
  await act(async () => { finish({ season_report: draft({ published: true }) }) })
  expect(screen.getByLabelText('Introduction').matches(':disabled')).toBe(false)
})

it('refills clean forms from a newer report and keeps typed text in dirty ones', async () => {
  vi.mocked(api.admin.saveSeasonReportItem).mockResolvedValue({ item: {} as never })
  await act(async () => { renderAdmin(false) })
  fireEvent.click(screen.getByRole('button', { name: 'Edit Overview' }))

  // Another admin retitled the report and edited the open section; this editor saves a timeline item.
  vi.mocked(api.admin.getSeasonReport).mockResolvedValue({ season_report: draft({
    title: 'Retitled elsewhere', content_revision: 4, sections: [{ id: 1, heading: 'Overview', body: 'Edited elsewhere', position: 0 }],
  }) })
  fireEvent.click(screen.getByRole('button', { name: 'Add timeline item' }))
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Sample welcome night' } })
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Save timeline item' })) })
  expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe('Retitled elsewhere')
  expect((screen.getByLabelText('Text') as HTMLTextAreaElement).value).toBe('Edited elsewhere')

  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'My unsaved title' } })
  fireEvent.change(screen.getByLabelText('Text'), { target: { value: 'My unsaved text' } })
  vi.mocked(api.admin.getSeasonReport).mockResolvedValue({ season_report: draft({
    title: 'Retitled again', content_revision: 5, sections: [{ id: 1, heading: 'Overview', body: 'Edited again', position: 0 }],
  }) })
  fireEvent.click(screen.getByRole('button', { name: 'Add timeline item' }))
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Sample closing night' } })
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Save timeline item' })) })
  expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe('My unsaved title')
  expect((screen.getByLabelText('Text') as HTMLTextAreaElement).value).toBe('My unsaved text')
})
