import { useState } from "react";
import { Link } from "react-router-dom";
import Alert from "../../components/Alert.jsx";
import Button from "../../components/Button.jsx";
import Card from "../../components/Card.jsx";
import DataTable from "../../components/DataTable.jsx";
import DecisionFlowBar from "../../components/DecisionFlowBar.jsx";
import GlossaryTip from "../../components/GlossaryTip.jsx";
import KpiCard from "../../components/KpiCard.jsx";
import PageHeader from "../../components/PageHeader.jsx";
import Spinner from "../../components/Spinner.jsx";
import useApi from "../../components/useApi.js";
import { askAssistant } from "../../components/chatBridge.js";
import { IconSparkles } from "../../components/icons.jsx";
import AccuracyChart from "./AccuracyChart.jsx";
import RecommendationTable from "./RecommendationTable.jsx";

const formatPercent = (value) =>
  value == null ? "—" : `${(value * 100).toFixed(2)}%`;

const formatNumber = (value) =>
  value == null
    ? "—"
    : Number(value).toLocaleString("vi-VN", {
        maximumFractionDigits: 2,
      });

function getNextMonday(value) {
  if (!value) return null;
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  const day = date.getUTCDay();
  const daysUntilMonday = (8 - day) % 7 || 7;
  date.setUTCDate(date.getUTCDate() + daysUntilMonday);
  return date.toISOString().slice(0, 10);
}

function FlowLabel({ value }) {
  if (value === "INFLOW") {
    return (
      <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
        Mua ròng
      </span>
    );
  }
  if (value === "OUTFLOW") {
    return (
      <span className="inline-flex items-center rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
        Bán ròng
      </span>
    );
  }
  return <span className="text-slate-400">—</span>;
}

export default function ForecastPage() {
  const [week, setWeek] = useState("");
  const [selectedWeek, setSelectedWeek] = useState("");
  const [filterError, setFilterError] = useState("");
  const [classFilter, setClassFilter] = useState("ALL");

  const forecast = useApi("/api/predictions", {
    params: selectedWeek ? { week: selectedWeek, horizon: 1 } : { horizon: 1 },
  });
  const f = forecast.data;
  const market = useApi("/api/market/overview");

  const latestTradeDate = market.data?.date;
  const nextForecastWeek = getNextMonday(latestTradeDate);
  const rows = [...(f?.items || [])].sort((a, b) => a.rank - b.rank);

  const isLiveForecast =
    Boolean(nextForecastWeek) &&
    !market.loading &&
    !market.error &&
    !f?.stub &&
    !f?.evaluated &&
    rows.length > 0 &&
    f?.target_week_start === nextForecastWeek;

  const isHistoricalForecast =
    Boolean(f?.evaluated) ||
    (Boolean(nextForecastWeek) &&
      Boolean(f?.target_week_start) &&
      f.target_week_start < nextForecastWeek);

  const inflow = rows.filter((row) => row.predicted_class === "INFLOW").length;
  const outflow = rows.filter((row) => row.predicted_class === "OUTFLOW").length;
  const evaluatedRows = rows.filter((r) => r.actual_class != null);
  const matchedRows = evaluatedRows.filter((r) => r.actual_class === r.predicted_class);

  const visibleRows =
    classFilter === "ALL"
      ? rows
      : rows.filter((row) => row.predicted_class === classFilter);

  function applyFilter(event) {
    event.preventDefault();
    if (week && new Date(`${week}T00:00:00`).getDay() !== 1) {
      setFilterError("Vui lòng chọn ngày thứ Hai.");
      return;
    }
    setFilterError("");
    setSelectedWeek(week);
  }

  function resetFilter() {
    setWeek("");
    setSelectedWeek("");
    setFilterError("");
  }

  return (
    <div className="space-y-6">
      <DecisionFlowBar currentStep={3} />

      <PageHeader
        eyebrow="Bước 3 · Dự báo AI & Giải trình minh bạch"
        title="Dự báo và khuyến nghị"
        subtitle="Dự báo dòng tiền khối ngoại theo ngành ICB cấp 2 kèm quy tắc hành động và lịch sử kiểm chứng"
        guide="Xem AI dự báo tuần tới khối ngoại mua/bán ròng ngành nào, hiểu rõ tín hiệu cấu thành và đối chiếu độ chính xác trong quá khứ."
      >
        <Button
          variant="soft"
          onClick={() =>
            askAssistant("Giải thích top ngành được dự báo mua ròng và khuyến nghị tuần này?")
          }
        >
          <IconSparkles className="h-4 w-4" />
          Hỏi AI về dự báo tuần này
        </Button>
      </PageHeader>

      {/* Sơ đồ 3 bước minh bạch: Dự báo từ đâu ra? */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <span className="inline-flex rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
            1. Dữ liệu đầu vào
          </span>
          <p className="mt-2 text-sm font-semibold text-slate-900">
            Dòng tiền + Tin tức + Vĩ mô
          </p>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Tổng hợp xu hướng mua/bán ngoại các tuần trước, điểm cảm xúc báo chí và biến động tỷ giá/DXY.
          </p>
        </div>

        <div className="rounded-2xl border border-brand-200/80 bg-gradient-to-br from-brand-50/60 to-white p-4 shadow-sm">
          <span className="inline-flex rounded-lg bg-brand-100 px-2 py-0.5 text-[11px] font-bold text-brand-700">
            2. Mô hình ML (Dự báo)
          </span>
          <p className="mt-2 text-sm font-semibold text-slate-900">
            Xác suất &amp; Quy mô ròng tuần tới
          </p>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Ước lượng xác suất khối ngoại mua ròng và quy mô (tỷ đồng) cho 19 ngành, xếp hạng từ 1 đến 19.
          </p>
        </div>

        <div className="rounded-2xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/60 to-white p-4 shadow-sm">
          <span className="inline-flex rounded-lg bg-indigo-100 px-2 py-0.5 text-[11px] font-bold text-indigo-700">
            3. Bộ quy tắc Khuyến nghị
          </span>
          <p className="mt-2 text-sm font-semibold text-slate-900">
            Hành động + Cảnh báo lệch pha
          </p>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Kết hợp dự báo ML với tín hiệu đảo chiều và độ lệch pha tin tức để phân loại Tăng / Giữ / Giảm.
          </p>
        </div>
      </div>

      {/* Bộ lọc tuần & trạng thái mô hình */}
      <Card
        title="Chọn kỳ dự báo & Trạng thái"
        subtitle="Chọn ngày thứ Hai của tuần cần xem hoặc đối chiếu lại dự báo các tuần lịch sử"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <form onSubmit={applyFilter} className="flex flex-wrap items-end gap-3">
            <div>
              <label
                htmlFor="forecast-week"
                className="mb-1 block text-xs font-semibold text-slate-600"
              >
                Tuần mục tiêu
              </label>
              <input
                id="forecast-week"
                type="date"
                value={week}
                onChange={(e) => setWeek(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-brand-500 focus:bg-white focus:outline-none"
              />
            </div>

            <Button type="submit">Xem dự báo</Button>
            <Button type="button" variant="secondary" onClick={resetFilter}>
              Tuần mới nhất
            </Button>
          </form>

          {f && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-slate-700">
                Tuần: <strong className="tabular-nums">{f.target_week_start || "—"}</strong>
              </span>
              <span className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-slate-700">
                Mô hình:{" "}
                <strong>
                  {f.model?.name || "—"} ({f.model?.version || "—"})
                </strong>
              </span>
              <span className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-slate-700">
                Chân trời: <strong>{f.horizon_weeks} tuần</strong>
              </span>
              {market.loading ? (
                <span className="rounded-full bg-slate-100 px-3 py-1 font-medium text-slate-600">
                  Đang kiểm tra trạng thái...
                </span>
              ) : isLiveForecast ? (
                <span className="rounded-full bg-emerald-100 px-3 py-1 font-semibold text-emerald-800">
                  ● Dự báo trực tiếp tuần kế tiếp
                </span>
              ) : isHistoricalForecast && !f.stub ? (
                <span className="rounded-full bg-brand-100 px-3 py-1 font-semibold text-brand-800">
                  {f.evaluated
                    ? "✓ Dự báo lịch sử (đã có thực tế đối chiếu)"
                    : "◷ Dự báo lịch sử"}
                </span>
              ) : (
                <span className="rounded-full bg-amber-100 px-3 py-1 font-semibold text-amber-800">
                  ⚠ Chưa có dự báo trực tiếp cho tuần {nextForecastWeek || "kế tiếp"}
                </span>
              )}
            </div>
          )}
        </div>

        {filterError && (
          <p role="alert" className="mt-2 text-sm text-rose-600">
            {filterError}
          </p>
        )}
      </Card>

      {forecast.loading && <Spinner />}

      {forecast.error && (
        <Alert kind="error" title="Không thể tải dữ liệu">
          <p>{forecast.error.message}</p>
          <Button variant="secondary" onClick={forecast.reload} className="mt-2">
            Thử lại
          </Button>
        </Alert>
      )}

      {!forecast.loading && !forecast.error && f && (
        <>
          {f.stub && (
            <Alert kind="warning" title="Dữ liệu minh họa">
              Chưa có kết quả dự báo thực tế.
            </Alert>
          )}

          {!market.loading &&
            !market.error &&
            nextForecastWeek &&
            !isLiveForecast &&
            rows.length > 0 && (
              <Alert kind="warning" title="Lưu ý thời điểm dữ liệu">
                Kết quả đang hiển thị thuộc tuần <strong>{f.target_week_start || "—"}</strong>{" "}
                (phiên thị trường mới nhất là {latestTradeDate}; tuần dự báo trực tiếp kế tiếp cần có là{" "}
                {nextForecastWeek}).
              </Alert>
            )}

          {!f.stub && !rows.length && (
            <Alert kind="info">Chưa có dự báo cho tuần đã chọn.</Alert>
          )}

          {/* KPI Tổng quan kỳ dự báo */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <KpiCard label="Tổng số ngành đánh giá" value={rows.length} glossaryKey="icb_l2" />
            <KpiCard
              label="Dự báo mua ròng"
              value={inflow}
              accent="up"
              subtext="Ngành có kỳ vọng hút vốn ngoại"
            />
            <KpiCard
              label="Dự báo bán ròng"
              value={outflow}
              accent="down"
              subtext="Ngành có áp lực rút vốn ngoại"
            />
            <KpiCard
              label="Độ chính xác tuần này"
              value={
                evaluatedRows.length
                  ? `${Math.round((matchedRows.length / evaluatedRows.length) * 100)}%`
                  : "Chờ thực tế"
              }
              subtext={
                evaluatedRows.length
                  ? `Đúng ${matchedRows.length}/${evaluatedRows.length} ngành`
                  : "Chưa kết thúc tuần mục tiêu"
              }
            />
          </div>

          {/* Bảng dự báo */}
          <Card
            title="Xếp hạng dòng tiền dự báo theo ngành"
            subtitle="Xếp hạng theo giá trị ròng dự báo từ mạnh nhất đến yếu nhất. Bấm vào tên ngành để xem dòng tiền lịch sử & top mã."
            actions={
              <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs">
                {[
                  { key: "ALL", label: `Tất cả (${rows.length})` },
                  { key: "INFLOW", label: `Mua ròng (${inflow})` },
                  { key: "OUTFLOW", label: `Bán ròng (${outflow})` },
                ].map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setClassFilter(opt.key)}
                    className={`rounded-lg px-2.5 py-1 font-medium transition ${
                      classFilter === opt.key
                        ? "bg-white text-brand-700 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            }
          >
            <DataTable
              rowKey="icb_l2_code"
              rows={visibleRows}
              empty="Không có dữ liệu dự báo cho tuần này."
              columns={[
                {
                  key: "rank",
                  label: "Hạng",
                  render: (row) => (
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700">
                      {row.rank}
                    </span>
                  ),
                },
                {
                  key: "name_vi",
                  label: "Ngành ICB",
                  render: (row) => (
                    <div>
                      <Link
                        to={`/sectors?code=${row.icb_l2_code}`}
                        className="font-semibold text-brand-700 hover:underline"
                      >
                        {row.name_vi}
                      </Link>
                      <span className="ml-2 text-xs text-slate-400">{row.icb_l2_code}</span>
                    </div>
                  ),
                },
                {
                  key: "predicted_class",
                  label: "Chiều dự báo",
                  render: (row) => <FlowLabel value={row.predicted_class} />,
                },
                {
                  key: "prob_inflow",
                  label: (
                    <span className="inline-flex items-center gap-1">
                      Xác suất mua ròng
                      <GlossaryTip term="prob_inflow" align="right" />
                    </span>
                  ),
                  align: "right",
                  render: (row) => {
                    const pct = row.prob_inflow != null ? Math.round(row.prob_inflow * 100) : 0;
                    return (
                      <div className="ml-auto flex w-32 items-center justify-end gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200">
                          <div
                            className={`h-full rounded-full ${
                              pct >= 50 ? "bg-emerald-500" : "bg-rose-400"
                            }`}
                            style={{ width: `${Math.max(4, Math.min(100, pct))}%` }}
                          />
                        </div>
                        <span className="w-16 text-right font-medium tabular-nums">
                          {formatPercent(row.prob_inflow)}
                        </span>
                      </div>
                    );
                  },
                },
                {
                  key: "predicted_net_bn",
                  label: "Ròng dự báo (tỷ)",
                  align: "right",
                  render: (row) => (
                    <span
                      className={`font-semibold ${
                        (row.predicted_net_bn ?? 0) >= 0 ? "text-up" : "text-down"
                      }`}
                    >
                      {formatNumber(row.predicted_net_bn)}
                    </span>
                  ),
                },
                {
                  key: "actual_class",
                  label: "Thực tế",
                  render: (row) => <FlowLabel value={row.actual_class} />,
                },
                {
                  key: "actual_net_bn",
                  label: "Ròng thực tế (tỷ)",
                  align: "right",
                  render: (row) => formatNumber(row.actual_net_bn),
                },
                {
                  key: "result",
                  label: "Đối chiếu",
                  render: (row) => {
                    if (row.actual_class == null) {
                      return <span className="text-xs text-slate-400">Chưa đánh giá</span>;
                    }
                    return row.actual_class === row.predicted_class ? (
                      <span className="inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                        ✓ Đúng
                      </span>
                    ) : (
                      <span className="inline-flex rounded-full bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700">
                        ✗ Sai
                      </span>
                    );
                  },
                },
                {
                  key: "actions",
                  label: "",
                  align: "right",
                  render: (row) => (
                    <div className="flex justify-end gap-2 text-xs">
                      <Link
                        to={`/stocks?sector=${row.icb_l2_code}`}
                        className="rounded-lg bg-slate-100 px-2 py-1 font-medium text-slate-700 hover:bg-slate-200"
                      >
                        Xem mã
                      </Link>
                      <button
                        type="button"
                        onClick={() =>
                          askAssistant(
                            `Giải thích dự báo tuần ${f.target_week_start || ""} của ngành ${row.name_vi}?`,
                          )
                        }
                        className="rounded-lg bg-brand-50 px-2 py-1 font-medium text-brand-700 hover:bg-brand-100"
                      >
                        Hỏi AI
                      </button>
                    </div>
                  ),
                },
              ]}
            />
            <p className="mt-3 text-xs text-slate-400">{f.disclaimer}</p>
          </Card>
        </>
      )}

      <RecommendationTable week={selectedWeek} />
      <AccuracyChart />
    </div>
  );
}
