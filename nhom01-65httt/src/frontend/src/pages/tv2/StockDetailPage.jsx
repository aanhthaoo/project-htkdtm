// TV2 – Trang chi tiết mã cổ phiếu 360° (không dùng useAuth để tương thích test render độc lập)
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../../api/client.js";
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
import { BarChart, TimeSeriesChart, formatBn, formatDate } from "../../components/charts";
import { IconSparkles } from "../../components/icons.jsx";
import { getClusterLabel } from "./clusterLabels.js";

function fmtBn(v) {
  if (v === null || v === undefined) return "—";
  return v.toLocaleString("vi-VN", { maximumFractionDigits: 1 }) + " tỷ";
}

function fmtVnd(v) {
  if (v === null || v === undefined) return "—";
  return v.toLocaleString("vi-VN") + " đ";
}

function flowColor(v) {
  if (v === null || v === undefined) return "";
  return v >= 0 ? "text-up font-semibold" : "text-down font-semibold";
}

const sentimentMeta = {
  positive: { label: "Tích cực", cls: "bg-emerald-50 text-emerald-700" },
  negative: { label: "Tiêu cực", cls: "bg-rose-50 text-rose-700" },
  neutral: { label: "Trung lập", cls: "bg-slate-100 text-slate-600" },
};

export default function StockDetailPage() {
  const { symbol } = useParams();
  const navigate = useNavigate();
  const sym = symbol?.toUpperCase();

  const [priceWindow, setPriceWindow] = useState(90);
  const [flowGranularity, setFlowGranularity] = useState("day");
  const [watchMsg, setWatchMsg] = useState(null);

  const detail = useApi(`/api/stocks/${sym}`);
  const prices = useApi(`/api/stocks/${sym}/prices`, { params: { days: priceWindow } });
  const flow = useApi(`/api/stocks/${sym}/flow`, {
    params: { days: flowGranularity === "week" ? 180 : 30, granularity: flowGranularity },
  });
  const news = useApi("/api/news", { params: { symbol: sym, page_size: 10 } });

  async function addToWatchlist() {
    try {
      await api("/api/watchlist", {
        method: "POST",
        body: { entity_type: "STOCK", entity_code: sym },
      });
      setWatchMsg({ kind: "success", text: `Đã thêm ${sym} vào danh sách theo dõi.` });
    } catch (e) {
      setWatchMsg({ kind: "error", text: e.message ?? "Không thêm được." });
    }
  }

  const priceItems = prices.data?.items || [];
  const latestPrice = priceItems.length ? priceItems.at(-1) : null;

  const flowChronological = useMemo(() => {
    if (!flow.data?.items) return [];
    const grouped = flow.data.items.reduce((acc, item) => {
      if (!acc[item.date]) acc[item.date] = { date: item.date };
      if (item.investor_type === "FOREIGN") acc[item.date].foreign_net_bn = item.net_bn;
      if (item.investor_type === "PROP") acc[item.date].proprietary_net_bn = item.net_bn;
      if (item.investor_type === "OTHER_DOMESTIC") acc[item.date].retail_net_bn = item.net_bn;
      return acc;
    }, {});
    return Object.values(grouped).sort((a, b) => a.date.localeCompare(b.date));
  }, [flow.data]);

  const flowRows = useMemo(() => flowChronological.slice().reverse(), [flowChronological]);
  const latestFlow = flowRows[0] || null;
  const totalForeignNet = flowChronological.reduce(
    (sum, r) => sum + (r.foreign_net_bn ?? 0),
    0,
  );

  if (detail.loading) {
    return (
      <div className="p-8">
        <Spinner />
      </div>
    );
  }

  if (detail.error) {
    const is404 = detail.error?.status === 404;
    return (
      <div className="space-y-4 p-4">
        <Alert kind="error">
          {is404 ? `Không tìm thấy mã "${sym}". Vui lòng kiểm tra lại.` : detail.error.message}
        </Alert>
        <Button variant="secondary" onClick={() => navigate("/stocks")}>
          ← Quay lại danh sách
        </Button>
      </div>
    );
  }

  const d = detail.data;
  const cluster = getClusterLabel(d.cluster_label);
  const newsItems = news.data?.items || [];
  const posNews = newsItems.filter((n) => n.sentiment_label === "positive").length;
  const negNews = newsItems.filter((n) => n.sentiment_label === "negative").length;

  return (
    <div className="space-y-6">
      <DecisionFlowBar currentStep={4} />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeader
          eyebrow={`Hồ sơ cổ phiếu 360° · ${d.exchange ?? "—"}`}
          title={`${d.symbol} – ${d.name_vi ?? "—"}`}
          subtitle={`${d.exchange ?? "—"} · ${d.icb_l2_name_vi ?? "—"} · ${d.icb_l4_name ?? "—"}`}
        />
        <div className="flex flex-wrap items-center gap-2">
          {d.icb_l2_code && (
            <Link
              to={`/sectors?code=${d.icb_l2_code}`}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50"
            >
              Xem ngành {d.icb_l2_name_vi} →
            </Link>
          )}
          <Button
            variant="soft"
            onClick={() => askAssistant(`Tóm tắt dòng tiền, giá và tin tức gần nhất của mã ${d.symbol}?`)}
          >
            <IconSparkles className="h-4 w-4" />
            Hỏi AI về {d.symbol}
          </Button>
          <Button onClick={addToWatchlist}>+ Theo dõi</Button>
        </div>
      </div>

      {watchMsg && <Alert kind={watchMsg.kind}>{watchMsg.text}</Alert>}

      {/* 4 KPI tóm tắt */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Giá đóng cửa gần nhất"
          value={
            latestPrice?.close_vnd != null
              ? latestPrice.close_vnd.toLocaleString("vi-VN")
              : "—"
          }
          unit={latestPrice?.close_vnd != null ? "đ" : undefined}
          delta={latestPrice?.pct_change}
          subtext={latestPrice ? `Phiên ${latestPrice.date}` : "Chưa có dữ liệu giá"}
          accent={
            latestPrice?.pct_change == null
              ? "default"
              : latestPrice.pct_change >= 0
                ? "up"
                : "down"
          }
        />
        <KpiCard
          label="Khối ngoại kỳ gần nhất"
          value={latestFlow?.foreign_net_bn != null ? fmtBn(latestFlow.foreign_net_bn) : "—"}
          delta={latestFlow?.foreign_net_bn}
          glossaryKey="foreign_net"
          subtext={`Tổng kỳ đang xem: ${fmtBn(totalForeignNet)}`}
        />
        <KpiCard
          label="Vốn hóa & Phân nhóm"
          value={d.market_cap_bn !== null ? fmtBn(d.market_cap_bn) : "—"}
          accent="brand"
          subtext={`${d.is_vn30 ? "Thuộc VN30" : "Ngoài VN30"} · ${d.cap_group ?? "—"}`}
        />
        <div className="rounded-2xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/70 to-white p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-indigo-700">Nhãn cụm hành vi</p>
            <GlossaryTip term="cluster" align="right" />
          </div>
          <p className="mt-1.5 text-sm font-bold text-slate-900">{cluster.label}</p>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">{cluster.description}</p>
        </div>
      </div>

      {/* Hồ sơ cơ bản & cụm chi tiết */}
      <Card
        title="Thông tin cơ bản & Đặc trưng dòng tiền"
        subtitle="Tổng hợp hồ sơ niêm yết và phân loại cụm hành vi"
      >
        <div className="grid grid-cols-2 gap-x-6 gap-y-2.5 text-sm md:grid-cols-3">
          <Info label="Mã" value={d.symbol} />
          <Info label="Sàn" value={d.exchange} />
          <Info label="Ngành ICB cấp 2" value={d.icb_l2_name_vi} />
          <Info label="Ngành ICB cấp 4" value={d.icb_l4_name} />
          <Info label="Nhóm vốn hóa" value={d.cap_group} />
          <Info label="VN30" value={d.is_vn30 ? "Có" : "Không"} />
          <Info label="Vốn hóa" value={d.market_cap_bn !== null ? fmtBn(d.market_cap_bn) : "—"} />
          <Info label="Ngày niêm yết" value={d.listing_date ?? "—"} />
        </div>
        <p className="mt-3 text-xs italic text-slate-400">
          Nhãn gốc: {d.cluster_label ?? "chưa có"} · Cụm mô tả xu hướng, không phải tín hiệu giao dịch.
        </p>
      </Card>

      {/* Lưới 2 biểu đồ đối chiếu Giá & Dòng tiền */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card
          title="Diễn biến giá đóng cửa"
          subtitle="Quan sát xu hướng giá song song với dòng tiền ngoại bên cạnh"
          actions={
            <div className="flex gap-1.5">
              {[30, 90, 250].map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setPriceWindow(w)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                    priceWindow === w
                      ? "bg-brand-600 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {w} phiên
                </button>
              ))}
            </div>
          }
        >
          <div className="space-y-4">
            <TimeSeriesChart
              data={priceItems}
              xKey="date"
              series={[{ key: "close_vnd", label: "Giá đóng cửa (đ)" }]}
              valueFormatter={(v) => fmtVnd(v)}
              zeroLine={false}
              loading={prices.loading}
              error={prices.error?.message}
              height={240}
            />
            {prices.data && (
              <details open={priceItems.length <= 5}>
                <summary className="cursor-pointer text-xs font-semibold text-slate-600 hover:text-brand-700">
                  Bảng chi tiết giá ({priceItems.length} phiên)
                </summary>
                <div className="mt-2">
                  <DataTable
                    rowKey="date"
                    rows={priceItems.slice().reverse()}
                    columns={[
                      { key: "date", label: "Ngày" },
                      { key: "close_vnd", label: "Đóng cửa", render: (row) => fmtVnd(row.close_vnd) },
                      {
                        key: "pct_change",
                        label: "% thay đổi",
                        render: (row) => (
                          <span className={(row.pct_change ?? 0) >= 0 ? "text-up font-medium" : "text-down font-medium"}>
                            {row.pct_change !== null && row.pct_change !== undefined
                              ? (row.pct_change >= 0 ? "+" : "") + row.pct_change.toFixed(2) + "%"
                              : "—"}
                          </span>
                        ),
                      },
                      { key: "total_value_bn", label: "GTGD (tỷ đ)", render: (row) => fmtBn(row.total_value_bn) },
                    ]}
                  />
                </div>
              </details>
            )}
          </div>
        </Card>

        <Card
          title={
            flowGranularity === "week"
              ? "Dòng tiền tổ chức theo tuần (tỷ đồng)"
              : "Dòng tiền tổ chức 30 ngày gần nhất (tỷ đồng)"
          }
          subtitle={`Tổng khối ngoại trong kỳ đang xem: ${fmtBn(totalForeignNet)}`}
          actions={
            <div className="flex gap-1.5">
              {[
                { key: "day", label: "Theo ngày" },
                { key: "week", label: "Theo tuần" },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setFlowGranularity(opt.key)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                    flowGranularity === opt.key
                      ? "bg-brand-600 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          }
        >
          <div className="space-y-4">
            <BarChart
              data={flowChronological.map((r) => ({ ...r, labelDate: formatDate(r.date) }))}
              xKey="labelDate"
              yKey="foreign_net_bn"
              label="Khối ngoại ròng"
              valueFormatter={formatBn}
              loading={flow.loading}
              error={flow.error?.message}
              height={240}
            />
            {flow.data && (
              <details open={flowRows.length <= 5}>
                <summary className="cursor-pointer text-xs font-semibold text-slate-600 hover:text-brand-700">
                  Bảng chi tiết 3 nhóm nhà đầu tư ({flowRows.length} kỳ)
                </summary>
                <div className="mt-2">
                  <DataTable
                    rowKey="date"
                    rows={flowRows}
                    columns={[
                      { key: "date", label: flowGranularity === "week" ? "Tuần (bắt đầu)" : "Ngày" },
                      {
                        key: "foreign_net_bn",
                        label: "Khối ngoại",
                        render: (row) => (
                          <span className={flowColor(row.foreign_net_bn)}>{fmtBn(row.foreign_net_bn)}</span>
                        ),
                      },
                      {
                        key: "proprietary_net_bn",
                        label: "Tự doanh",
                        render: (row) => (
                          <span className={flowColor(row.proprietary_net_bn)}>{fmtBn(row.proprietary_net_bn)}</span>
                        ),
                      },
                      {
                        key: "retail_net_bn",
                        label: "Trong nước khác",
                        render: (row) => (
                          <span className={flowColor(row.retail_net_bn)}>{fmtBn(row.retail_net_bn)}</span>
                        ),
                      },
                    ]}
                  />
                </div>
              </details>
            )}
            <p className="text-xs text-slate-400">
              &quot;Trong nước khác&quot; = phần dẫn xuất; tự doanh theo mã chỉ có từ 17/05/2022.
            </p>
          </div>
        </Card>
      </div>

      {/* Tin tức liên quan */}
      <Card
        title="10 tin tức liên quan gần nhất"
        subtitle="Đối chiếu truyền thông xem tin tức có ủng hộ diễn biến dòng tiền"
        badge={
          newsItems.length > 0 && (
            <div className="flex items-center gap-1.5 text-[11px]">
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
                {posNews} tích cực
              </span>
              <span className="rounded-full bg-rose-50 px-2 py-0.5 font-semibold text-rose-700">
                {negNews} tiêu cực
              </span>
            </div>
          )
        }
        actions={
          <Link to={`/news?symbol=${d.symbol}`} className="text-xs font-semibold text-brand-700 hover:underline">
            Xem tất cả tin {d.symbol} →
          </Link>
        }
      >
        {news.loading && <Spinner />}
        {news.data && news.data.items.length === 0 && (
          <p className="text-sm text-slate-500">Chưa có tin tức.</p>
        )}
        {news.data && news.data.items.length > 0 && (
          <ul className="divide-y divide-slate-100">
            {news.data.items.map((item) => {
              const sMeta = sentimentMeta[item.sentiment_label] || {
                label: item.sentiment_label || "Trung lập",
                cls: "bg-slate-100 text-slate-600",
              };
              return (
                <li
                  key={item.url}
                  className="flex flex-wrap items-center justify-between gap-2 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-semibold text-brand-700 hover:underline"
                    >
                      {item.title}
                    </a>
                    <div className="mt-1 flex flex-wrap gap-3 text-xs text-slate-400">
                      <span>{item.source}</span>
                      <span>{item.session_date}</span>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${sMeta.cls}`}
                  >
                    {sMeta.label}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}

function Info({ label, value }) {
  return (
    <div className="rounded-xl bg-slate-50/70 px-3 py-2">
      <span className="text-xs text-slate-500">{label}</span>
      <p className="mt-0.5 font-semibold text-slate-900">{value ?? "—"}</p>
    </div>
  );
}
