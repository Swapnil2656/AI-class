import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartCard } from './ChartCard.jsx';
import { AXIS_TICK, CHART_INK, INITIAL_SIZE, SERIES_COLORS, TOOLTIP_PROPS } from './chartTheme.js';

const ROW_HEIGHT = 34;
const CATEGORY_WIDTH = 136;
const MAX_LABEL = 20;
const identity = (v) => v;

/** Legend in series order, in the text ink; the swatch carries the colour. */
function ChartLegend({ series }) {
  return (
    <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-700" aria-hidden="true">
      {series.map((s, i) => (
        <li key={s.key} className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ backgroundColor: SERIES_COLORS[i] }} />
          {s.name}
        </li>
      ))}
    </ul>
  );
}

/**
 * Bar chart in a ChartCard. `rows` draws one horizontal bar per category (good for long names),
 * otherwise bars stand on the x-axis. One series: no legend (the title names it) and the value
 * at the end of each bar. Two series: a legend, and the values in the tooltip and the table.
 * `series` = [{ key, name }]; colours follow the series order.
 */
export function BarChartCard({
  data = [],
  categoryKey,
  categoryLabel,
  series,
  rows = false,
  formatValue = identity,
  formatCategory = identity,
  extraColumns = [],
  ...card
}) {
  const single = series.length === 1;
  // Long names are cut on the axis; the tooltip and the table show them in full.
  const shorten = (v) => {
    const text = String(formatCategory(v));
    return text.length > MAX_LABEL ? `${text.slice(0, MAX_LABEL - 1)}…` : text;
  };
  const empty = card.empty ?? data.every((d) => series.every((s) => !d[s.key]));
  const height = rows ? Math.max(120, data.length * ROW_HEIGHT * series.length + 32) : 240;
  const table = {
    columns: [
      { key: categoryKey, label: categoryLabel, format: formatCategory },
      ...series.map((s) => ({ key: s.key, label: s.name, format: formatValue })),
      ...extraColumns,
    ],
    rows: data,
  };

  const categoryAxis = {
    dataKey: categoryKey,
    type: 'category',
    tick: AXIS_TICK,
    tickFormatter: formatCategory,
    tickLine: false,
    axisLine: { stroke: CHART_INK.grid },
    interval: 0,
  };
  const valueAxis = {
    type: 'number',
    tick: AXIS_TICK,
    tickFormatter: formatValue,
    tickLine: false,
    axisLine: false,
    allowDecimals: false,
  };

  return (
    <ChartCard {...card} empty={empty} table={table}>
      {!single && <ChartLegend series={series} />}
      <div style={{ height }} aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%" initialDimension={INITIAL_SIZE}>
          <BarChart
            data={data}
            layout={rows ? 'vertical' : 'horizontal'}
            margin={{ top: 4, right: rows && single ? 48 : 8, bottom: 0, left: 0 }}
            barGap={2}
            barCategoryGap={rows ? 6 : '20%'}
          >
            <CartesianGrid stroke={CHART_INK.grid} horizontal={!rows} vertical={rows} />
            {rows ? (
              <>
                <XAxis {...valueAxis} hide={single} />
                <YAxis {...categoryAxis} width={CATEGORY_WIDTH} tickFormatter={shorten} />
              </>
            ) : (
              <>
                <XAxis {...categoryAxis} />
                <YAxis {...valueAxis} width={48} />
              </>
            )}
            <Tooltip
              {...TOOLTIP_PROPS}
              formatter={(v) => formatValue(v)}
              labelFormatter={formatCategory}
              // Same order as the legend (Recharts sorts by name otherwise).
              itemSorter={(item) => series.findIndex((s) => s.key === item.dataKey)}
            />
            {series.map((s, i) => (
              <Bar
                key={s.key}
                dataKey={s.key}
                name={s.name}
                fill={SERIES_COLORS[i]}
                maxBarSize={rows ? 18 : 28}
                radius={rows ? [0, 4, 4, 0] : [4, 4, 0, 0]}
                isAnimationActive={false}
              >
                {rows && single && (
                  <LabelList
                    dataKey={s.key}
                    position="right"
                    formatter={formatValue}
                    style={{ fill: CHART_INK.text, fontSize: 12 }}
                  />
                )}
              </Bar>
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}
