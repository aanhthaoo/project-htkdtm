# Thư viện biểu đồ chung (TV3)

Cả nhóm dùng **một** thư viện biểu đồ duy nhất là `recharts` (ràng buộc R12). Không cài thêm thư viện biểu đồ khác; cần kiểu biểu đồ mới thì báo TV3 để thêm vào thư mục này.

## Thành phần

| Thành phần | Dùng cho | Props chính |
|------------|----------|-------------|
| `TimeSeriesChart` | Chuỗi theo ngày/tuần (dòng tiền, lũy kế, VN-Index) | `data`, `xKey`, `series=[{ key, label, color? }]`, `valueFormatter` |
| `BarChart` | So sánh ngành, top mã gom/xả | `data`, `xKey`, `yKey`, `layout` (`horizontal`/`vertical`), `colorBySign` |
| `ChartState` | Khung đang tải / lỗi / rỗng (đã có sẵn trong hai biểu đồ trên) | `loading`, `error`, `empty`, `height` |
| `format.js` | Định dạng số kiểu Việt và màu | `formatNumber`, `formatBn`, `formatPct`, `formatDate`, `signColor` |

Cả hai biểu đồ đều nhận `loading` và `error`; khi `data` rỗng tự hiện "Chưa có dữ liệu cho bộ lọc này".

## Quy ước

- Số kiểu Việt: `1.234,5`; tiền ghi `tỷ`, tỷ lệ ghi `%`; ngày `dd/mm/yyyy`.
- Màu: xanh `COLOR_UP` là mua ròng (dương), đỏ `COLOR_DOWN` là bán ròng (âm), giống quy ước 6 dashboard Superset.

## Ví dụ

```jsx
import { TimeSeriesChart, BarChart, formatBn } from "../components/charts";

<TimeSeriesChart
  title="Mua/bán ròng theo nhóm nhà đầu tư"
  data={rows}
  xKey="trade_date"
  series={[
    { key: "foreign", label: "Khối ngoại" },
    { key: "prop", label: "Tự doanh" },
  ]}
  valueFormatter={formatBn}
  loading={loading}
  error={error}
/>

<BarChart
  title="Top mã khối ngoại mua/bán ròng"
  data={topStocks}
  xKey="symbol"
  yKey="net_value_bn"
  layout="vertical"
  valueFormatter={formatBn}
/>
```

## Kiểm thử

`npm test` (trong `src/frontend/`) chạy `src/test/charts.test.jsx`: kiểm tra định dạng số và trạng thái tải/lỗi/rỗng.
