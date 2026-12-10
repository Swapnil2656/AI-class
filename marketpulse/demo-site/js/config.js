// Demo-site settings. Both values are public by design (architecture ADR-09, rule R7):
// the site key only marks requests as coming from this site and must equal the API's
// TRACKING_SITE_KEY. Never put a secret in this file.
window.MARKETPULSE_CONFIG = Object.freeze({
  API_URL: 'http://localhost:5000/api',
  SITE_KEY: 'gemledger-demo-public-key',
});
