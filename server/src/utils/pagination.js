export const DEFAULT_PAGE_LIMIT = 20;
export const MAX_PAGE_LIMIT = 100;

function toPositiveInt(value, fallback) {
  const number = Number.parseInt(value, 10);
  return Number.isInteger(number) && number > 0 ? number : fallback;
}

/**
 * Turns list query params into Mongo skip/limit/sort.
 * @param {object} query - request query (page, limit, sort)
 * @param {object} options
 * @param {string[]} options.allowedSort - whitelist, e.g. ['intentScore', '-intentScore']
 * @param {string} options.defaultSort - used when sort is missing or not whitelisted
 */
export function parsePagination(query = {}, { allowedSort = [], defaultSort = '-createdAt' } = {}) {
  const page = toPositiveInt(query.page, 1);
  const limit = Math.min(toPositiveInt(query.limit, DEFAULT_PAGE_LIMIT), MAX_PAGE_LIMIT);
  const sortKey = allowedSort.includes(query.sort) ? query.sort : defaultSort;
  const direction = sortKey.startsWith('-') ? -1 : 1;
  const field = sortKey.replace(/^-/, '');

  // _id as a tie-breaker keeps page boundaries stable when sort values are equal.
  const sort = field === '_id' ? { _id: direction } : { [field]: direction, _id: direction };

  return { page, limit, skip: (page - 1) * limit, sort };
}

export function buildMeta(total, page, limit) {
  return { page, limit, total, totalPages: Math.ceil(total / limit) };
}
