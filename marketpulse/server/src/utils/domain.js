/**
 * Normalises a website URL, bare domain, or email address to a lowercase domain without "www.":
 *   "https://www.ABC-Jewels.com/about" → "abc-jewels.com"
 *   "abc-jewels.com"                   → "abc-jewels.com"
 *   "priya@abc-jewels.com"             → "abc-jewels.com"
 * Returns null when no valid domain can be found. Used for Company.domain and, from Task 07,
 * for matching tracked visitors to companies.
 */
export function normalizeDomain(input) {
  if (typeof input !== 'string') return null;
  let value = input.trim().toLowerCase();
  if (!value) return null;

  if (!value.includes('://') && value.includes('@'))
    value = value.slice(value.lastIndexOf('@') + 1);
  if (!/^[a-z][a-z0-9+.-]*:\/\//.test(value)) value = `http://${value}`;

  let hostname;
  try {
    hostname = new URL(value).hostname;
  } catch {
    return null;
  }

  hostname = hostname.replace(/^www\./, '');
  const isDomain = /^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(
    hostname,
  );
  return isDomain ? hostname : null;
}
