import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartCard } from './ChartCard.jsx';
import { AXIS_TICK, CHART_INK, INITIAL_SIZE, SERIES_COLORS, TOOLTIP_PROPS } from './chartTheme.js';

const identity = (v) => v;

/** One series over time in a ChartCard; the tooltip follows the pointer along the x-axis. */
export function LineChartCard({
  data = [],
  xKey,
  xLabel,
  yKey,
  yLabel,
  formatX = identity,
  formatY = identity,
  ...card
}) {
  const empty = card.empty ?? data.every((d) => !d[yKey]);
  const table = {
    columns: [
      { key: xKey, label: xLabel, format: formatX },
      { key: yKey, label: yLabel, format: formatY },
    ],
    rows: data,
  };

  return (
    <ChartCard {...card} empty={empty} table={table}>
      <div className="h-60" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%" initialDimension={INITIAL_SIZE}>
          <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid stroke={CHART_INK.grid} vertical={false} />
            <XAxis
              dataKey={xKey}
              tick={AXIS_TICK}
              tickFormatter={formatX}
              tickLine={false}
              axisLine={{ stroke: CHART_INK.grid }}
              minTickGap={8}
            />
            <YAxis
              tick={AXIS_TICK}
              tickFormatter={formatY}
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
              width={40}
            />
            <Tooltip
              {...TOOLTIP_PROPS}
              cursor={{ stroke: CHART_INK.muted, strokeDasharray: '3 3' }}
              formatter={(v) => [formatY(v), yLabel]}
              labelFormatter={formatX}
            />
            <Line
              type="linear"
              dataKey={yKey}
              name={yLabel}
              stroke={SERIES_COLORS[0]}
              strokeWidth={2}
              dot={{ r: 4, fill: SERIES_COLORS[0], stroke: '#fff', strokeWidth: 2 }}
              activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}
