import SupersetEmbed from "../../components/SupersetEmbed.jsx";
import { useState } from "react";
import Alert from "../../components/Alert.jsx";
import Button from "../../components/Button.jsx";
import Card from "../../components/Card.jsx";
import PageHeader from "../../components/PageHeader.jsx";
import Spinner from "../../components/Spinner.jsx";
import useApi from "../../components/useApi.js";
import MacroCorrelation from "./MacroCorrelation.jsx";

const dailyCodes = "USDVND,DXY,SP500,WTI,BRENT,GOLD,US10Y";
const monthlyCodes = "CPI_YOY,IIP_YOY,EXPORT_USD_BN,IMPORT_USD_BN";
const indicatorNames = {
  USDVND: "Tỷ giá USD/VND", DXY: "Chỉ số USD", SP500: "S&P 500",
  WTI: "Dầu thô WTI", BRENT: "Dầu thô Brent", GOLD: "Vàng", US10Y: "Lợi suất trái phiếu Mỹ 10 năm",
  CPI_YOY: "Lạm phát CPI", IIP_YOY: "Sản xuất công nghiệp",
  EXPORT_USD_BN: "Xuất khẩu", IMPORT_USD_BN: "Nhập khẩu",
};

function formatNumber(value) {
  return value == null ? "—" : value.toLocaleString("vi-VN", { maximumFractionDigits: 4 });
}

function MacroRows({ points, monthly, code }) {
  const [page, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(points.length / 20));
  const currentPage = Math.min(page, pageCount);
  const visiblePoints = points.slice().reverse().slice((currentPage - 1) * 20, currentPage * 20);
  return <>
    <tbody>
      {visiblePoints.map((point) => (
        <tr key={point.date} className="border-t border-slate-100">
          <td className="px-3 py-2"><time dateTime={point.date}>{point.date}</time></td>
          {monthly && <td className="px-3 py-2">
            {point.published_date ? <time dateTime={point.published_date}>{point.published_date}</time> : "Chưa có ngày công bố"}
          </td>}
          <td className="px-3 py-2 text-right tabular-nums">{formatNumber(point.value)}</td>
          <td className="px-3 py-2 text-right tabular-nums">{formatNumber(point.pct_change_prev)}</td>
        </tr>
      ))}
    </tbody>
    {pageCount > 1 && <tfoot><tr><td colSpan={monthly ? 4 : 3} className="pt-3">
      <nav aria-label={`Phân trang ${code}`} className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" aria-label={`Trang đầu ${code}`} disabled={currentPage === 1} onClick={() => setPage(1)}>Trang đầu</Button>
        <Button variant="secondary" aria-label={`Trang trước ${code}`} disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>Trang trước</Button>
        <span aria-live="polite">
          Trang {currentPage}/{pageCount} · {(currentPage - 1) * 20 + 1}–{Math.min(currentPage * 20, points.length)}/{points.length} kỳ · Mới nhất trước
        </span>
        <Button variant="secondary" aria-label={`Trang sau ${code}`} disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}>Trang sau</Button>
        <Button variant="secondary" aria-label={`Trang cuối ${code}`} disabled={currentPage === pageCount} onClick={() => setPage(pageCount)}>Trang cuối</Button>
      </nav>
    </td></tr></tfoot>}
  </>;
}

export default function MacroPage() {
  const [showDashboard, setShowDashboard] = useState(false);
  const [frequency, setFrequency] = useState("daily");
  const [indicator, setIndicator] = useState("");
  const [dateInputs, setDateInputs] = useState({ from: "", to: "" });
  const [dateFilters, setDateFilters] = useState({});
  const [invalidRange, setInvalidRange] = useState(false);
  const monthly = frequency === "monthly";
  const availableCodes = monthly ? monthlyCodes : dailyCodes;
  const { data, loading, error, reload } = useApi("/api/macro/series", {
    params: { codes: indicator || availableCodes, frequency, ...dateFilters },
  });
  const missingCodes = (indicator || availableCodes).split(",").filter((code) =>
    data && !data.series.some((series) => series.code === code && series.points.length > 0));
  function applyDates(event) {
    event.preventDefault();
    const reversed = Boolean(dateInputs.from && dateInputs.to && dateInputs.from > dateInputs.to);
    setInvalidRange(reversed);
    if (reversed) {
      event.currentTarget.elements.namedItem("to").focus();
      return;
    }
    setDateFilters({ ...dateInputs });
  }
  function clearDates() {
    setDateInputs({ from: "", to: "" });
    setDateFilters({});
    setInvalidRange(false);
  }
  return (
    <div className="space-y-4">
      <PageHeader title="Vĩ mô" subtitle="Các chỉ số vĩ mô và quốc tế" />
      <label className="flex items-center gap-2 text-sm">
        Kỳ dữ liệu
        <select value={frequency} onChange={(event) => {
          setFrequency(event.target.value);
          setIndicator("");
        }}
          className="rounded-md border border-slate-300 px-3 py-2">
          <option value="daily">Theo ngày</option>
          <option value="monthly">Theo tháng</option>
        </select>
      </label>
      <label className="flex items-center gap-2 text-sm">
        Chỉ số
        <select value={indicator} onChange={(event) => setIndicator(event.target.value)}
          className="rounded-md border border-slate-300 px-3 py-2">
          <option value="">Tất cả chỉ số</option>
          {availableCodes.split(",").map((code) => (
            <option key={code} value={code}>{indicatorNames[code]} ({code})</option>
          ))}
        </select>
      </label>
      <form onSubmit={applyDates} onReset={clearDates} className="flex flex-wrap items-end gap-2">
        <label className="grid gap-1 text-sm">
          Từ ngày
          <input type="date" name="from" value={dateInputs.from}
            onChange={(event) => setDateInputs({ ...dateInputs, from: event.target.value })}
            className="rounded-md border border-slate-300 px-3 py-2" />
        </label>
        <label className="grid gap-1 text-sm">
          Đến ngày
          <input type="date" name="to" value={dateInputs.to}
            onChange={(event) => setDateInputs({ ...dateInputs, to: event.target.value })}
            aria-invalid={invalidRange} aria-describedby={invalidRange ? "macro-date-error" : undefined}
            className="rounded-md border border-slate-300 px-3 py-2" />
        </label>
        <Button type="submit">Lọc chuỗi vĩ mô</Button>
        <Button type="reset" variant="secondary">Xóa khoảng ngày</Button>
        <Button type="button" variant="secondary" disabled={loading} onClick={reload}>
          Làm mới chuỗi vĩ mô
        </Button>
      </form>
      <p className="text-sm text-slate-500">
        Khoảng ngày áp dụng cho chuỗi chỉ số; dữ liệu tháng lọc theo ngày cuối kỳ,
        không theo ngày công bố. Tương quan bên dưới dùng cửa sổ phiên riêng.
      </p>
      {invalidRange && <Alert kind="error">
        <span id="macro-date-error">Đến ngày phải bằng hoặc sau Từ ngày.</span>
      </Alert>}
      {loading && <Spinner />}
      {error && (
        <Alert kind="error">
          Không tải được dữ liệu vĩ mô. <Button variant="secondary" onClick={reload}>Thử lại</Button>
        </Alert>
      )}
      {!loading && data?.series.length > 0 && missingCodes.length > 0 && (
        <Alert>Chưa có dữ liệu trong khoảng đang xem: {missingCodes.join(", ")}.</Alert>
      )}
      {!loading && data && (
        data.series.length === 0 ? <Alert>Chưa có dữ liệu chỉ số {monthly ? "theo tháng" : "theo ngày"}.</Alert> :
        data.series.map((series) => (
          <Card key={series.code} title={`${series.name_vi} (${series.code})`}>
            {series.points.length === 0 ? <p>Chưa có dữ liệu.</p> : (
              <div className="overflow-x-auto">
                <p className="mb-2 text-sm text-slate-500">
                  Dữ liệu có trong khoảng {series.points[0].date} đến {series.points.at(-1).date}
                  {monthly ? " (ngày cuối kỳ)" : ""}. Khoảng này không đảm bảo đủ mọi kỳ.
                </p>
                <table className="min-w-full text-sm">
                  <caption className="mb-2 text-left text-slate-500">
                    {series.unit ? `Đơn vị: ${series.unit}. ` : ""}Thay đổi so với kỳ trước tính bằng %.
                  </caption>
                  <thead className="bg-slate-100 text-slate-600">
                    <tr>
                      <th scope="col" className="px-3 py-2 text-left">{monthly ? "Ngày cuối kỳ" : "Ngày"}</th>
                      {monthly && <th scope="col" className="px-3 py-2 text-left">Ngày công bố</th>}
                      <th scope="col" className="px-3 py-2 text-right">Giá trị</th>
                      <th scope="col" className="px-3 py-2 text-right">Thay đổi (%)</th>
                    </tr>
                  </thead>
                  <MacroRows key={JSON.stringify([frequency, indicator, dateFilters])} points={series.points} monthly={monthly} code={series.code} />
                </table>
              </div>
            )}
          </Card>
        ))
      )}
      <Card>
        <h2 className="mb-3 font-semibold">Vĩ mô và khối ngoại</h2>
        <Button type="button" aria-expanded={showDashboard} onClick={() => setShowDashboard(!showDashboard)}>
          {showDashboard ? "Ẩn dashboard" : "Xem dashboard vĩ mô và khối ngoại"}
        </Button>
        {showDashboard && <SupersetEmbed dashboardKey="macro" height={1320} />}
      </Card>
      <MacroCorrelation codes={dailyCodes} indicatorNames={indicatorNames} />
    </div>
  );
}
