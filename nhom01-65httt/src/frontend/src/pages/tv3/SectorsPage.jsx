import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Alert from "../../components/Alert.jsx";
import Button from "../../components/Button.jsx";
import Card from "../../components/Card.jsx";
import DecisionFlowBar from "../../components/DecisionFlowBar.jsx";
import GlossaryTip from "../../components/GlossaryTip.jsx";
import KpiCard from "../../components/KpiCard.jsx";
import PageHeader from "../../components/PageHeader.jsx";
import Spinner from "../../components/Spinner.jsx";
import SupersetEmbed from "../../components/SupersetEmbed.jsx";
import useApi from "../../components/useApi.js";
import { askAssistant } from "../../components/chatBridge.js";
import { BarChart, formatBn, formatDate } from "../../components/charts";
import { IconSparkles } from "../../components/icons.jsx";

const SENTIMENT = {
  positive: { text: "Tích cực", className: "text-up", badge: "bg-emerald-50 text-emerald-700" },
  neutral: { text: "Trung tính", className: "text-slate-600", badge: "bg-slate-100 text-slate-700" },
  negative: { text: "Tiêu cực", className: "text-down", badge: "bg-rose-50 text-rose-700" },
};

const INVESTOR_LABELS = {
  FOREIGN: "Khối ngoại",
  PROP: "Tự doanh",
  OTHER_DOMESTIC: "Trong nước khác",
};

const ACTION_BADGE = {
  increase: { text: "Tăng tỷ trọng", cls: "bg-emerald-100 text-emerald-800" },
  decrease: { text: "Giảm tỷ trọng", cls: "bg-rose-100 text-rose-800" },
  hold: { text: "Giữ tỷ trọng", cls: "bg-slate-100 text-slate-700" },
};

function heatCellStyle(value, maxAbs) {
  if (value === null || value === undefined) return "bg-slate-50 text-slate-400";
  if (value === 0) return "bg-slate-50 text-slate-600";
  const ratio = Math.min(1, Math.abs(value) / Math.max(maxAbs, 1));
  if (value > 0) {
    if (ratio > 0.65) return "bg-emerald-600 text-white font-semibold";
    if (ratio > 0.3) return "bg-emerald-100 text-emerald-900 font-medium";
    return "bg-emerald-50/80 text-emerald-800";
  }
  if (ratio > 0.65) return "bg-rose-600 text-white font-semibold";
  if (ratio > 0.3) return "bg-rose-100 text-rose-900 font-medium";
  return "bg-rose-50/80 text-rose-800";
}

function deriveSectorTrend(values) {
  const clean = values.filter((v) => v !== null && v !== undefined);
  if (clean.length < 2) return { label: "Ít dữ liệu", cls: "bg-slate-100 text-slate-600" };
  const latest = clean.at(-1);
  const prev3 = clean.slice(-4, -1);
  const prevAvg = prev3.length ? prev3.reduce((s, x) => s + x, 0) / prev3.length : 0;
  if (latest > 0 && prevAvg < 0) {
    return { label: "Đảo chiều hút tiền", cls: "bg-indigo-50 text-indigo-700" };
  }
  if (latest > 0 && prevAvg >= 0) {
    return { label: "Hút tiền liên tục", cls: "bg-emerald-50 text-emerald-700" };
  }
  if (latest < 0 && prevAvg <= 0) {
    return { label: "Bị rút ròng", cls: "bg-rose-50 text-rose-700" };
  }
  return { label: "Chững lại", cls: "bg-amber-50 text-amber-800" };
}

// Chi tiết 360° một ngành: KPI dòng tiền + dự báo AI + biểu đồ 26 tuần + top mã dẫn dắt.
function SectorDetail({ code, investorType, prediction, recommendation }) {
  const navigate = useNavigate();
  const detail = useApi(`/api/sectors/${code}`, { params: { investor_type: investorType } });
  const d = detail.data;
  const weeks = d ? d.net_bn_by_week : [];
  const total = weeks.reduce((sum, w) => sum + (w.net_bn ?? 0), 0);
  const last4 = weeks.slice(-4).reduce((sum, w) => sum + (w.net_bn ?? 0), 0);
  const sentiment = d?.sentiment_label ? SENTIMENT[d.sentiment_label] : null;
  const actionMeta = recommendation?.action ? ACTION_BADGE[recommendation.action] : null;

  return (
    <Card
      title={d ? `${d.name_vi} (${d.icb_l2_code})` : `Chi tiết ngành ${code}`}
      subtitle={`Phân tích 360° dòng tiền ${INVESTOR_LABELS[investorType]} · Dự báo AI · Top cổ phiếu`}
      actions={
        d && (
          <Button
            variant="soft"
            className="px-3 py-1.5 text-xs"
            onClick={() =>
              askAssistant(
                `Phân tích dòng tiền và dự báo tuần tới của ngành ${d.name_vi} (${d.icb_l2_code})?`,
              )
            }
          >
            <IconSparkles className="h-3.5 w-3.5" />
            Hỏi AI
          </Button>
        )
      }
    >
      {detail.loading && <Spinner />}
      {detail.error && <Alert kind="error">{detail.error.message}</Alert>}
      {d && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <KpiCard
              label={`Ròng ${weeks.length} tuần`}
              value={formatBn(total, 0)}
              accent={total >= 0 ? "up" : "down"}
            />
            <KpiCard
              label="4 tuần gần nhất"
              value={formatBn(last4, 0)}
              accent={last4 >= 0 ? "up" : "down"}
            />
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-slate-500">Cảm xúc tin</p>
                <GlossaryTip term="sentiment" align="right" />
              </div>
              <p
                className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-sm font-semibold ${
                  sentiment ? sentiment.badge : "bg-slate-100 text-slate-400"
                }`}
              >
                {sentiment ? sentiment.text : "Chưa có tin"}
              </p>
            </div>
          </div>

          {/* Cầu nối sang Dự báo AI & Khuyến nghị */}
          {(prediction || recommendation) && (
            <div className="rounded-2xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/70 to-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-indigo-700">
                  <IconSparkles className="h-3.5 w-3.5" />
                  <span>Dự báo khối ngoại tuần tới</span>
                </div>
                {actionMeta && (
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${actionMeta.cls}`}>
                    {actionMeta.text}
                  </span>
                )}
              </div>

              {prediction && (
                <div className="mt-2 flex flex-wrap items-baseline gap-4 text-sm">
                  <span
                    className={`font-bold ${
                      prediction.predicted_class === "INFLOW" ? "text-up" : "text-down"
                    }`}
                  >
                    {prediction.predicted_class === "INFLOW" ? "Dự báo Mua ròng" : "Dự báo Bán ròng"}
                  </span>
                  <span className="text-slate-600 tabular-nums">
                    Xác suất mua ròng: <strong>{(prediction.prob_inflow * 100).toFixed(1)}%</strong>
                  </span>
                  <span className="text-slate-600 tabular-nums">
                    Quy mô: <strong>{formatBn(prediction.predicted_net_bn, 1)}</strong>
                  </span>
                </div>
              )}

              {recommendation?.reason && (
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  <strong>Lý do:</strong> {recommendation.reason}
                </p>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-4 text-xs">
                <Link to="/forecast" className="font-semibold text-indigo-700 hover:underline">
                  Xem giải trình mô hình &amp; so sánh 19 ngành →
                </Link>
                <Link to={`/news?sector=${d.icb_l2_code}`} className="font-semibold text-brand-700 hover:underline">
                  Đọc tin tức ngành này →
                </Link>
              </div>
            </div>
          )}

          <BarChart
            title={`Dòng tiền ${INVESTOR_LABELS[investorType]} theo tuần (tỷ đồng)`}
            data={weeks.map((w) => ({ ...w, week: formatDate(w.week_start_date) }))}
            xKey="week"
            yKey="net_bn"
            label="Ròng"
            valueFormatter={formatBn}
            height={220}
          />

          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-800">
                Mã dẫn dắt dòng tiền 4 tuần gần nhất
              </p>
              <Link
                to={`/stocks?sector=${d.icb_l2_code}`}
                className="text-xs font-semibold text-brand-700 hover:underline"
              >
                Lọc tất cả mã ngành →
              </Link>
            </div>
            <BarChart
              data={d.top_stocks}
              xKey="symbol"
              yKey="net_bn"
              label="Ròng"
              layout="vertical"
              valueFormatter={formatBn}
              height={190}
            />
            {d.top_stocks?.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-2">
                {d.top_stocks.map((s) => (
                  <button
                    key={s.symbol}
                    type="button"
                    onClick={() => navigate(`/stocks/${s.symbol}`)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-800 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
                  >
                    <span>{s.symbol}</span>
                    <span className={`tabular-nums ${s.net_bn >= 0 ? "text-up" : "text-down"}`}>
                      {s.net_bn >= 0 ? "+" : ""}
                      {s.net_bn.toLocaleString("vi-VN", { maximumFractionDigits: 1 })} tỷ
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <p className="text-xs text-slate-400">{d.disclaimer}</p>
        </div>
      )}
    </Card>
  );
}

// Phân tích ngành (TV3): Bản đồ nhiệt Master-Detail + tab Báo cáo BI Superset.
export default function SectorsPage() {
  const [params, setParams] = useSearchParams();
  const urlCode = params.get("code");
  const [tab, setTab] = useState("interactive");
  const [investorType, setInvestorType] = useState("FOREIGN");
  const [granularity, setGranularity] = useState("week");
  const [selectedCode, setSelectedCode] = useState(null);

  const flow = useApi("/api/sectors/flow", {
    params: { granularity, investor_type: investorType },
  });
  const recs = useApi("/api/recommendations");
  const preds = useApi("/api/predictions", { params: { horizon: 1 } });

  const f = flow.data;
  const recent = useMemo(() => (f ? f.periods.slice(-6) : []), [f]);
  const offset = f ? f.periods.length - recent.length : 0;

  const recByCode = useMemo(() => {
    const map = {};
    for (const r of recs.data?.items || []) map[r.icb_l2_code] = r;
    return map;
  }, [recs.data]);

  const predByCode = useMemo(() => {
    const map = {};
    for (const p of preds.data?.items || []) map[p.icb_l2_code] = p;
    return map;
  }, [preds.data]);

  const maxAbsCell = useMemo(() => {
    if (!f) return 1;
    let maxVal = 1;
    for (const s of f.sectors) {
      for (const v of s.net_bn.slice(offset)) {
        if (v !== null && v !== undefined) maxVal = Math.max(maxVal, Math.abs(v));
      }
    }
    return maxVal;
  }, [f, offset]);

  const activeCode = useMemo(() => {
    if (!f?.sectors?.length) return null;
    if (selectedCode && f.sectors.some((s) => s.icb_l2_code === selectedCode)) {
      return selectedCode;
    }
    if (urlCode && f.sectors.some((s) => s.icb_l2_code === urlCode)) {
      return urlCode;
    }
    const sorted = f.sectors
      .slice()
      .sort(
        (a, b) =>
          Math.abs(b.net_bn.at(-1) ?? 0) - Math.abs(a.net_bn.at(-1) ?? 0),
      );
    return sorted[0]?.icb_l2_code ?? null;
  }, [f, selectedCode, urlCode]);

  function chooseSector(code) {
    setSelectedCode(code);
    setParams({ code }, { replace: true });
  }

  return (
    <div className="space-y-5">
      <DecisionFlowBar currentStep={2} />

      <PageHeader
        eyebrow="Bước 2 · Soi dòng tiền theo ngành"
        title="Phân tích ngành"
        subtitle="Theo dõi dòng tiền luân chuyển qua 19 ngành ICB cấp 2 và chọn ngành đang hút vốn"
        guide="Màu xanh đậm là dòng tiền mua ròng mạnh, màu đỏ đậm là bán ròng mạnh. Bấm một ngành để xem chi tiết, dự báo và top mã."
      >
        <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs">
          <button
            type="button"
            onClick={() => setTab("interactive")}
            className={`rounded-lg px-3 py-1.5 font-semibold transition ${
              tab === "interactive"
                ? "bg-white text-brand-700 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Bản đồ nhiệt &amp; 360°
          </button>
          <button
            type="button"
            onClick={() => setTab("superset")}
            className={`rounded-lg px-3 py-1.5 font-semibold transition ${
              tab === "superset"
                ? "bg-white text-brand-700 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Báo cáo BI (Superset)
          </button>
        </div>
      </PageHeader>

      {tab === "interactive" ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-sm">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
                <span>Nhóm tiền:</span>
                <GlossaryTip term="icb_l2" />
              </div>
              <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs">
                {Object.entries(INVESTOR_LABELS).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setInvestorType(key)}
                    className={`rounded-lg px-3 py-1 font-medium transition ${
                      investorType === key
                        ? "bg-white text-brand-700 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="font-medium text-slate-600">Khung kỳ:</span>
              {[
                { key: "week", label: "Theo tuần" },
                { key: "day", label: "Theo ngày" },
                { key: "month", label: "Theo tháng" },
              ].map((g) => (
                <button
                  key={g.key}
                  type="button"
                  onClick={() => setGranularity(g.key)}
                  className={`rounded-lg px-2.5 py-1 font-medium transition ${
                    granularity === g.key
                      ? "bg-brand-600 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>

          {flow.loading && <Spinner />}
          {flow.error && <Alert kind="error">{flow.error.message}</Alert>}

          {f && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <Card
                className="lg:col-span-7"
                title="Bản đồ nhiệt dòng tiền 19 ngành (tỷ đồng)"
                subtitle="Đọc từ trái sang phải để nhận ra ngành đang xoay chiều từ bán sang gom"
                badge={
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                    <span className="inline-block h-2.5 w-2.5 rounded bg-rose-500" /> Xả
                    <span className="ml-1 inline-block h-2.5 w-2.5 rounded bg-emerald-500" /> Gom
                  </div>
                }
              >
                <div className="overflow-x-auto rounded-xl border border-slate-200/70">
                  <table className="min-w-full text-xs sm:text-sm">
                    <thead className="bg-slate-50 text-slate-500">
                      <tr>
                        <th className="px-3 py-2.5 text-left font-semibold">Ngành &amp; Xu hướng</th>
                        {recent.map((p) => (
                          <th key={p} className="px-2.5 py-2.5 text-right font-semibold tabular-nums">
                            {p.slice(5)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {f.sectors.map((s) => {
                        const isSelected = activeCode === s.icb_l2_code;
                        const trend = deriveSectorTrend(s.net_bn);
                        const rec = recByCode[s.icb_l2_code];
                        return (
                          <tr
                            key={s.icb_l2_code}
                            onClick={() => chooseSector(s.icb_l2_code)}
                            className={`cursor-pointer transition ${
                              isSelected ? "bg-brand-50/70 ring-1 ring-inset ring-brand-200" : "hover:bg-slate-50"
                            }`}
                          >
                            <td className="px-3 py-2.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  chooseSector(s.icb_l2_code);
                                }}
                                className="text-left font-semibold text-slate-900 hover:text-brand-700"
                              >
                                {s.name_vi}
                              </button>
                              <div className="mt-1 flex flex-wrap items-center gap-1">
                                <span className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${trend.cls}`}>
                                  {trend.label}
                                </span>
                                {rec && (
                                  <span
                                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                      ACTION_BADGE[rec.action]?.cls || "bg-slate-100 text-slate-600"
                                    }`}
                                  >
                                    AI: {ACTION_BADGE[rec.action]?.text}
                                  </span>
                                )}
                              </div>
                            </td>
                            {s.net_bn.slice(offset).map((v, i) => (
                              <td
                                key={recent[i]}
                                className={`px-2.5 py-2.5 text-right tabular-nums transition ${heatCellStyle(
                                  v,
                                  maxAbsCell,
                                )}`}
                              >
                                {v === null ? "—" : v.toLocaleString("vi-VN", { maximumFractionDigits: 0 })}
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>

              <div className="lg:col-span-5">
                {activeCode ? (
                  <SectorDetail
                    key={`${activeCode}-${investorType}`}
                    code={activeCode}
                    investorType={investorType}
                    prediction={predByCode[activeCode]}
                    recommendation={recByCode[activeCode]}
                  />
                ) : (
                  <Card title="Chi tiết ngành">
                    <p className="text-sm text-slate-500">Chọn một ngành bên trái để phân tích.</p>
                  </Card>
                )}
              </div>
            </div>
          )}
        </>
      ) : (
        <Card
          title="Báo cáo BI Luân chuyển ngành (Superset)"
          subtitle="Dashboard đa chiều trực tiếp từ kho dữ liệu dw"
        >
          <SupersetEmbed dashboardKey="sector-rotation" height={1100} />
        </Card>
      )}
    </div>
  );
}
