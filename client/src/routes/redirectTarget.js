/** Where to go after logging in: the page the visitor originally asked for, else the dashboard. */
export function redirectTarget(location) {
  const from = location.state?.from;
  return from?.pathname ? `${from.pathname}${from.search ?? ''}` : '/dashboard';
}
