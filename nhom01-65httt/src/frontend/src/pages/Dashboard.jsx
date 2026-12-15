import { Link, useSearchParams } from "react-router-dom";
import Alert from "../components/Alert.jsx";
import Card from "../components/Card.jsx";
import PageHeader from "../components/PageHeader.jsx";
import Spinner from "../components/Spinner.jsx";
import SupersetEmbed from "../components/SupersetEmbed.jsx";
import useApi from "../components/useApi.js";

const DEFAULT_KEY = "sector-rotation";

const DASHBOARD_DESC = {
  overview: "Tổng quan chỉ số thị trường, thanh khoản và diễn biến dòng tiền theo ngày.",
  "sector-rotation": "Phân tích đa chiều luân chuyển dòng tiền giữa 19 ngành ICB cấp 2.",
  macro: "Đối chiếu các biến số vĩ mô quốc tế và trong nước với dòng tiền khối ngoại.",
};

// Dashboard Superset đầy đủ (nhà đầu tư). Danh sách lấy từ backend theo vai trò (/api/superset/dashboards).
export default function Dashboard() {
  const [params, setParams] = useSearchParams();
  const list = useApi("/api/superset/dashboards");
  const items = list.data ?? [];
  const wanted = params.get("key") ?? DEFAULT_KEY;
  const current =
    items.find((d) => d.key === wanted) ??
    items.find((d) => d.key === DEFAULT_KEY) ??
    items[0];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Báo cáo BI chuyên sâu (Apache Superset)"
        title={current?.title ?? "Luân chuyển ngành"}
        subtitle="Dashboard BI nhúng trực tiếp từ kho dữ liệu dw — dành cho phân tích đa chiều"
        guide={
          DASHBOARD_DESC[current?.key] ||
          "Khám phá trực quan số liệu tổng hợp từ kho dữ liệu phân tích."
        }
      >
        <div className="flex flex-wrap gap-2 text-xs">
          <Link
            to="/sectors"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
          >
            Bản đồ nhiệt tương tác →
          </Link>
          <Link
            to="/forecast"
            className="rounded-xl bg-brand-50 px-3 py-2 font-semibold text-brand-700 hover:bg-brand-100"
          >
            Xem dự báo AI →
          </Link>
        </div>
      </PageHeader>

      {list.loading && <Spinner />}
      {list.error && <Alert kind="error">{list.error.message}</Alert>}

      {items.length > 1 && (
        <div
          className="inline-flex flex-wrap gap-1.5 rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-sm"
          role="tablist"
          aria-label="Chọn dashboard"
        >
          {items.map((d) => (
            <button
              key={d.key}
              type="button"
              role="tab"
              aria-selected={d.key === current?.key}
              onClick={() => setParams({ key: d.key })}
              className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
                d.key === current?.key
                  ? "bg-brand-600 text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              {d.title}
            </button>
          ))}
        </div>
      )}

      {current && (
        <Card subtitle={DASHBOARD_DESC[current.key]}>
          <SupersetEmbed key={current.key} dashboardKey={current.key} height={760} />
        </Card>
      )}
    </div>
  );
}
