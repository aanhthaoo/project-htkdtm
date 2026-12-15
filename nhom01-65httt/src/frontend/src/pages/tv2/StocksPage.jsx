import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import Button from "../../components/Button.jsx";
import Card from "../../components/Card.jsx";
import DataTable from "../../components/DataTable.jsx";
import DecisionFlowBar from "../../components/DecisionFlowBar.jsx";
import PageHeader from "../../components/PageHeader.jsx";
import Spinner from "../../components/Spinner.jsx";
import useApi from "../../components/useApi.js";

const PAGE_SIZE = 20;

const SECTORS = [
  ["0500", "Dầu khí"],
  ["1300", "Hóa chất"],
  ["1700", "Tài nguyên cơ bản"],
  ["2300", "Xây dựng và vật liệu"],
  ["2700", "Hàng và dịch vụ công nghiệp"],
  ["3300", "Ô tô và phụ tùng"],
  ["3500", "Thực phẩm và đồ uống"],
  ["3700", "Hàng cá nhân và gia dụng"],
  ["4500", "Y tế"],
  ["5300", "Bán lẻ"],
  ["5500", "Truyền thông"],
  ["5700", "Du lịch và giải trí"],
  ["6500", "Viễn thông"],
  ["7500", "Điện, nước và khí đốt"],
  ["8300", "Ngân hàng"],
  ["8500", "Bảo hiểm"],
  ["8600", "Bất động sản"],
  ["8700", "Dịch vụ tài chính"],
  ["9500", "Công nghệ thông tin"],
];

const QUICK_MODES = [
  { key: "foreign_buy", label: "Khối ngoại gom", side: "buy", investor_type: "FOREIGN" },
  { key: "foreign_sell", label: "Khối ngoại xả", side: "sell", investor_type: "FOREIGN" },
  { key: "prop_buy", label: "Tự doanh gom", side: "buy", investor_type: "PROP" },
];

export default function StocksPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get("q") || "";
  const initialSector = searchParams.get("sector") || "";

  const [query, setQuery] = useState(initialQuery);
  const [exchange, setExchange] = useState("");
  const [sector, setSector] = useState(initialSector);
  const [page, setPage] = useState(1);
  const [quickMode, setQuickMode] = useState("foreign_buy");

  useEffect(() => {
    setQuery(searchParams.get("q") || "");
    setSector(searchParams.get("sector") || "");
    setPage(1);
  }, [searchParams]);

  const activeMode = QUICK_MODES.find((m) => m.key === quickMode) || QUICK_MODES[0];

  const topNet = useApi("/api/stocks/top-net", {
    params: {
      side: activeMode.side,
      investor_type: activeMode.investor_type,
      period: 5,
      limit: 6,
    },
  });

  const apiParams = { page, page_size: PAGE_SIZE };
  if (query.trim()) apiParams.query = query.trim();
  if (exchange) apiParams.exchange = exchange;
  if (sector) apiParams.sector = sector;

  const stocks = useApi("/api/stocks", { params: apiParams });
  const total = stocks.data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  function resetAllFilters() {
    setQuery("");
    setExchange("");
    setSector("");
    setPage(1);
    setSearchParams({}, { replace: true });
  }

  return (
    <div className="space-y-6">
      <DecisionFlowBar currentStep={4} />

      <PageHeader
        eyebrow="Bước 4 · Sàng lọc & Chọn cổ phiếu"
        title="Cổ phiếu"
        subtitle="Tìm kiếm cổ phiếu theo mã, sàn, ngành hoặc bắt đầu từ những mã có dòng tiền lớn gom/xả mạnh nhất"
        guide="Bấm vào bất kỳ mã nào để mở hồ sơ 360°: so sánh biểu đồ Giá vs Dòng tiền và tin tức liên quan."
      />

      {/* Khám phá nhanh dòng tiền 5 phiên */}
      <Card
        title="Điểm nóng dòng tiền 5 phiên gần nhất"
        subtitle="Gợi ý nhanh các mã có giao dịch tổ chức nổi bật để bạn kiểm tra ngay"
        actions={
          <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs">
            {QUICK_MODES.map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={() => setQuickMode(m.key)}
                className={`rounded-lg px-2.5 py-1 font-medium transition ${
                  quickMode === m.key
                    ? "bg-white text-brand-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        }
      >
        {topNet.loading && <Spinner />}
        {!topNet.loading && topNet.data?.items?.length > 0 && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {topNet.data.items.map((item) => {
              const isPos = (item.net_bn ?? 0) >= 0;
              return (
                <button
                  key={item.symbol}
                  type="button"
                  onClick={() => navigate(`/stocks/${item.symbol}`)}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 text-left transition hover:border-brand-300 hover:bg-white hover:shadow-sm"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-brand-700">{item.symbol}</span>
                      <span className="truncate text-xs text-slate-500">{item.icb_l2_name_vi}</span>
                    </div>
                    <p className="mt-0.5 truncate text-xs font-medium text-slate-700">
                      {item.name_vi || "—"}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p
                      className={`text-sm font-bold tabular-nums ${
                        isPos ? "text-up" : "text-down"
                      }`}
                    >
                      {isPos ? "+" : ""}
                      {item.net_bn.toLocaleString("vi-VN", { maximumFractionDigits: 1 })} tỷ
                    </p>
                    <p className="text-[11px] text-slate-400">{item.n_days} phiên</p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </Card>

      {/* Bộ lọc danh sách cổ phiếu */}
      <Card
        title="Tra cứu toàn bộ cổ phiếu"
        subtitle="Lọc theo mã, tên công ty, sàn niêm yết hoặc ngành ICB cấp 2"
      >
        <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-12">
          <input
            placeholder="Ví dụ: VNM, Hòa Phát..."
            aria-label="Tìm mã hoặc tên công ty"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm focus:border-brand-500 focus:bg-white focus:outline-none md:col-span-5"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
          />

          <select
            aria-label="Lọc theo sàn"
            value={exchange}
            onChange={(e) => {
              setExchange(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm md:col-span-2"
          >
            <option value="">Tất cả sàn</option>
            <option value="HOSE">HOSE</option>
            <option value="HNX">HNX</option>
            <option value="UPCOM">UPCOM</option>
          </select>

          <select
            aria-label="Lọc theo ngành"
            value={sector}
            onChange={(e) => {
              setSector(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm md:col-span-3"
          >
            <option value="">Tất cả 19 ngành</option>
            {SECTORS.map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>

          <Button
            variant="secondary"
            onClick={resetAllFilters}
            className="md:col-span-2"
          >
            Xóa lọc
          </Button>
        </div>

        {stocks.loading && <Spinner />}
        {stocks.data && (
          <DataTable
            rowKey="symbol"
            rows={stocks.data.items}
            onRowClick={(row) => navigate(`/stocks/${row.symbol}`)}
            columns={[
              {
                key: "symbol",
                label: "Mã",
                render: (row) => (
                  <span className="font-bold text-brand-700">{row.symbol}</span>
                ),
              },
              { key: "name_vi", label: "Tên công ty" },
              {
                key: "exchange",
                label: "Sàn",
                render: (row) => (
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                    {row.exchange || "—"}
                  </span>
                ),
              },
              { key: "icb_l2_name_vi", label: "Ngành ICB" },
              {
                key: "actions",
                label: "Hồ sơ 360°",
                align: "right",
                render: (row) => (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(`/stocks/${row.symbol}`);
                    }}
                    className="rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700 hover:bg-brand-100"
                  >
                    Xem chi tiết →
                  </button>
                ),
              },
            ]}
          />
        )}

        {stocks.data && (
          <nav
            aria-label="Phân trang cổ phiếu"
            className="mt-4 flex flex-wrap items-center gap-3 text-sm"
          >
            <Button
              variant="secondary"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              Trang trước
            </Button>
            <span className="text-slate-600 tabular-nums">
              Trang {page} / {pageCount}
            </span>
            <Button
              variant="secondary"
              disabled={page >= pageCount}
              onClick={() => setPage(page + 1)}
            >
              Trang sau
            </Button>
            <span className="text-xs text-slate-500">
              Tổng cộng {total.toLocaleString("vi-VN")} mã.
            </span>
          </nav>
        )}
      </Card>
    </div>
  );
}
