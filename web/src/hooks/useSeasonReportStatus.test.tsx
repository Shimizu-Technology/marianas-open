import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { resetSeasonReportStatusForTests, useSeasonReportStatus } from './useSeasonReportStatus'
import { api } from '../services/api'

vi.mock('../services/api', () => ({ api: { getSeasonReportStatus: vi.fn() } }))
afterEach(() => { cleanup(); resetSeasonReportStatusForTests() })

function Probe({ name }: { name: string }) {
  const status = useSeasonReportStatus()
  return <p>{name}:{status.visible ? status.latest?.year : 'hidden'}</p>
}

it('shares one status request between the header and the home page', async () => {
  vi.mocked(api.getSeasonReportStatus).mockResolvedValue({ visible: true, latest: { year: 2031, title: 'Sample' } })
  await act(async () => { render(<><Probe name="header" /><Probe name="home" /></>) })
  expect(screen.getByText('header:2031')).toBeTruthy()
  expect(screen.getByText('home:2031')).toBeTruthy()
  expect(api.getSeasonReportStatus).toHaveBeenCalledTimes(1)
})

it('stays hidden when the status request fails and retries on the next mount', async () => {
  vi.mocked(api.getSeasonReportStatus).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ visible: false, latest: null })
  await act(async () => { render(<Probe name="header" />) })
  expect(screen.getByText('header:hidden')).toBeTruthy()
  cleanup()
  await act(async () => { render(<Probe name="header" />) })
  expect(api.getSeasonReportStatus).toHaveBeenCalledTimes(2)
})
