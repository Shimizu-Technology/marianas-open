import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useMemo } from 'react';
import { api, type Event } from '../services/api';
import { eventPhase } from '../utils/events';
import { EventsProvider, usePublicEvents } from './EventsContext';

vi.mock('../services/api', () => ({ api: { getEvents: vi.fn() } }));

/** Works out phases once per list, the way the calendar and the season mat do. */
function Phases() {
  const { events, loading } = usePublicEvents();
  const phases = useMemo(() => events.map(event => eventPhase(event)).join(), [events]);
  return <p>{loading ? 'loading' : phases}</p>;
}
const open = async (now: string) => {
  vi.setSystemTime(new Date(now));
  vi.mocked(api.getEvents).mockResolvedValue([{ slug: 'tokyo', status: 'upcoming', date: '2027-02-20', end_date: null } as Event]);
  await act(async () => { render(<EventsProvider><Phases /></EventsProvider>); });
};
const phase = () => screen.getByText(/upcoming|live|completed|loading/).textContent;

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

it('moves an open list to the next day at midnight in Guam without loading it again', async () => {
  await open('2027-02-19T13:30:00Z');
  expect(phase()).toBe('upcoming');
  await act(async () => { vi.advanceTimersByTime(31 * 60_000); });
  expect(phase()).toBe('live');
  await act(async () => { vi.advanceTimersByTime(24 * 3_600_000); });
  expect(phase()).toBe('completed');
  expect(api.getEvents).toHaveBeenCalledTimes(1);
});

it('catches up when a phone wakes after sleeping through midnight', async () => {
  await open('2027-02-20T13:30:00Z');
  expect(phase()).toBe('live');
  vi.setSystemTime(new Date('2027-02-20T22:00:00Z'));
  await act(async () => { document.dispatchEvent(new window.Event('visibilitychange')); });
  expect(phase()).toBe('completed');
});
