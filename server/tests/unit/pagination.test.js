import {
  buildMeta,
  DEFAULT_PAGE_LIMIT,
  MAX_PAGE_LIMIT,
  parsePagination,
} from '../../src/utils/pagination.js';

describe('parsePagination', () => {
  it('uses defaults when nothing is given', () => {
    expect(parsePagination()).toEqual({
      page: 1,
      limit: DEFAULT_PAGE_LIMIT,
      skip: 0,
      sort: { createdAt: -1, _id: -1 },
    });
  });

  it('computes skip from page and limit', () => {
    expect(parsePagination({ page: '3', limit: '10' })).toMatchObject({
      page: 3,
      limit: 10,
      skip: 20,
    });
  });

  it(`caps limit at ${MAX_PAGE_LIMIT}`, () => {
    expect(parsePagination({ limit: '5000' }).limit).toBe(MAX_PAGE_LIMIT);
  });

  it('falls back on invalid page and limit values', () => {
    expect(parsePagination({ page: '-2', limit: 'abc' })).toMatchObject({
      page: 1,
      limit: DEFAULT_PAGE_LIMIT,
    });
  });

  it('only accepts whitelisted sort keys', () => {
    const options = { allowedSort: ['intentScore', '-intentScore'], defaultSort: 'name' };
    expect(parsePagination({ sort: '-intentScore' }, options).sort).toEqual({
      intentScore: -1,
      _id: -1,
    });
    expect(parsePagination({ sort: 'password' }, options).sort).toEqual({ name: 1, _id: 1 });
  });
});

describe('buildMeta', () => {
  it('returns page info with total pages rounded up', () => {
    expect(buildMeta(134, 2, 20)).toEqual({ page: 2, limit: 20, total: 134, totalPages: 7 });
  });

  it('returns zero pages for an empty result', () => {
    expect(buildMeta(0, 1, 20).totalPages).toBe(0);
  });
});
