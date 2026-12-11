import { normalizeDomain } from '../../src/utils/domain.js';

describe('normalizeDomain', () => {
  it.each([
    ['https://www.Example.com/about', 'example.com'],
    ['http://abc-jewels.example:8080/x?y=1', 'abc-jewels.example'],
    ['abc-jewels.example', 'abc-jewels.example'],
    ['WWW.Shop.Co.In', 'shop.co.in'],
    ['priya@ABC-Jewels.example', 'abc-jewels.example'],
  ])('%s → %s', (input, expected) => {
    expect(normalizeDomain(input)).toBe(expected);
  });

  it.each([null, undefined, '', '   ', 'not a site', 'localhost', 'http://127.0.0.1', 42])(
    'returns null for %p',
    (input) => {
      expect(normalizeDomain(input)).toBeNull();
    },
  );
});
