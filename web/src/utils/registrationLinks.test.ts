import { expect, it } from 'vitest';
import { getRegistrationLinks } from './registrationLinks';

const manila = {
  registration_url_gi: 'https://asjjf.org/main/eventInfo/2211',
  registration_url_nogi: 'https://asjjf.org/main/eventInfo/2212',
  registration_not_open: false,
  registration_opens_on: '2027-01-01',
};

it('hides registration until its opening day in Guam, then shows both links by itself', () => {
  expect(getRegistrationLinks(manila, new Date('2026-12-31T13:59:59Z')).hasAny).toBe(false);
  expect(getRegistrationLinks(manila, new Date('2026-12-31T14:00:00Z'))).toMatchObject({
    gi: manila.registration_url_gi, nogi: manila.registration_url_nogi, hasDirect: true,
  });
});

it('hides registration while staff mark it as not open, whatever the date says', () => {
  expect(getRegistrationLinks({ ...manila, registration_not_open: true }, new Date('2027-02-01T00:00:00Z')).hasAny).toBe(false);
});

it('keeps the links of events that opened earlier or have no opening day', () => {
  const now = new Date('2026-12-30T00:00:00Z');
  expect(getRegistrationLinks({ ...manila, registration_opens_on: '2026-10-31' }, now).hasDirect).toBe(true);
  expect(getRegistrationLinks({ ...manila, registration_opens_on: null }, now).hasDirect).toBe(true);
});
