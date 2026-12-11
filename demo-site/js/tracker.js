/**
 * MarketPulse tracking script (Spec Module 4, architecture §3.4).
 *
 * - visitorId: one per browser (localStorage); sessionId: one per tab, renewed after 30 minutes
 *   without activity (sessionStorage).
 * - Every event gets a fresh UUID eventId. A failed send is retried once with the SAME eventId,
 *   so the server's unique index stores it once.
 * - The page event is sent on load from <body data-page-event="...">; links marked
 *   data-track="brochure" send brochure_download when clicked.
 * - identify(domain) links this visitor to a company; the domain is also sent with later events.
 *
 * Public API: window.MarketPulseTracker = { track, trackEnquiry, identify, reset, state }.
 */
(function () {
  'use strict';

  const config = window.MARKETPULSE_CONFIG;
  const SESSION_IDLE_MS = 30 * 60 * 1000;
  const RETRY_DELAY_MS = 1000;
  const KEYS = { visitor: 'mp.visitorId', domain: 'mp.domain', session: 'mp.session' };

  // crypto.randomUUID needs a secure context (https or localhost); fall back to random bytes.
  function uuid() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    const bytes = window.crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
    bytes[8] = (bytes[8] & 0x3f) | 0x80; // RFC 4122 variant
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  function visitorId() {
    let id = localStorage.getItem(KEYS.visitor);
    if (!id) {
      id = uuid();
      localStorage.setItem(KEYS.visitor, id);
    }
    return id;
  }

  function sessionId() {
    const now = Date.now();
    let session = null;
    try {
      session = JSON.parse(sessionStorage.getItem(KEYS.session));
    } catch {
      session = null;
    }
    if (!session || typeof session.id !== 'string' || now - session.lastSeen > SESSION_IDLE_MS) {
      session = { id: uuid(), lastSeen: now };
    }
    session.lastSeen = now;
    sessionStorage.setItem(KEYS.session, JSON.stringify(session));
    return session.id;
  }

  function post(path, body) {
    return fetch(`${config.API_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Site-Key': config.SITE_KEY },
      body: JSON.stringify(body),
      // Lets the request finish when the page is left (e.g. a brochure link opening a PDF).
      keepalive: true,
    });
  }

  const shouldRetry = (response) => response.status >= 500 || response.status === 429;
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  /** Sends once, then retries once with the identical body on a network or server error. */
  async function send(path, body) {
    let response;
    try {
      response = await post(path, body);
      if (!shouldRetry(response)) return response;
    } catch {
      // network error: fall through to the retry
    }
    await wait(RETRY_DELAY_MS);
    return post(path, body);
  }

  async function readResult(response) {
    const json = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(json.error?.message || `Request failed (${response.status})`);
      error.status = response.status;
      error.details = json.error?.details || [];
      throw error;
    }
    return json.data;
  }

  /** Records one event. Resolves with { eventId, duplicate }. */
  async function track(eventType, metadata) {
    const body = {
      eventId: uuid(),
      visitorId: visitorId(),
      sessionId: sessionId(),
      eventType,
      page: window.location.pathname,
    };
    const domain = localStorage.getItem(KEYS.domain);
    if (domain) body.domain = domain;
    if (metadata && Object.keys(metadata).length > 0) body.metadata = metadata;
    return readResult(await send('/activities', body));
  }

  /** The enquiry form: { name, email, phone, companyName, message }. */
  function trackEnquiry(fields) {
    return track('contact_form_submission', fields);
  }

  /** Links this visitor to a company domain. Resolves with { identified, updated }. */
  async function identify(domain) {
    const value = String(domain || '').trim();
    const result = await readResult(
      await send('/activities/identify', { visitorId: visitorId(), domain: value }),
    );
    // Kept even when no company matches yet, so events count once the company is added.
    localStorage.setItem(KEYS.domain, value);
    return result;
  }

  /** Starts over as a new anonymous visitor (for repeatable demos). */
  function reset() {
    localStorage.removeItem(KEYS.visitor);
    localStorage.removeItem(KEYS.domain);
    sessionStorage.removeItem(KEYS.session);
  }

  function state() {
    return {
      visitorId: localStorage.getItem(KEYS.visitor),
      domain: localStorage.getItem(KEYS.domain),
    };
  }

  function report(error) {
    // Tracking must never break the page; the console helps when checking the demo.
    console.warn('[MarketPulse tracker]', error.message);
  }

  function start() {
    const pageEvent = document.body.dataset.pageEvent;
    if (pageEvent) track(pageEvent, { title: document.title.slice(0, 200) }).catch(report);

    document.addEventListener('click', (event) => {
      const link = event.target.closest('a[data-track="brochure"]');
      if (!link) return;
      const file = (link.getAttribute('href') || '').split('/').pop().slice(0, 200);
      track('brochure_download', { file }).catch(report);
    });
  }

  window.MarketPulseTracker = Object.freeze({ track, trackEnquiry, identify, reset, state });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
