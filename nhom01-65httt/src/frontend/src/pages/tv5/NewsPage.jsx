import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext.jsx";
import Alert from "../../components/Alert.jsx";
import Button from "../../components/Button.jsx";
import Card from "../../components/Card.jsx";
import GlossaryTip from "../../components/GlossaryTip.jsx";
import NewsHighlights from "../../components/NewsHighlights.jsx";
import PageHeader from "../../components/PageHeader.jsx";
import Spinner from "../../components/Spinner.jsx";
import useApi from "../../components/useApi.js";

const sentimentText = {
  positive: "Tích cực",
  neutral: "Trung tính",
  negative: "Tiêu cực",
};

const sentimentPill = {
  positive: "bg-emerald-50 text-emerald-700",
  neutral: "bg-slate-100 text-slate-600",
  negative: "bg-rose-50 text-rose-700",
};

// Danh mục ICB cấp 2 từ dbt_dw/seeds/icb.csv. Giữ mã dạng chuỗi để bảo toàn số 0 đầu.
const sectors = [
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

// Tin tức liên quan chứng khoán (TV5). Khách thấy 5 tin mới nhất, nhà đầu tư thấy đầy đủ.
export default function NewsPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const initialFilters = (() => {
    const init = {};
    const sym = searchParams.get("symbol");
    const sec = searchParams.get("sector");
    if (sym) init.symbol = sym.trim().toUpperCase();
    if (sec) init.sector = sec;
    return init;
  })();

  const [filters, setFilters] = useState(initialFilters);
  const [invalidRange, setInvalidRange] = useState(false);
  const hasFilters = Object.values(filters).some(Boolean);
  const [page, setPage] = useState(1);
  const pageSize = user ? 20 : 5;

  const news = useApi("/api/news", {
    params: { page: user ? page : 1, page_size: pageSize, ...filters },
  });
  const pageCount = Math.ceil((news.data?.total ?? 0) / pageSize);

  function applyFilter(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    const reversed = Boolean(values.from && values.to && values.from > values.to);
    setInvalidRange(reversed);
    if (reversed) {
      form.elements.namedItem("to").focus();
      return;
    }
    values.symbol = values.symbol.trim().toUpperCase();
    form.elements.namedItem("symbol").value = values.symbol;
    setFilters(values);
    setPage(1);
  }

  function clearFilters() {
    setInvalidRange(false);
    setFilters({});
    setPage(1);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Bối cảnh truyền thông & Tâm lý"
        title="Tin tức liên quan chứng khoán"
        subtitle="Tiêu đề và liên kết đến bài gốc"
        guide="Đối chiếu tin tức theo mã hoặc ngành với điểm cảm xúc tự động để kiểm tra xem truyền thông có đồng thuận với dòng tiền không."
      >
        <div className="flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600">
          <span>Hiểu điểm cảm xúc</span>
          <GlossaryTip term="sentiment" align="right" />
        </div>
      </PageHeader>

      {!user && (
        <Alert kind="info">
          Khách chỉ xem được 5 tin mới nhất.{" "}
          <Link to="/login" className="font-semibold underline">
            Đăng nhập
          </Link>{" "}
          để xem đầy đủ.
        </Alert>
      )}

      <NewsHighlights />

      <Card title="Bộ lọc tin tức theo mã & ngành">
        <form onSubmit={applyFilter} onReset={clearFilters} className="flex flex-wrap items-end gap-3">
          <label className="grid gap-1 text-xs font-semibold text-slate-600">
            Mã cổ phiếu
            <input
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-800"
              placeholder="VD: FPT"
              name="symbol"
              defaultValue={initialFilters.symbol || ""}
            />
          </label>
          <label className="grid gap-1 text-xs font-semibold text-slate-600">
            Ngành
            <select
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-800"
              name="sector"
              defaultValue={initialFilters.sector || ""}
            >
              <option value="">Tất cả ngành</option>
              {sectors.map(([code, name]) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-xs font-semibold text-slate-600">
            Từ ngày
            <input
              type="date"
              name="from"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-800"
            />
          </label>
          <label className="grid gap-1 text-xs font-semibold text-slate-600">
            Đến ngày
            <input
              type="date"
              name="to"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-800"
              aria-invalid={invalidRange}
              aria-describedby={invalidRange ? "news-date-error" : undefined}
            />
          </label>
          <Button type="submit">Lọc tin</Button>
          <Button type="reset" variant="secondary">
            Xóa bộ lọc
          </Button>
        </form>

        {invalidRange && (
          <Alert kind="error" className="mt-3">
            <span id="news-date-error">Đến ngày phải bằng hoặc sau Từ ngày.</span>
          </Alert>
        )}
      </Card>

      {news.loading && <Spinner />}
      {news.error && (
        <Alert kind="error">
          Không tải được tin tức.{" "}
          <button className="font-semibold underline" onClick={news.reload}>
            Thử lại
          </button>
        </Alert>
      )}

      {!news.loading && news.data && (
        <Card title="Danh sách bản tin">
          {news.data.items.length === 0 && (
            <p className="text-sm text-slate-600">
              {hasFilters ? "Không tìm thấy tin phù hợp với bộ lọc." : "Chưa có tin tức."}
            </p>
          )}
          <ul className="divide-y divide-slate-100">
            {news.data.items.map((n) => (
              <li key={n.url} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div className="min-w-0 flex-1">
                  <a
                    href={n.url}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-brand-700 hover:underline"
                  >
                    {n.title}
                  </a>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {n.source} · {n.session_date}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    sentimentPill[n.sentiment_label] || "bg-slate-100 text-slate-600"
                  }`}
                >
                  Cảm xúc: {sentimentText[n.sentiment_label] ?? "Chưa đánh giá"}
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-4 rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
            Điểm cảm xúc được tính cho cả bài. Các mã được nhắc trong cùng bài có cùng điểm. Điểm này
            chỉ giúp diễn giải tin trong cùng phiên, không dùng để dự báo giá.
          </div>

          <p className="mt-3 text-xs text-slate-500">
            Tổng cộng {news.data.total.toLocaleString("vi-VN")} bài.
          </p>

          {user && (pageCount > 1 || page > 1) && (
            <nav aria-label="Phân trang tin tức" className="mt-3 flex items-center gap-3 text-sm">
              <Button variant="secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>
                Trang trước
              </Button>
              <span className="text-slate-600 tabular-nums">Trang {page}</span>
              <Button
                variant="secondary"
                disabled={page >= pageCount}
                onClick={() => setPage(page + 1)}
              >
                Trang sau
              </Button>
            </nav>
          )}
        </Card>
      )}
    </div>
  );
}
