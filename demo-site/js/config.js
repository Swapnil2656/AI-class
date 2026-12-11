// Demo-site settings. Both values are public by design (architecture ADR-09, rule R7):
// the site key only marks requests as coming from this site and must equal the API's
// TRACKING_SITE_KEY. Never put a secret in this file.
//
// The site has no build step, so the API address is picked from where the page is served:
// a local copy talks to the local API, the deployed copy to the production API (Task 13).
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];
const PRODUCTION_API_URL = 'https://marketpulse-api.onrender.com/api';

window.MARKETPULSE_CONFIG = Object.freeze({
  API_URL: LOCAL_HOSTS.includes(window.location.hostname)
    ? 'http://localhost:5000/api'
    : PRODUCTION_API_URL,
  SITE_KEY: 'gemledger-demo-public-key',
});
