// Biểu đồ cột dùng chung. Mặc định tô màu theo dấu: xanh mua ròng, đỏ bán ròng.
// Ví dụ top mã gom/xả (cột nằm ngang):
// <BarChart
//   title="Top mã khối ngoại mua/bán ròng"
//   data={rows}                 // [{ symbol: "FPT", net_value_bn: 85.2 }, ...]
//   xKey="symbol"
//   yKey="net_value_bn"
//   layout="vertical"
//   valueFormatter={formatBn}
// />
import { cloneElement } from "react";
import {
  Bar,
  CartesianGrid,
  Cell,
  BarChart as RechartsBarChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import ChartState from "./ChartState";
import { SERIES_COLORS, formatNumber, signColor } from "./format";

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

export default function BarChart({
  title,
  data = [],
  xKey,
  yKey,
  label,
  loading = false,
  error = null,
  height = 300,
  layout = "horizontal", // "horizontal": cột đứng; "vertical": cột nằm ngang (hợp cho top mã, ngành)
  colorBySign = true,
  color = SERIES_COLORS[0],
  valueFormatter = formatNumber,
  width, // bỏ trống: tự co theo khung; truyền số (px) khi cần kích thước cố định, ví dụ trong test
  animate = true,
}) {
  const empty = !Array.isArray(data) || data.length === 0 || !xKey || !yKey;
  const showState = loading || Boolean(error) || empty;
  const vertical = layout === "vertical";

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      {title && <p className="mb-2 text-sm font-medium text-slate-700">{title}</p>}
      {showState ? (
        <ChartState loading={loading} error={error} empty={empty} height={height} />
      ) : (
        <Sized width={width} height={height}>
          <RechartsBarChart
            width={width}
            height={height}
            data={data}
            layout={layout}
            margin={{ top: 8, right: 16, bottom: 8, left: 8 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            {vertical ? (
              <>
                <XAxis type="number" tickFormatter={(v) => formatNumber(v, 0)} tick={{ fontSize: 12 }} />
                <YAxis type="category" dataKey={xKey} tick={{ fontSize: 12 }} width={96} />
                <ReferenceLine x={0} stroke="#94a3b8" />
              </>
            ) : (
              <>
                <XAxis dataKey={xKey} tick={{ fontSize: 12 }} />
                <YAxis tickFormatter={(v) => formatNumber(v, 0)} tick={{ fontSize: 12 }} width={64} />
                <ReferenceLine y={0} stroke="#94a3b8" />
              </>
            )}
            <Tooltip formatter={(v) => valueFormatter(v)} />
            <Bar dataKey={yKey} name={label ?? yKey} fill={color} isAnimationActive={animate}>
              {colorBySign &&
                data.map((row, i) => <Cell key={`${row[xKey]}-${i}`} fill={signColor(row[yKey])} />)}
            </Bar>
          </RechartsBarChart>
        </Sized>
      )}
    </div>
  );
}
