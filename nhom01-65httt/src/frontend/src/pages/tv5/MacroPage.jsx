import { useState } from "react";
import Alert from "../../components/Alert.jsx";
import Button from "../../components/Button.jsx";
import Card from "../../components/Card.jsx";
import PageHeader from "../../components/PageHeader.jsx";
import Spinner from "../../components/Spinner.jsx";
import SupersetEmbed from "../../components/SupersetEmbed.jsx";
import useApi from "../../components/useApi.js";
import MacroCorrelation from "./MacroCorrelation.jsx";

const dailyCodes = "USDVND,DXY,SP500,WTI,BRENT,GOLD,US10Y";
const monthlyCodes = "CPI_YOY,IIP_YOY,EXPORT_USD_BN,IMPORT_USD_BN";

const indicatorNames = {
  USDVND: "Tỷ giá USD/VND",
  DXY: "Chỉ số USD",
  SP500: "S&P 500",
  WTI: "Dầu thô WTI",
  BRENT: "Dầu thô Brent",
  GOLD: "Vàng",
  US10Y: "Lợi suất trái phiếu Mỹ 10 năm",
  CPI_YOY: "Lạm phát CPI",
  IIP_YOY: "Sản xuất công nghiệp",
  EXPORT_USD_BN: "Xuất khẩu",
  IMPORT_USD_BN: "Nhập khẩu",
};

const MACRO_HINTS = {
  USDVND:
    "Tỷ giá tăng nhanh thường khiến áp lực rút vốn ngoại ngắn hạn tăng lên do chi phí phòng ngừa tỷ giá.",
  DXY: "Đo sức mạnh đồng USD toàn cầu — DXY tăng cao thường hút dòng vốn quay về Mỹ khỏi các thị trường mới nổi.",
  SP500:
    "Phản ánh khẩu vị rủi ro của nhà đầu tư toàn cầu; chứng khoán Mỹ tích cực thường hỗ trợ tâm lý khối ngoại.",
  WTI: "Giá dầu thô Mỹ ảnh hưởng tới kỳ vọng lạm phát toàn cầu và nhóm ngành Dầu khí, Hóa chất, Vận tải.",
  BRENT:
    "Giá dầu chuẩn quốc tế — tác động trực tiếp đến biên lợi nhuận nhóm Dầu khí và áp lực giá nhiên liệu.",
  GOLD: "Tài sản trú ẩn khi bất ổn hoặc kỳ vọng lãi suất giảm; biến động mạnh báo hiệu tâm lý phòng thủ.",
  US10Y:
    "Lãi suất chuẩn dài hạn của Mỹ — US10Y tăng cao làm giảm sức hấp dẫn tương đối của cổ phiếu mới nổi.",
  CPI_YOY:
    "Thước đo lạm phát tiêu dùng trong nước; ảnh hưởng tới dư địa điều hành lãi suất của Ngân hàng Nhà nước.",
  IIP_YOY:
    "Chỉ số sản xuất công nghiệp phản ánh sức khỏe khu vực sản xuất và nhu cầu điện, nguyên vật liệu, cảng biển.",
  EXPORT_USD_BN:
    "Kim ngạch xuất khẩu hàng hóa — động lực cho nhóm Thủy sản, Dệt may, Gỗ, Công nghệ và Cảng biển.",
  IMPORT_USD_BN:
    "Kim ngạch nhập khẩu phản ánh nhu cầu nhập nguyên liệu đầu vào cho chu kỳ sản xuất kế tiếp.",
};

function formatNumber(value) {
  return value == null ? "—" : value.toLocaleString("vi-VN", { maximumFractionDigits: 4 });
}

function MiniSparkline({ points }) {
  const valid = points
    .map((p, idx) => ({ idx, val: p.value }))
    .filter((p) => p.val != null && !Number.isNaN(Number(p.val)));
  if (valid.length < 2) return null;

  const recent = valid.slice(-40);
  const values = recent.map((p) => Number(p.val));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const w = 160;
  const h = 42;
  const coords = recent
    .map((p, i) => {
      const px = (i / Math.max(recent.length - 1, 1)) * w;
      const py = h - 4 - ((Number(p.val) - min) / span) * (h - 8);
      return `${px.toFixed(1)},${py.toFixed(1)}`;
    })
    .join(" ");

  const up = values.at(-1) >= values[0];
  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      className="shrink-0 overflow-visible"
      aria-hidden="true"
    >
      <polyline
        fill="none"
        stroke={up ? "#16a34a" : "#dc2626"}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={coords}
      />
    </svg>
  );
}

function MacroRows({ points, monthly, code }) {
  const [page, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(points.length / 20));
  const currentPage = Math.min(page, pageCount);
  const visiblePoints = points.slice().reverse().slice((currentPage - 1) * 20, currentPage * 20);
  return (
    <>
      <tbody className="divide-y divide-slate-100 bg-white">
        {visiblePoints.map((point) => (
          <tr key={point.date} className="hover:bg-slate-50">
            <td className="px-3 py-2">
              <time dateTime={point.date}>{point.date}</time>
            </td>
            {monthly && (
              <td className="px-3 py-2">
                {point.published_date ? (
                  <time dateTime={point.published_date}>{point.published_date}</time>
                ) : (
                  "Chưa có ngày công bố"
                )}
              </td>
            )}
            <td className="px-3 py-2 text-right tabular-nums">{formatNumber(point.value)}</td>
            <td
              className={`px-3 py-2 text-right tabular-nums ${
                (point.pct_change_prev ?? 0) > 0
                  ? "text-up"
                  : (point.pct_change_prev ?? 0) < 0
                    ? "text-down"
                    : ""
              }`}
            >
              {formatNumber(point.pct_change_prev)}
            </td>
          </tr>
        ))}
      </tbody>
      {pageCount > 1 && (
        <tfoot>
          <tr>
            <td colSpan={monthly ? 4 : 3} className="bg-slate-50/70 px-3 pt-3 pb-2">
              <nav
                aria-label={`Phân trang ${code}`}
                className="flex flex-wrap items-center gap-2 text-xs sm:text-sm"
              >
                <Button
                  variant="secondary"
                  aria-label={`Trang đầu ${code}`}
                  disabled={currentPage === 1}
                  onClick={() => setPage(1)}
                >
                  Trang đầu
                </Button>
                <Button
                  variant="secondary"
                  aria-label={`Trang trước ${code}`}
                  disabled={currentPage === 1}
                  onClick={() => setPage(currentPage - 1)}
                >
                  Trang trước
                </Button>
                <span aria-live="polite" className="text-slate-600 tabular-nums">
                  Trang {currentPage}/{pageCount} · {(currentPage - 1) * 20 + 1}–
                  {Math.min(currentPage * 20, points.length)}/{points.length} kỳ · Mới nhất trước
                </span>
                <Button
                  variant="secondary"
                  aria-label={`Trang sau ${code}`}
                  disabled={currentPage === pageCount}
                  onClick={() => setPage(currentPage + 1)}
                >
                  Trang sau
                </Button>
                <Button
                  variant="secondary"
                  aria-label={`Trang cuối ${code}`}
                  disabled={currentPage === pageCount}
                  onClick={() => setPage(pageCount)}
                >
                  Trang cuối
                </Button>
              </nav>
            </td>
          </tr>
        </tfoot>
      )}
    </>
  );
}

export default function MacroPage() {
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

  const missingCodes = (indicator || availableCodes)
    .split(",")
    .filter(
      (code) =>
        data && !data.series.some((series) => series.code === code && series.points.length > 0),
    );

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
    <div className="space-y-6">
      <PageHeader
        eyebrow="Bối cảnh vĩ mô & Quốc tế"
        title="Vĩ mô"
        subtitle="Các chỉ số vĩ mô và quốc tế"
        guide="Hiểu bối cảnh tỷ giá, sức mạnh USD, lãi suất Mỹ và hàng hóa để giải thích vì sao khối ngoại tăng hoặc giảm giải ngân vào Việt Nam."
      />

      <Card
        title="Bộ lọc chuỗi chỉ số vĩ mô"
        subtitle="Khoảng ngày áp dụng cho chuỗi chỉ số; dữ liệu tháng lọc theo ngày cuối kỳ, không theo ngày công bố. Tương quan bên dưới dùng cửa sổ phiên riêng."
      >
        <div className="flex flex-wrap items-end gap-4">
          <label className="grid gap-1 text-xs font-semibold text-slate-600">
            Kỳ dữ liệu
            <select
              value={frequency}
              onChange={(event) => {
                setFrequency(event.target.value);
                setIndicator("");
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-800"
            >
              <option value="daily">Theo ngày</option>
              <option value="monthly">Theo tháng</option>
            </select>
          </label>

          <label className="grid gap-1 text-xs font-semibold text-slate-600">
            Chỉ số
            <select
              value={indicator}
              onChange={(event) => setIndicator(event.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-800"
            >
              <option value="">Tất cả chỉ số</option>
              {availableCodes.split(",").map((code) => (
                <option key={code} value={code}>
                  {indicatorNames[code]} ({code})
                </option>
              ))}
            </select>
          </label>

          <form onSubmit={applyDates} onReset={clearDates} className="flex flex-wrap items-end gap-2">
            <label className="grid gap-1 text-xs font-semibold text-slate-600">
              Từ ngày
              <input
                type="date"
                name="from"
                value={dateInputs.from}
                onChange={(event) =>
                  setDateInputs({ ...dateInputs, from: event.target.value })
                }
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-800"
              />
            </label>
            <label className="grid gap-1 text-xs font-semibold text-slate-600">
              Đến ngày
              <input
                type="date"
                name="to"
                value={dateInputs.to}
                onChange={(event) =>
                  setDateInputs({ ...dateInputs, to: event.target.value })
                }
                aria-invalid={invalidRange}
                aria-describedby={invalidRange ? "macro-date-error" : undefined}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-800"
              />
            </label>
            <Button type="submit">Lọc chuỗi vĩ mô</Button>
            <Button type="reset" variant="secondary">
              Xóa khoảng ngày
            </Button>
            <Button type="button" variant="secondary" disabled={loading} onClick={reload}>
              Làm mới chuỗi vĩ mô
            </Button>
          </form>
        </div>

        {invalidRange && (
          <Alert kind="error" className="mt-3">
            <span id="macro-date-error">Đến ngày phải bằng hoặc sau Từ ngày.</span>
          </Alert>
        )}
      </Card>

      <MacroCorrelation codes={dailyCodes} indicatorNames={indicatorNames} />

      {loading && <Spinner />}
      {error && (
        <Alert kind="error">
          Không tải được dữ liệu vĩ mô.{" "}
          <Button variant="secondary" onClick={reload} className="ml-2">
            Thử lại
          </Button>
        </Alert>
      )}
      {!loading && data?.series.length > 0 && missingCodes.length > 0 && (
        <Alert>Chưa có dữ liệu trong khoảng đang xem: {missingCodes.join(", ")}.</Alert>
      )}

      {!loading &&
        data &&
        (data.series.length === 0 ? (
          <Alert>
            Chưa có dữ liệu chỉ số {monthly ? "theo tháng" : "theo ngày"}.
          </Alert>
        ) : (
          <div className="space-y-5">
            {data.series.map((series) => {
              const latest = series.points.at(-1);
              const pct = latest?.pct_change_prev;
              const hint = MACRO_HINTS[series.code];
              return (
                <Card key={series.code} title={`${series.name_vi} (${series.code})`}>
                  {series.points.length === 0 ? (
                    <p className="text-sm text-slate-500">Chưa có dữ liệu.</p>
                  ) : (
                    <div className="space-y-4">
                      {/* Hero Strip: Giá trị mới nhất + Sparkline + Ý nghĩa cho nhà đầu tư */}
                      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/70 bg-slate-50/70 p-4">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline gap-3">
                            <span className="text-2xl font-bold text-slate-900 tabular-nums">
                              {formatNumber(latest?.value)}
                            </span>
                            {series.unit && (
                              <span className="text-xs font-medium text-slate-500">
                                {series.unit}
                              </span>
                            )}
                            {pct != null && (
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
                                  pct >= 0
                                    ? "bg-emerald-100 text-emerald-800"
                                    : "bg-rose-100 text-rose-800"
                                }`}
                              >
                                {pct >= 0 ? "+" : ""}
                                {formatNumber(pct)}% so với kỳ trước
                              </span>
                            )}
                          </div>
                          {hint && (
                            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                              <strong className="text-slate-800">Ý nghĩa đầu tư: </strong>
                              {hint}
                            </p>
                          )}
                        </div>
                        <MiniSparkline points={series.points} />
                      </div>

                      <div className="overflow-x-auto">
                        <p className="mb-2 text-xs text-slate-500">
                          Dữ liệu có trong khoảng {series.points[0].date} đến{" "}
                          {series.points.at(-1).date}
                          {monthly ? " (ngày cuối kỳ)" : ""}. Khoảng này không đảm bảo đủ mọi kỳ.
                        </p>
                        <table className="min-w-full overflow-hidden rounded-xl border border-slate-200/70 text-sm">
                          <caption className="mb-2 text-left text-xs text-slate-500">
                            {series.unit ? `Đơn vị: ${series.unit}. ` : ""}Thay đổi so với kỳ
                            trước tính bằng %.
                          </caption>
                          <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                            <tr>
                              <th scope="col" className="px-3 py-2.5 text-left">
                                {monthly ? "Ngày cuối kỳ" : "Ngày"}
                              </th>
                              {monthly && (
                                <th scope="col" className="px-3 py-2.5 text-left">
                                  Ngày công bố
                                </th>
                              )}
                              <th scope="col" className="px-3 py-2.5 text-right">
                                Giá trị
                              </th>
                              <th scope="col" className="px-3 py-2.5 text-right">
                                Thay đổi (%)
                              </th>
                            </tr>
                          </thead>
                          <MacroRows
                            key={JSON.stringify([frequency, indicator, dateFilters])}
                            points={series.points}
                            monthly={monthly}
                            code={series.code}
                          />
                        </table>
                      </div>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        ))}

      <Card
        title="Dashboard Vĩ mô và khối ngoại"
        subtitle="Biểu đồ Superset chuyên sâu đối chiếu biến động vĩ mô và dòng tiền khối ngoại"
      >
        <SupersetEmbed dashboardKey="macro" height={960} />
      </Card>
    </div>
  );
}
