// Chart colours. Series hues are slots 1–2 of the validated categorical palette (dataviz
// reference palette, checked for colour-blind separation); always assigned in this order.
// Text and grid use the app's slate inks, never a series colour.
export const SERIES_COLORS = Object.freeze(['#257de0', '#f47230']);

export const CHART_INK = Object.freeze({
  text: '#0f172a', // slate-900
  muted: '#64748b', // slate-500
  grid: '#e2e8f0', // slate-200
  cursor: '#f1f5f9', // slate-100
});

export const AXIS_TICK = Object.freeze({ fill: CHART_INK.muted, fontSize: 12 });

export const TOOLTIP_PROPS = Object.freeze({
  contentStyle: {
    borderRadius: 8,
    border: `1px solid ${CHART_INK.grid}`,
    fontSize: 12,
    color: CHART_INK.text,
  },
  labelStyle: { color: CHART_INK.text, fontWeight: 600 },
  itemStyle: { color: CHART_INK.text },
  cursor: { fill: CHART_INK.cursor },
});

// Recharts measures its parent; this first size keeps the chart drawable before (and without)
// a measurement, e.g. in tests.
export const INITIAL_SIZE = Object.freeze({ width: 480, height: 240 });
