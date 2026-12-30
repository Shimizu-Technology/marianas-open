import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import MatDay from './MatDay';
import { matLabel } from './matShapes';

afterEach(cleanup);
const laid = (root: HTMLElement) => root.querySelectorAll('.mat-tile[data-on="true"]').length;

it('lays only the picked date when single days and ranges share the mat', () => {
  const all = ['30', '24–25', '--'];
  const { container, rerender } = render(<MatDay label="24–25" all={all} laid />);
  const alone = render(<MatDay label="24–25" laid />).container;
  expect(laid(container)).toBe(laid(alone));
  rerender(<MatDay label="30" all={all} laid />);
  expect(laid(container)).toBe(11 + 12);
  rerender(<MatDay label="--" all={all} laid />);
  expect(laid(container)).toBe(6);
});

it('keeps the tiles off the mat until it is seen', () => {
  expect(laid(render(<MatDay label="30" laid={false} />).container)).toBe(0);
});

it('reads one day, two days, two months and no date', () => {
  expect(matLabel('2027-02-05', null)).toBe('5');
  expect(matLabel('2027-01-30', '2027-01-30')).toBe('30');
  expect(matLabel('2027-04-24', '2027-04-25')).toBe('24–25');
  expect(matLabel('2027-04-30', '2027-05-01')).toBe('30–1');
  expect(matLabel('', null)).toBe('--');
});
