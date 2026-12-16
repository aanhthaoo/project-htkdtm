import { useState } from "react";
import { Link } from "react-router-dom";
import Alert from "../../components/Alert.jsx";
import Button from "../../components/Button.jsx";
import Card from "../../components/Card.jsx";
import DataTable from "../../components/DataTable.jsx";
import GlossaryTip from "../../components/GlossaryTip.jsx";
import Spinner from "../../components/Spinner.jsx";
import useApi from "../../components/useApi.js";
import { askAssistant } from "../../components/chatBridge.js";

const actionLabels = {
  increase: "Tăng tỷ trọng",
  decrease: "Giảm tỷ trọng",
  hold: "Giữ tỷ trọng",
};

const actionColors = {
  increase: "bg-emerald-100 text-emerald-800",
  decrease: "bg-rose-100 text-rose-800",
  hold: "bg-slate-100 text-slate-700",
};

const confidenceLabels = {
  high: "Cao",
  medium: "Trung bình",
  low: "Thấp",
};

const confidenceColors = {
  high: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  medium: "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
  low: "bg-slate-100 text-slate-600",
};

const SIGNAL_LABELS = {
  forecast_inflow: { text: "AI dự báo mua ròng", cls: "bg-emerald-50 text-emerald-700" },
  forecast_outflow: { text: "AI dự báo bán ròng", cls: "bg-rose-50 text-rose-700" },
  reversal_up: { text: "Đảo chiều sang gom", cls: "bg-indigo-50 text-indigo-700" },
  reversal_down: { text: "Đảo chiều sang xả", cls: "bg-orange-50 text-orange-700" },
  sentiment_up: { text: "Tin tức tích cực", cls: "bg-emerald-50 text-emerald-700" },
  sentiment_down: { text: "Tin tức tiêu cực", cls: "bg-rose-50 text-rose-700" },
  positive_news_outflow: { text: "Lệch pha: Tin tốt nhưng tiền ra", cls: "bg-amber-100 text-amber-800" },
  negative_news_inflow: { text: "Lệch pha: Tin xấu nhưng tiền vào", cls: "bg-amber-100 text-amber-800" },
};

const formatPercent = (value) =>
  value == null ? "—" : `${(Number(value) * 100).toFixed(2)}%`;

const formatScore = (value) => (value == null ? "—" : Number(value).toFixed(2));

function ActionLabel({ value }) {
  return (
    <span
      className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${
        actionColors[value] || "bg-slate-100 text-slate-700"
      }`}
    >
      {actionLabels[value] || value || "—"}
    </span>
  );
}

function ConfidenceLabel({ value }) {
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${
        confidenceColors[value] || "bg-slate-100 text-slate-600"
      }`}
    >
      {confidenceLabels[value] || value || "—"}
    </span>
  );
}

export default function RecommendationTable({ week = "" }) {
  const [actionFilter, setActionFilter] = useState("ALL");
  const { data, loading, error, reload } = useApi("/api/recommendations", {
    params: week ? { week } : {},
  });

  const rows = [...(data?.items || [])].sort(
    (a, b) => (b.score ?? 0) - (a.score ?? 0),
  );

  const increase = rows.filter((row) => row.action === "increase").length;
  const decrease = rows.filter((row) => row.action === "decrease").length;
  const hold = rows.filter((row) => row.action === "hold").length;
  const mismatchCount = rows.filter((row) => row.signal === "mismatch").length;

  const visibleRows = rows.filter((row) => {
    if (actionFilter === "ALL") return true;
    if (actionFilter === "mismatch") return row.signal === "mismatch";
    return row.action === actionFilter;
  });

  return (
    <Card
      title="Khuyến nghị hành động theo ngành & Giải trình tín hiệu"
      subtitle="Tổng hợp từ dự báo AI + tín hiệu đảo chiều dòng tiền + kiểm tra độ lệch pha tin tức"
      badge={
        data && (
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
            Tuần {data.week || "—"} · Quy tắc {data.rule_version || "—"}
          </span>
        )
      }
    >
      {loading && <Spinner />}

      {error && (
        <Alert kind="error">
          <p>{error.message || String(error)}</p>
          <Button variant="secondary" onClick={reload} className="mt-2">
            Thử lại
          </Button>
        </Alert>
      )}

      {!loading && !error && data && (
        <>
          {data.stub && (
            <Alert kind="warning" className="mb-4">
              Chưa có kết quả khuyến nghị thực tế.
            </Alert>
          )}

          {/* Bộ lọc & Thống kê khuyến nghị */}
          <div className="mb-4 grid gap-3 sm:grid-cols-4">
            <button
              type="button"
              onClick={() => setActionFilter(actionFilter === "increase" ? "ALL" : "increase")}
              className={`rounded-2xl border p-3.5 text-left transition ${
                actionFilter === "increase"
                  ? "border-emerald-400 bg-emerald-50 ring-2 ring-emerald-500/20"
                  : "border-emerald-200/80 bg-emerald-50/40 hover:bg-emerald-50"
              }`}
            >
              <p className="text-xs font-medium text-slate-600">Tăng tỷ trọng</p>
              <p className="mt-1 text-2xl font-bold text-emerald-700 tabular-nums">{increase}</p>
              <p className="text-[11px] text-slate-500">ngành (điểm ≥ 0,5)</p>
            </button>

            <button
              type="button"
              onClick={() => setActionFilter(actionFilter === "hold" ? "ALL" : "hold")}
              className={`rounded-2xl border p-3.5 text-left transition ${
                actionFilter === "hold"
                  ? "border-slate-400 bg-slate-100 ring-2 ring-slate-400/20"
                  : "border-slate-200/80 bg-slate-50/60 hover:bg-slate-100/70"
              }`}
            >
              <p className="text-xs font-medium text-slate-600">Giữ tỷ trọng</p>
              <p className="mt-1 text-2xl font-bold text-slate-700 tabular-nums">{hold}</p>
              <p className="text-[11px] text-slate-500">ngành (trung tính)</p>
            </button>

            <button
              type="button"
              onClick={() => setActionFilter(actionFilter === "decrease" ? "ALL" : "decrease")}
              className={`rounded-2xl border p-3.5 text-left transition ${
                actionFilter === "decrease"
                  ? "border-rose-400 bg-rose-50 ring-2 ring-rose-500/20"
                  : "border-rose-200/80 bg-rose-50/40 hover:bg-rose-50"
              }`}
            >
              <p className="text-xs font-medium text-slate-600">Giảm tỷ trọng</p>
              <p className="mt-1 text-2xl font-bold text-rose-700 tabular-nums">{decrease}</p>
              <p className="text-[11px] text-slate-500">ngành (điểm ≤ -0,5)</p>
            </button>

            <div
              className={`relative rounded-2xl border p-3.5 text-left transition ${
                actionFilter === "mismatch"
                  ? "border-amber-400 bg-amber-50 ring-2 ring-amber-500/20"
                  : "border-amber-200/80 bg-amber-50/40 hover:bg-amber-50"
              }`}
            >
              <button
                type="button"
                onClick={() => setActionFilter(actionFilter === "mismatch" ? "ALL" : "mismatch")}
                className="w-full pr-6 text-left"
              >
                <p className="text-xs font-medium text-amber-900">Cảnh báo lệch pha</p>
                <p className="mt-1 text-2xl font-bold text-amber-700 tabular-nums">{mismatchCount}</p>
                <p className="text-[11px] text-amber-800/80">ngành cần thận trọng</p>
              </button>
              <GlossaryTip term="mismatch" align="right" className="absolute right-3.5 top-3.5" />
            </div>
          </div>

          {actionFilter !== "ALL" && (
            <div className="mb-3 flex items-center justify-between text-xs text-slate-600">
              <span>Đang lọc {visibleRows.length} ngành phù hợp.</span>
              <button
                type="button"
                onClick={() => setActionFilter("ALL")}
                className="font-semibold text-brand-700 hover:underline"
              >
                Hiện tất cả 19 ngành
              </button>
            </div>
          )}

          {!rows.length ? (
            <Alert kind="info">Chưa có khuyến nghị cho tuần đang xem.</Alert>
          ) : (
            <DataTable
              rowKey="icb_l2_code"
              rows={visibleRows}
              columns={[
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
                      <span className="ml-1.5 text-xs text-slate-400">{row.icb_l2_code}</span>
                    </div>
                  ),
                },
                {
                  key: "action",
                  label: "Khuyến nghị",
                  render: (row) => <ActionLabel value={row.action} />,
                },
                {
                  key: "prob_inflow",
                  label: "Xác suất mua ròng",
                  align: "right",
                  render: (row) => formatPercent(row.prob_inflow),
                },
                {
                  key: "score",
                  label: "Điểm tổng hợp",
                  align: "right",
                  render: (row) => (
                    <span
                      className={`font-semibold ${
                        row.score > 0
                          ? "text-up"
                          : row.score < 0
                            ? "text-down"
                            : "text-slate-600"
                      }`}
                    >
                      {formatScore(row.score)}
                    </span>
                  ),
                },
                {
                  key: "confidence",
                  label: "Độ chắc chắn",
                  render: (row) => <ConfidenceLabel value={row.confidence} />,
                },
                {
                  key: "signals",
                  label: (
                    <span className="inline-flex items-center gap-1">
                      Tín hiệu cấu thành
                      <GlossaryTip term="reversal" />
                    </span>
                  ),
                  render: (row) => {
                    const list = row.signals || [];
                    if (list.length === 0 && (!row.signal || row.signal === "none")) {
                      return <span className="text-xs text-slate-400">Không có tín hiệu phụ</span>;
                    }
                    return (
                      <div className="flex flex-wrap gap-1">
                        {row.signal === "mismatch" && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                            ⚠ Lệch pha
                          </span>
                        )}
                        {list.map((signal, index) => {
                          const meta = SIGNAL_LABELS[signal];
                          return (
                            <span
                              key={index}
                              className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                                meta?.cls || "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {meta?.text || signal}
                            </span>
                          );
                        })}
                      </div>
                    );
                  },
                },
                {
                  key: "reason",
                  label: "Giải thích dễ hiểu",
                  render: (row) => (
                    <div className="max-w-xs space-y-1">
                      <p className="text-xs leading-relaxed text-slate-700">{row.reason || "—"}</p>
                      <button
                        type="button"
                        onClick={() =>
                          askAssistant(
                            `Vì sao ngành ${row.name_vi} có khuyến nghị ${actionLabels[row.action] || row.action}?`,
                          )
                        }
                        className="text-[11px] font-semibold text-brand-700 hover:underline"
                      >
                        Hỏi AI chi tiết →
                      </button>
                    </div>
                  ),
                },
              ]}
            />
          )}

          {/* Hướng dẫn đọc khuyến nghị — 2 cột rõ ràng, giữ đầy đủ kết quả backtest trung thực */}
          <div className="mt-5 grid gap-4 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 text-xs leading-relaxed text-slate-600 md:grid-cols-2">
            <div className="space-y-1.5">
              <h3 className="text-sm font-semibold text-slate-900">Cách đọc điểm khuyến nghị</h3>
              <p>
                Điểm tổng hợp cộng hưởng từ dự báo chiều dòng tiền, tín hiệu đảo chiều và cảm xúc tin ngành:
              </p>
              <ul className="space-y-1 pt-1">
                <li>
                  <strong className="text-emerald-700">Tăng tỷ trọng:</strong> Điểm từ 0,5 trở lên.
                </li>
                <li>
                  <strong className="text-slate-800">Giữ tỷ trọng:</strong> Điểm nằm giữa -0,5 và 0,5.
                </li>
                <li>
                  <strong className="text-rose-700">Giảm tỷ trọng:</strong> Điểm từ -0,5 trở xuống.
                </li>
              </ul>
              <p className="pt-1 text-slate-500">
                Các ngưỡng được xác định trước và không tinh chỉnh theo kết quả backtest.
              </p>
            </div>

            <div className="space-y-2">
              <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-amber-900">
                <strong>⚠ Cảnh báo lệch pha (mismatch):</strong> Cảm xúc tin tức và dòng tiền đang
                trái chiều. Khi đó tổng điểm được nhân 0,5 để giảm độ mạnh tín hiệu.
              </div>
              <p>
                Khuyến nghị giúp theo dõi hướng luân chuyển dòng tiền ngoại tuần sau, nhưng không
                mang lại lợi suất vượt trội sau phí so với mua đều 19 ngành (backtest ngoài mẫu
                147 tuần giai đoạn 2024–2026: danh mục lệch đạt -3,1% sau phí vs mua đều đạt +6,8%).
              </p>
              <p className="font-semibold text-slate-800">
                Đây là công cụ theo dõi dòng tiền, không phải tín hiệu sinh lời hay lời khuyên đầu tư.
              </p>
              <p className="text-[11px] text-slate-400">Nguồn: docs/ml_ket_qua.md, mục 5.</p>
            </div>
          </div>

          <p className="mt-3 text-xs text-slate-400">
            {data.disclaimer ||
              "Thông tin chỉ phục vụ học tập, không phải khuyến nghị đầu tư."}
          </p>
        </>
      )}
    </Card>
  );
}
