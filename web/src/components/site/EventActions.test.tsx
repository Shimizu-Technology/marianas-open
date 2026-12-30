import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Event } from '../../services/api';
import { EventActions, Registration } from './EventActions';

vi.mock('../../hooks/usePublicCopy', () => ({ usePublicCopy: () => ({ t: (key: string) => key, i18n: { language: 'en' } }) }));

const info = (value: string) => [{ label: 'Registration closes', value }];
const event = (changes: object) => ({
  status: 'upcoming', end_date: null, registration_opens_on: null, registration_info_items: [], registration_fee_sections: [], results_count: 0,
  registration_url_gi: 'https://asjjf.org/main/eventInfo/1', registration_url_nogi: 'https://asjjf.org/main/eventInfo/2', ...changes,
}) as unknown as Event;
// The four stops as published on December 30, 2026.
const copa = event({
  slug: 'copa', date: '2027-01-30', country_code: 'GU', registration_opens_on: '2026-10-31',
  registration_info_items: info('Thursday, January 21, 2027 at 11:59 PM (ChST). Registration may close earlier if divisions reach capacity.'),
  registration_fee_sections: [{ title: 'Gi', rows: [{ deadline: 'Until January 3, 2027' }, { deadline: 'Until January 21, 2027' }] }],
});
const tokyo = event({
  slug: 'tokyo', date: '2027-02-20', country_code: 'JP', registration_opens_on: '2026-10-16',
  registration_info_items: info('Wednesday, February 10, 2027 at 11:59 PM (JST).'),
  registration_fee_sections: [{ title: 'Gi', rows: [{ deadline: 'Until February 10, 2027' }] }],
});
const manila = event({ slug: 'manila', date: '2027-04-24', end_date: '2027-04-25', country_code: 'PH', registration_opens_on: '2027-01-01' });
const taiwan = event({ slug: 'taiwan', date: '2027-05-22', country_code: 'TW', registration_opens_on: '2027-01-01' });

const zone = process.env.TZ;
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { cleanup(); vi.useRealTimers(); process.env.TZ = zone; });

/** What a visitor is offered, in words, at a clock time in Guam. */
const offered = (stop: Event, guamTime: string, Shown: typeof EventActions | typeof Registration = EventActions) => {
  cleanup();
  vi.setSystemTime(new Date(`${guamTime}+10:00`));
  const { container } = render(<MemoryRouter><Shown event={stop} /></MemoryRouter>);
  return [...container.querySelectorAll('a, p')].map(node => node.textContent).join(' | ');
};
const REGISTER = 'calendar.registerGi | calendar.registerNogi';
const CLOSED = 'site.registrationClosed | site.checkAsjjfGi | site.checkAsjjfNogi';
const DETAILS = ' | calendar.details';

for (const viewer of ['Pacific/Guam', 'America/New_York']) {
  describe(`read in ${viewer}`, () => {
    beforeEach(() => { process.env.TZ = viewer; });

    it.each(['00:00:01', '12:00:00', '23:59:59'])('January 22 at %s in Guam: Copa has closed, the others are open', time => {
      expect(new Date('2027-01-22T00:00:01+10:00').getDate()).toBe(viewer === 'Pacific/Guam' ? 22 : 21);
      expect(offered(copa, `2027-01-22T${time}`)).toBe(CLOSED + DETAILS);
      expect([tokyo, manila, taiwan].map(stop => offered(stop, `2027-01-22T${time}`))).toEqual([1, 2, 3].map(() => REGISTER + DETAILS));
    });

    it.each(['00:00:01', '12:00:00', '23:59:59'])('January 30 at %s in Guam: Copa is on and never offers registration', time => {
      expect(offered(copa, `2027-01-30T${time}`)).toBe('journey.viewEvent');
      expect(offered({ ...copa, live_stream_active: true }, `2027-01-30T${time}`)).toBe('watch.watchNow' + DETAILS);
      expect(offered(copa, `2027-01-30T${time}`, Registration)).toBe('');
    });

    it.each(['2027-04-24T00:00:01', '2027-04-24T23:59:59', '2027-04-25T23:59:59'])('April 24 and 25 (%s): Manila is on, Copa and Tokyo are over', time => {
      expect(offered(manila, time)).toBe('journey.viewEvent');
      expect(offered({ ...copa, results_count: 12 }, time)).toBe('results.viewResults' + DETAILS);
      expect(offered(tokyo, time)).toBe('season.resultsPending' + DETAILS);
      expect(offered(taiwan, time)).toBe(REGISTER + DETAILS);
    });

    it.each(['00:00:01', '23:59:59'])('May 24 at %s in Guam: every stop is over', time => {
      for (const stop of [copa, tokyo, manila, taiwan]) {
        expect(offered(stop, `2027-05-24T${time}`)).toBe('season.resultsPending' + DETAILS);
        expect(offered({ ...stop, results_count: 5 }, `2027-05-24T${time}`)).toBe('results.viewResults' + DETAILS);
        expect(offered(stop, `2027-05-24T${time}`, Registration)).toBe('');
      }
    });
  });
}

it('says registration is coming until the opening day in Guam, then shows both buttons', () => {
  expect(offered(manila, '2026-12-31T23:59:59')).toBe('event.registrationComingSoon' + DETAILS);
  expect(offered(manila, '2027-01-01T00:00:00')).toBe(REGISTER + DETAILS);
  expect(offered({ ...manila, registration_not_open: true }, '2027-01-02T00:00:00')).toBe('event.registrationComingSoon' + DETAILS);
});

it('closes at midnight where the event is held', () => {
  expect(offered(copa, '2027-01-21T23:59:59', Registration)).toBe(REGISTER);
  // Tokyo is an hour behind Guam.
  expect(offered(tokyo, '2027-02-11T00:59:59', Registration)).toBe(REGISTER);
  expect(offered(tokyo, '2027-02-11T01:00:00', Registration)).toBe(CLOSED);
});

it('follows whichever published date is later, so a date staff extend in one place counts', () => {
  const extended = { ...copa, registration_info_items: info('Monday, January 25, 2027 at 11:59 PM (ChST)') };
  expect(offered(extended, '2027-01-25T23:59:59', Registration)).toBe(REGISTER);
  expect(offered(extended, '2027-01-26T00:00:00', Registration)).toBe(CLOSED);
  expect(offered({ ...copa, registration_fee_sections: [] }, '2027-01-22T00:00:00', Registration)).toBe(CLOSED);
  expect(offered({ ...copa, registration_info_items: [] }, '2027-01-22T00:00:00', Registration)).toBe(CLOSED);
});

it('keeps the plain words when there is no link, and the single link when Gi and No-Gi are not split', () => {
  const none = { ...copa, registration_url_gi: null, registration_url_nogi: null } as Event;
  expect(offered(none, '2027-01-22T00:00:00', Registration)).toBe('site.registrationClosed');
  expect(offered(none, '2027-01-02T00:00:00', Registration)).toBe('event.registrationComingSoon');
  const single = { ...none, registration_url: 'https://asjjf.org/main/eventInfo/9' };
  expect(offered(single, '2027-01-02T00:00:00', Registration)).toBe('calendar.register');
  expect(offered(single, '2027-01-22T00:00:00', Registration)).toBe('site.registrationClosed | site.checkAsjjf');
});

it('offers nothing but the details of a cancelled event', () => {
  expect(offered({ ...copa, status: 'cancelled' }, '2027-01-02T00:00:00')).toBe('calendar.details');
  expect(screen.getByRole('link').getAttribute('href')).toBe('/events/copa');
});
