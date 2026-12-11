/**
 * Demo-site UI: shared header and footer, the "Simulate visitor" banner, and the enquiry form.
 * Tracking itself lives in tracker.js.
 */
(function () {
  'use strict';

  const tracker = window.MarketPulseTracker;
  const NAV = [
    ['index.html', 'Home'],
    ['product.html', 'Product'],
    ['pricing.html', 'Pricing'],
    ['about.html', 'About'],
    ['contact.html', 'Contact'],
  ];

  function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs || {})) {
      if (key === 'class') node.className = value;
      else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
      else node.setAttribute(key, value);
    }
    for (const child of children) node.append(child);
    return node;
  }

  // ---- Simulate-visitor banner (makes the demo repeatable without real visitors) ----
  function banner() {
    const status = el('p', { class: 'demo-status', role: 'status', 'aria-live': 'polite' });
    const input = el('input', {
      id: 'simulate-domain',
      name: 'domain',
      type: 'text',
      placeholder: 'e.g. abc-jewels.example',
      autocomplete: 'off',
      required: '',
    });
    const reset = el('button', { type: 'button', class: 'link-button' }, 'Reset visitor');

    function showCurrent() {
      const { domain } = tracker.state();
      status.textContent = domain
        ? `Browsing as a visitor from ${domain}.`
        : 'Browsing as an anonymous visitor.';
    }

    const form = el(
      'form',
      {
        class: 'demo-form',
        onsubmit: async (event) => {
          event.preventDefault();
          const domain = input.value.trim();
          if (!domain) return;
          status.textContent = 'Linking…';
          try {
            const result = await tracker.identify(domain);
            const linked = result.updated
              ? ` ${result.updated} earlier event${result.updated === 1 ? '' : 's'} linked.`
              : '';
            status.textContent = result.identified
              ? `Browsing as a visitor from ${domain}.${linked}`
              : `No company in MarketPulse has the domain ${domain} yet — visits stay anonymous until it is added.`;
            input.value = '';
          } catch (error) {
            status.textContent = `Could not simulate the visitor: ${error.message}`;
          }
        },
      },
      el('label', { for: 'simulate-domain' }, 'Simulate a visitor from'),
      input,
      el('button', { type: 'submit', class: 'button button-small' }, 'Simulate'),
    );
    reset.addEventListener('click', () => {
      tracker.reset();
      showCurrent();
      status.textContent = 'Started over as a new anonymous visitor.';
    });
    showCurrent();
    return el(
      'aside',
      { class: 'demo-banner', 'aria-label': 'Demo controls' },
      el('div', { class: 'container demo-inner' }, el('strong', {}, 'Demo'), form, status, reset),
    );
  }

  function header() {
    const current = document.body.dataset.nav;
    const links = NAV.map(([href, label]) =>
      el('li', {}, el('a', { href, ...(href === current && { 'aria-current': 'page' }) }, label)),
    );
    return el(
      'header',
      { class: 'site-header' },
      el(
        'div',
        { class: 'container header-inner' },
        el(
          'a',
          { href: 'index.html', class: 'brand' },
          el('span', { class: 'brand-mark' }, '◆'),
          'GemLedger ERP',
        ),
        el('nav', { 'aria-label': 'Main' }, el('ul', { class: 'nav' }, ...links)),
      ),
    );
  }

  function footer() {
    return el(
      'footer',
      { class: 'site-footer' },
      el(
        'div',
        { class: 'container footer-inner' },
        el(
          'p',
          {},
          '© 2026 GemLedger Software Pvt. Ltd. — a fictional company for the MarketPulse demo.',
        ),
        el(
          'p',
          {},
          el('a', { href: 'contact.html' }, 'Talk to sales'),
          ' · ',
          el('a', { href: 'pricing.html' }, 'Pricing'),
        ),
      ),
    );
  }

  // ---- Enquiry form ----
  const FIELD_IDS = {
    'metadata.name': 'enquiry-name',
    'metadata.email': 'enquiry-email',
    'metadata.phone': 'enquiry-phone',
    'metadata.companyName': 'enquiry-company',
    'metadata.message': 'enquiry-message',
  };

  function setFieldError(input, message) {
    const error = document.getElementById(`${input.id}-error`);
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
    if (error) error.textContent = message || '';
  }

  function checkField(input) {
    const value = input.value.trim();
    if (input.required && !value) return 'This field is required.';
    if (input.type === 'email' && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      return 'Enter a valid email address.';
    }
    if (input.name === 'name' && value && value.length < 2) return 'Enter your full name.';
    if (input.name === 'phone' && value && !/^\+?[0-9 ()-]{6,20}$/.test(value)) {
      return 'Enter a valid phone number.';
    }
    return '';
  }

  function enquiryForm(form) {
    const inputs = Array.from(form.querySelectorAll('input, textarea'));
    const status = form.querySelector('[data-form-status]');
    const button = form.querySelector('button[type="submit"]');

    inputs.forEach((input) =>
      input.addEventListener('input', () => {
        if (input.getAttribute('aria-invalid') === 'true') setFieldError(input, checkField(input));
      }),
    );

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      status.textContent = '';
      let firstInvalid = null;
      for (const input of inputs) {
        const message = checkField(input);
        setFieldError(input, message);
        if (message && !firstInvalid) firstInvalid = input;
      }
      if (firstInvalid) {
        firstInvalid.focus();
        return;
      }

      const values = Object.fromEntries(inputs.map((input) => [input.name, input.value.trim()]));
      const fields = { name: values.name, email: values.email };
      if (values.phone) fields.phone = values.phone;
      if (values.companyName) fields.companyName = values.companyName;
      if (values.message) fields.message = values.message;

      button.disabled = true;
      button.textContent = 'Sending…';
      try {
        await tracker.trackEnquiry(fields);
        form.hidden = true;
        const thanks = document.getElementById('enquiry-thanks');
        thanks.hidden = false;
        thanks.focus();
      } catch (error) {
        let mapped = false;
        for (const detail of error.details || []) {
          const input = document.getElementById(FIELD_IDS[detail.field]);
          if (input) {
            setFieldError(input, `This ${detail.message}.`);
            mapped = true;
          }
        }
        status.textContent = mapped
          ? 'Please correct the highlighted fields.'
          : 'Sorry, we could not send your enquiry. Please try again in a moment.';
      } finally {
        button.disabled = false;
        button.textContent = 'Send enquiry';
      }
    });
  }

  document.body.prepend(banner(), header());
  document.body.append(footer());
  const form = document.getElementById('enquiry-form');
  if (form) enquiryForm(form);
})();
