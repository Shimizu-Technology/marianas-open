import { expect, it } from 'vitest';
import { feeDeadlineStates, parseFeeDeadline, registrationHasClosed } from './feeDeadline';

const rows = ['Until November 21, 2026', 'Until January 3, 2027', 'Until January 3, 2027', 'Until January 13, 2027'];

it('reads only plain English deadlines', () => {
  expect(parseFeeDeadline('Until January 3, 2027')).toBe('2027-01-03');
  expect(parseFeeDeadline('Early bird')).toBeNull();
  expect(parseFeeDeadline('Until Januar 3, 2027')).toBeNull();
});

it('switches at midnight in the venue timezone, not the reader’s', () => {
  // 14:30 UTC on January 3 is already January 4 in Guam but still January 3 in Taipei.
  const now = new Date('2027-01-03T14:30:00Z');
  expect(feeDeadlineStates(rows, 'GU', now)).toEqual(['ended', 'ended', 'ended', 'now']);
  expect(feeDeadlineStates(rows, 'TW', now)).toEqual(['ended', 'now', 'now', 'later']);
});

it('marks nothing when a deadline or venue cannot be read, and no current fee after the last deadline', () => {
  expect(feeDeadlineStates([...rows, 'On site'], 'GU')).toBeNull();
  expect(feeDeadlineStates(rows, 'XX')).toBeNull();
  expect(feeDeadlineStates(rows, 'GU', new Date('2027-02-01T00:00:00Z'))).toEqual(['ended', 'ended', 'ended', 'ended']);
});

it('says registration is over only when every deadline can be read and has passed', () => {
  const event = { country_code: 'GU', registration_fee_sections: [{ rows: rows.map(deadline => ({ deadline })) }] };
  expect(registrationHasClosed(event, new Date('2027-01-13T12:00:00Z'))).toBe(false);
  expect(registrationHasClosed(event, new Date('2027-01-13T14:30:00Z'))).toBe(true);
  expect(registrationHasClosed({ country_code: 'GU', registration_fee_sections: [] })).toBe(false);
});
