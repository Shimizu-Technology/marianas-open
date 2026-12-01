import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { MemoryRouter, useNavigate } from 'react-router-dom'
import { invalidateSeasonReportStatus, resetSeasonReportStatusForTests, useSeasonReportStatus } from './useSeasonReportStatus'
import { api } from '../services/api'

vi.mock('../services/api', () => ({ api: { getSeasonReportStatus: vi.fn() } }))
beforeEach(() => { vi.mocked(api.getSeasonReportStatus).mockReset() })
afterEach(() => { cleanup(); resetSeasonReportStatusForTests() })

const PUBLISHED = { visible: true, latest: { year: 2031, title: 'Sample' } }
const HIDDEN = { visible: false, latest: null }

function Probe({ name }: { name: string }) {
  const status = useSeasonReportStatus()
  const navigate = useNavigate()
  return <p>{name}:{status.visible ? status.latest?.year : 'hidden'} <button onClick={() => navigate('/other')}>go-{name}</button></p>
}

const renderProbes = (...names: string[]) => render(<MemoryRouter>{names.map(name => <Probe key={name} name={name} />)}</MemoryRouter>)

it('shares one in-flight status request between the header and the home page', async () => {
  vi.mocked(api.getSeasonReportStatus).mockResolvedValue(PUBLISHED)
  await act(async () => { renderProbes('header', 'home') })
  expect(screen.getByText(/header:2031/)).toBeTruthy()
  expect(screen.getByText(/home:2031/)).toBeTruthy()
  expect(api.getSeasonReportStatus).toHaveBeenCalledTimes(1)
})

it('stays hidden when the request fails and rechecks on the next route change', async () => {
  vi.mocked(api.getSeasonReportStatus).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(PUBLISHED)
  await act(async () => { renderProbes('header') })
  expect(screen.getByText(/header:hidden/)).toBeTruthy()
  await act(async () => { fireEvent.click(screen.getByText('go-header')) })
  expect(screen.getByText(/header:2031/)).toBeTruthy()
  expect(api.getSeasonReportStatus).toHaveBeenCalledTimes(2)
})

it('rechecks when the window regains focus, so an unpublished report drops out of the nav', async () => {
  vi.mocked(api.getSeasonReportStatus).mockResolvedValueOnce(PUBLISHED).mockResolvedValueOnce(HIDDEN)
  await act(async () => { renderProbes('header') })
  expect(screen.getByText(/header:2031/)).toBeTruthy()
  await act(async () => { window.dispatchEvent(new Event('focus')) })
  expect(screen.getByText(/header:hidden/)).toBeTruthy()
})

it('an invalidation wins over a slower request that started earlier', async () => {
  let resolveSlow: (value: typeof PUBLISHED) => void = () => {}
  vi.mocked(api.getSeasonReportStatus)
    .mockImplementationOnce(() => new Promise(resolve => { resolveSlow = resolve }))
    .mockResolvedValueOnce(HIDDEN)
  await act(async () => { renderProbes('header') })
  await act(async () => { await invalidateSeasonReportStatus() })
  await act(async () => { resolveSlow(PUBLISHED) })
  expect(screen.getByText(/header:hidden/)).toBeTruthy()
})
