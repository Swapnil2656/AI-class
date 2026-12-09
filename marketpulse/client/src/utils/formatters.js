const dateFormat = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

export function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : dateFormat.format(date);
}

// Revenue is stored in rupees (seed data and forms use ₹).
const currencyFormat = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});
const compactCurrencyFormat = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  notation: 'compact',
  maximumFractionDigits: 1,
});
const numberFormat = new Intl.NumberFormat('en-IN');

export function formatCurrency(value, { compact = false } = {}) {
  if (typeof value !== 'number' || Number.isNaN(value)) return '—';
  return (compact ? compactCurrencyFormat : currencyFormat).format(value);
}

export function formatNumber(value) {
  return typeof value === 'number' && !Number.isNaN(value) ? numberFormat.format(value) : '—';
}
