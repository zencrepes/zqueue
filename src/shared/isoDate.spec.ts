import { isIsoDate } from './isoDate.js';

describe('isIsoDate', () => {
  it.each([
    '2026-11-26T10:00:00.000Z',
    '2026-12-02T10:00:00Z',
    '2026-11-26T12:00:00+02:00',
  ])('accepts %s', (value) => {
    expect(isIsoDate(value)).toBe(true);
  });

  it.each([
    'Nov 26 2026',
    '2026',
    '2026-11-26',
    '2026-11-26T10:00:00',
    '2026-02-31T10:00:00Z',
    '2026-11-26T24:00:00Z',
  ])('refuses %s', (value) => {
    expect(isIsoDate(value)).toBe(false);
  });
});
