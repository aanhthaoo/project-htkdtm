// Biểu đồ chuỗi thời gian dùng chung (một hoặc nhiều đường).
// Ví dụ:
// <TimeSeriesChart
//   title="Mua/bán ròng theo nhóm nhà đầu tư"
//   data={rows}                       // [{ trade_date: "2026-11-27", foreign: -120.5, prop: 30 }]
//   xKey="trade_date"
//   series={[{ key: "foreign", label: "Khối ngoại" }, { key: "prop", label: "Tự doanh" }]}
//   valueFormatter={formatBn}
//   loading={loading} error={error}
// />
import { cloneElement } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import ChartState from "./ChartState";
import { SERIES_COLORS, formatDate, formatNumber } from "./format";

// Có width cố định thì vẽ thẳng; trong môi trường không có ResizeObserver (jsdom) tự gán width an toàn
function Sized({ width, height, children }) {
  if (width) return children;
  if (typeof ResizeObserver === "undefined") {
    return cloneElement(children, { width: 520, height });
  }
  return (
    <ResponsiveContainer width="100%" height={height}>
      {children}
    </ResponsiveContainer>
  );
}

export default function TimeSeriesChart({
  title,
  data = [],
  xKey = "trade_date",
  series = [],
  loading = false,
  error = null,
  height = 300,
  valueFormatter = formatNumber,
  zeroLine = true,
  width, // bỏ trống: tự co theo khung; truyền số (px) khi cần kích thước cố định, ví dụ trong test
  animate = true,
}) {
  const empty = !Array.isArray(data) || data.length === 0 || series.length === 0;
  const state = <ChartState loading={loading} error={error} empty={empty} height={height} />;
  const showState = loading || Boolean(error) || empty;

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      {title && <p className="mb-2 text-sm font-medium text-slate-700">{title}</p>}
      {showState ? (
        state
      ) : (
        <Sized width={width} height={height}>
          <LineChart width={width} height={height} data={data} margin={{ top: 8, right: 16, bottom: 8, left: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey={xKey} tickFormatter={formatDate} tick={{ fontSize: 12 }} minTickGap={24} />
            <YAxis tickFormatter={(v) => formatNumber(v, 0)} tick={{ fontSize: 12 }} width={64} />
            <Tooltip formatter={(v) => valueFormatter(v)} labelFormatter={formatDate} />
            {series.length > 1 && <Legend />}
            {zeroLine && <ReferenceLine y={0} stroke="#94a3b8" />}
            {series.map((s, i) => (
              <Line
                key={s.key}
                type="monotone"
                dataKey={s.key}
                name={s.label ?? s.key}
                stroke={s.color ?? SERIES_COLORS[i % SERIES_COLORS.length]}
                dot={false}
                strokeWidth={2}
                isAnimationActive={animate}
              />
            ))}
          </LineChart>
        </Sized>
      )}
    </div>
  );
}
