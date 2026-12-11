// The JWT lives in localStorage (ADR-07) so a page reload keeps the session.
const KEY = 'marketpulse.token';

export const tokenStorage = {
  get: () => localStorage.getItem(KEY),
  set: (token) => localStorage.setItem(KEY, token),
  clear: () => localStorage.removeItem(KEY),
};
