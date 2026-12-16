import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.jsx";
import Alert from "../components/Alert.jsx";
import Button from "../components/Button.jsx";
import Card from "../components/Card.jsx";
import DecisionFlowBar from "../components/DecisionFlowBar.jsx";
import GlossaryTip from "../components/GlossaryTip.jsx";
import KpiCard from "../components/KpiCard.jsx";
import PageHeader from "../components/PageHeader.jsx";
import Spinner from "../components/Spinner.jsx";
import SupersetEmbed from "../components/SupersetEmbed.jsx";
import useApi from "../components/useApi.js";
import { askAssistant } from "../components/chatBridge.js";
import { IconArrowRight, IconSparkles } from "../components/icons.jsx";

const fmt = (v, digits = 1) =>
  v === null || v === undefined
    ? null
    : v.toLocaleString("vi-VN", { maximumFractionDigits: digits });

const ACTION_META = {
  increase: { label: "Tăng tỷ trọng", cls: "bg-emerald-100 text-emerald-800" },
  decrease: { label: "Giảm tỷ trọng", cls: "bg-rose-100 text-rose-800" },
  hold: { label: "Giữ tỷ trọng", cls: "bg-slate-100 text-slate-700" },
};

function buildMarketInsight(o) {
  if (!o) return null;
  const parts = [];
  const chg = o.vnindex?.change;
  const pct = o.vnindex?.change_pct;
  if (chg != null) {
    const dir = chg > 0 ? "tăng" : chg < 0 ? "giảm" : "đi ngang";
    const pctText = pct != null ? ` (${pct >= 0 ? "+" : ""}${fmt(pct, 2)}%)` : "";
    parts.push(`Phiên ${o.date}, VN-Index ${dir} ${fmt(Math.abs(chg), 2)} điểm${pctText}`);
  } else {
    parts.push(`Phiên ${o.date}`);
  }

  const fn = o.foreign?.net_bn;
  const pn = o.prop?.net_bn;
  if (fn != null && pn != null) {
    if (fn > 0 && pn > 0) {
      parts.push(
        `Khối ngoại (+${fmt(fn)} tỷ) và Tự doanh (+${fmt(pn)} tỷ) cùng mua ròng, tạo sự đồng thuận từ dòng tiền tổ chức.`,
      );
    } else if (fn < 0 && pn < 0) {
      parts.push(
        `cả Khối ngoại (${fmt(fn)} tỷ) và Tự doanh (${fmt(pn)} tỷ) đều đang bán ròng, cần thận trọng với áp lực cung ngắn hạn.`,
      );
    } else if (fn > 0 && pn < 0) {
      parts.push(
        `Khối ngoại mua ròng (+${fmt(fn)} tỷ) trong khi Tự doanh bán ròng (${fmt(pn)} tỷ) — hai dòng tiền lớn đang phân kỳ.`,
      );
    } else if (fn < 0 && pn > 0) {
      parts.push(
        `Khối ngoại bán ròng (${fmt(fn)} tỷ) nhưng Tự doanh đỡ cung (+${fmt(pn)} tỷ) — nên kiểm tra ngành nào đang hút tiền bên dưới.`,
      );
    }
  } else if (fn != null) {
    parts.push(
      `Khối ngoại ${fn >= 0 ? "mua ròng" : "bán ròng"} ${fmt(Math.abs(fn))} tỷ đồng.`,
    );
  }
  return parts.join(": ");
}

export default function Home() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [topSide, setTopSide] = useState("buy");

  const overview = useApi("/api/market/overview");
  const highlights = useApi("/api/news/highlights");
  const recs = useApi(user ? "/api/recommendations" : null);
  const topBuy = useApi(user ? "/api/stocks/top-net" : null, {
    params: { side: "buy", investor_type: "FOREIGN", period: 5, limit: 5 },
  });
  const topSell = useApi(user ? "/api/stocks/top-net" : null, {
    params: { side: "sell", investor_type: "FOREIGN", period: 5, limit: 5 },
  });
  const watch = useApi(user ? "/api/watchlist" : null);

  const o = overview.data;
  const insight = buildMarketInsight(o);

  const topSectors = (recs.data?.items || [])
    .slice()
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
    .slice(0, 3);

  const activeTop = topSide === "buy" ? topBuy : topSell;
  const topItems = activeTop.data?.items || [];
  const maxAbsNet = Math.max(...topItems.map((it) => Math.abs(it.net_bn || 0)), 1);

  return (
    <div className="space-y-6">
      <DecisionFlowBar currentStep={1} />

      <PageHeader
        eyebrow="Bước 1 · Trung tâm quyết định 60 giây"
        title="Tổng quan thị trường"
        subtitle={o ? `Cập nhật phiên giao dịch ${o.date}` : "Phiên giao dịch gần nhất"}
        guide="Bắt đầu từ nhịp đập dòng tiền phiên gần nhất, xem ngành nào được AI ưu tiên rồi đi sâu vào từng mã."
      >
        {user && (
          <Button
            variant="soft"
            onClick={() =>
              askAssistant("Tóm tắt diễn biến thị trường, dòng tiền khối ngoại và top ngành tuần tới?")
            }
          >
            <IconSparkles className="h-4 w-4" />
            Hỏi AI tóm tắt hôm nay
          </Button>
        )}
      </PageHeader>

      {overview.loading && <Spinner />}
      {overview.error && <Alert kind="error">{overview.error.message}</Alert>}

      {o && (
        <>
          {insight && (
            <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-brand-200/80 bg-gradient-to-r from-brand-50/90 via-white to-indigo-50/60 p-4 shadow-sm">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-xs">
                  <IconSparkles className="h-4 w-4" />
                </span>
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-brand-700">
                    <span>Diễn giải nhanh phiên {o.date}</span>
                    <GlossaryTip term="foreign_net" />
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-slate-700">{insight}</p>
                </div>
              </div>
              {user && (
                <Link
                  to="/sectors"
                  className="inline-flex items-center gap-1 rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-brand-700 shadow-xs ring-1 ring-brand-200 transition hover:bg-brand-50"
                >
                  Xem tiền đang xoay sang ngành nào
                  <IconArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label="VN-Index"
              value={fmt(o.vnindex.close, 2)}
              delta={o.vnindex.change}
              accent={o.vnindex.change >= 0 ? "up" : "down"}
              subtext={
                o.vnindex.change_pct != null
                  ? `${o.vnindex.change_pct >= 0 ? "+" : ""}${fmt(o.vnindex.change_pct, 2)}%`
                  : null
              }
            />
            <KpiCard
              label="Giá trị giao dịch"
              value={fmt(o.total_value_bn, 0)}
              unit="tỷ"
              accent="brand"
              subtext="Tổng thanh khoản cổ phiếu"
            />
            <KpiCard
              label="Khối ngoại ròng"
              value={fmt(o.foreign.net_bn)}
              unit="tỷ"
              delta={o.foreign.net_bn}
              glossaryKey="foreign_net"
              subtext={
                o.foreign.buy_bn != null
                  ? `Mua ${fmt(o.foreign.buy_bn, 0)} · Bán ${fmt(o.foreign.sell_bn, 0)}`
                  : null
              }
            />
            <KpiCard
              label="Tự doanh ròng"
              value={fmt(o.prop.net_bn)}
              unit="tỷ"
              delta={o.prop.net_bn}
              glossaryKey="prop_net"
              subtext={
                o.prop.buy_bn != null
                  ? `Mua ${fmt(o.prop.buy_bn, 0)} · Bán ${fmt(o.prop.sell_bn, 0)}`
                  : null
              }
            />
          </div>
        </>
      )}

      {user ? (
        <>
          {/* Spotlight Ngành AI Ưu tiên */}
          <Card
            title="Top ngành nổi bật theo mô hình AI & Khuyến nghị"
            subtitle={
              recs.data?.week
                ? `Kỳ đánh giá tuần ${recs.data.week} — bấm vào từng ngành để kiểm chứng dòng tiền và top mã`
                : "Tổng hợp từ mô hình dự báo dòng tiền ngoại và tín hiệu tin tức"
            }
            badge={
              <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                Liên kết Phân tích ↔ Dự báo
              </span>
            }
            actions={
              <Link
                to="/forecast"
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
              >
                Xem toàn bộ 19 ngành &amp; giải trình
                <IconArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          >
            {recs.loading && <Spinner />}
            {recs.error && (
              <p className="text-sm text-slate-500">
                Chưa tải được khuyến nghị tuần này ({recs.error.message}).
              </p>
            )}
            {!recs.loading && !recs.error && topSectors.length === 0 && (
              <p className="text-sm text-slate-500">Chưa có dữ liệu khuyến nghị ngành.</p>
            )}
            {topSectors.length > 0 && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {topSectors.map((item) => {
                  const meta = ACTION_META[item.action] || ACTION_META.hold;
                  const pct =
                    item.prob_inflow != null ? Math.round(item.prob_inflow * 100) : null;
                  return (
                    <div
                      key={item.icb_l2_code}
                      className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 transition hover:border-brand-300 hover:bg-white hover:shadow-sm"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="text-[11px] font-semibold text-slate-400">
                              ICB {item.icb_l2_code}
                            </span>
                            <h3 className="text-sm font-bold text-slate-900">{item.name_vi}</h3>
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${meta.cls}`}
                          >
                            {meta.label}
                          </span>
                        </div>

                        {pct !== null && (
                          <div className="mt-3">
                            <div className="mb-1 flex items-center justify-between text-xs">
                              <span className="text-slate-500">Xác suất ngoại mua ròng</span>
                              <span className="font-semibold text-slate-800 tabular-nums">
                                {pct}%
                              </span>
                            </div>
                            <div className="h-1.5 overflow-hidden rounded-full bg-slate-200">
                              <div
                                className="h-full rounded-full bg-brand-600"
                                style={{ width: `${Math.max(4, Math.min(100, pct))}%` }}
                              />
                            </div>
                          </div>
                        )}

                        {item.signal === "mismatch" && (
                          <span className="mt-2.5 inline-block rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                            ⚠ Lệch pha tin tức &amp; dòng tiền
                          </span>
                        )}

                        <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
                          {item.reason || "Đang tổng hợp tín hiệu dòng tiền và tin tức."}
                        </p>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-slate-200/70 pt-3 text-xs">
                        <Link
                          to={`/sectors?code=${item.icb_l2_code}`}
                          className="font-semibold text-brand-700 hover:underline"
                        >
                          Soi dòng tiền &amp; top mã →
                        </Link>
                        <Link to="/forecast" className="text-slate-500 hover:text-slate-800">
                          Chi tiết AI
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Lưới 2 cột: Top mã gom/xả & Watchlist */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <Card
              className="lg:col-span-7"
              title="Top mã Khối ngoại gom / xả 5 phiên"
              subtitle="Bấm vào mã để mở biểu đồ Giá vs Dòng tiền và tin tức liên quan"
              actions={
                <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs">
                  <button
                    type="button"
                    onClick={() => setTopSide("buy")}
                    className={`rounded-lg px-3 py-1 font-medium transition ${
                      topSide === "buy"
                        ? "bg-white text-emerald-700 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Gom ròng
                  </button>
                  <button
                    type="button"
                    onClick={() => setTopSide("sell")}
                    className={`rounded-lg px-3 py-1 font-medium transition ${
                      topSide === "sell"
                        ? "bg-white text-rose-700 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Xả ròng
                  </button>
                </div>
              }
            >
              {activeTop.loading && <Spinner />}
              {activeTop.error && (
                <p className="text-sm text-slate-500">Chưa có dữ liệu top mã gom/xả.</p>
              )}
              {!activeTop.loading && topItems.length > 0 && (
                <div className="space-y-2.5">
                  {topItems.map((row) => {
                    const widthPct = Math.max(
                      8,
                      Math.round((Math.abs(row.net_bn || 0) / maxAbsNet) * 100),
                    );
                    const isBuy = (row.net_bn ?? 0) >= 0;
                    return (
                      <button
                        key={row.symbol}
                        type="button"
                        onClick={() => navigate(`/stocks/${row.symbol}`)}
                        className="flex w-full items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5 text-left transition hover:border-brand-200 hover:bg-white hover:shadow-xs"
                      >
                        <span className="w-14 shrink-0 font-bold text-brand-700">
                          {row.symbol}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="truncate font-medium text-slate-700">
                              {row.name_vi || row.symbol}
                            </span>
                            <span className="shrink-0 text-slate-400">{row.icb_l2_name_vi}</span>
                          </div>
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80">
                            <div
                              className={`h-full rounded-full ${
                                isBuy ? "bg-emerald-500" : "bg-rose-500"
                              }`}
                              style={{ width: `${widthPct}%` }}
                            />
                          </div>
                        </div>
                        <span
                          className={`w-24 shrink-0 text-right text-sm font-semibold tabular-nums ${
                            isBuy ? "text-up" : "text-down"
                          }`}
                        >
                          {isBuy ? "+" : ""}
                          {fmt(row.net_bn)} tỷ
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </Card>

            <Card
              className="lg:col-span-5"
              title="Danh sách theo dõi của bạn"
              subtitle="Truy cập nhanh các mã hoặc ngành bạn quan tâm"
              actions={
                <Link to="/account" className="text-xs font-semibold text-brand-700 hover:underline">
                  Cài đặt &amp; Cảnh báo →
                </Link>
              }
            >
              {watch.loading && <Spinner />}
              {!watch.loading && (!watch.data || watch.data.length === 0) && (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-5 text-center text-sm text-slate-500">
                  <p>Bạn chưa theo dõi mã hay ngành nào.</p>
                  <Link
                    to="/stocks"
                    className="mt-2 inline-block font-semibold text-brand-700 hover:underline"
                  >
                    Tìm mã cổ phiếu để theo dõi →
                  </Link>
                </div>
              )}
              {watch.data && watch.data.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {watch.data.map((w) => (
                    <Link
                      key={w.id}
                      to={
                        w.entity_type === "SECTOR"
                          ? `/sectors?code=${w.entity_code}`
                          : `/stocks/${w.entity_code}`
                      }
                      className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-800 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
                    >
                      <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-bold text-slate-500">
                        {w.entity_type === "SECTOR" ? "NGÀNH" : "MÃ"}
                      </span>
                      <span>{w.entity_code}</span>
                    </Link>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </>
      ) : (
        <Alert kind="info" title="Mở khóa toàn bộ Phễu Phân tích & Dự báo AI">
          <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
            <p className="text-slate-700">
              <Link to="/register" className="font-semibold underline">
                Đăng ký
              </Link>{" "}
              hoặc{" "}
              <Link to="/login" className="font-semibold underline">
                Đăng nhập
              </Link>{" "}
              tài khoản nhà đầu tư để xem bản đồ nhiệt luân chuyển 19 ngành, dự báo AI kèm giải trình, lọc mã gom/xả và trợ lý hỏi đáp.
            </p>
          </div>
        </Alert>
      )}

      <Card
        title="Bức tranh thị trường (BI Dashboard)"
        subtitle="Biểu đồ tổng hợp trực tiếp từ kho dữ liệu dw"
        actions={
          user && (
            <Link to="/dashboard" className="text-xs font-semibold text-brand-700 hover:underline">
              Mở toàn bộ báo cáo BI →
            </Link>
          )
        }
      >
        <SupersetEmbed dashboardKey="overview" height={860} />
      </Card>

      <Card
        title="Tin nổi bật tác động tâm lý"
        actions={
          <Link to="/news" className="text-xs font-semibold text-brand-700 hover:underline">
            Xem tất cả &amp; lọc theo mã/ngành →
          </Link>
        }
      >
        {highlights.loading && <Spinner />}
        <ul className="divide-y divide-slate-100">
          {highlights.data?.items.map((n) => (
            <li key={n.url} className="flex flex-wrap items-baseline justify-between gap-2 py-2.5 text-sm">
              <a
                href={n.url}
                target="_blank"
                rel="noreferrer"
                className="font-medium text-brand-700 hover:underline"
              >
                {n.title}
              </a>
              <span className="shrink-0 text-xs text-slate-500">
                {n.source} · {n.session_date}
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
