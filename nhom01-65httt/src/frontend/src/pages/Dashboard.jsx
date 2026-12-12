import { useSearchParams } from "react-router-dom";
import Card from "../components/Card.jsx";
import PageHeader from "../components/PageHeader.jsx";
import Spinner from "../components/Spinner.jsx";
import Alert from "../components/Alert.jsx";
import SupersetEmbed from "../components/SupersetEmbed.jsx";
import useApi from "../components/useApi.js";

const DEFAULT_KEY = "sector-rotation";

// Dashboard Superset đầy đủ (nhà đầu tư). Danh sách lấy từ backend theo vai trò (/api/superset/dashboards),
// nên thêm dashboard mới chỉ cần đăng ký ở core_superset.py; chọn dashboard bằng ?key=.
export default function Dashboard() {
  const [params, setParams] = useSearchParams();
  const list = useApi("/api/superset/dashboards");
  const items = list.data ?? [];
  const wanted = params.get("key") ?? DEFAULT_KEY;
  const current = items.find((d) => d.key === wanted) ?? items.find((d) => d.key === DEFAULT_KEY) ?? items[0];

  return (
    <div className="space-y-4">
      <PageHeader title={current?.title ?? "Luân chuyển ngành"} subtitle="Dashboard Superset nhúng, dữ liệu kho dw" />
      {list.loading && <Spinner />}
      {list.error && <Alert kind="error">{list.error.message}</Alert>}
      {items.length > 1 && (
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Chọn dashboard">
          {items.map((d) => (
            <button
              key={d.key}
              role="tab"
              aria-selected={d.key === current?.key}
              onClick={() => setParams({ key: d.key })}
              className={`rounded-md px-3 py-1.5 text-sm ${
                d.key === current?.key ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {d.title}
            </button>
          ))}
        </div>
      )}
      {current && (
        <Card>
          <SupersetEmbed key={current.key} dashboardKey={current.key} height={720} />
        </Card>
      )}
    </div>
  );
}
