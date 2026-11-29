import { useState } from "react";
import { api } from "../api/client.js";
import Alert from "../components/Alert.jsx";
import Button from "../components/Button.jsx";
import Card from "../components/Card.jsx";
import DataTable from "../components/DataTable.jsx";
import PageHeader from "../components/PageHeader.jsx";
import Spinner from "../components/Spinner.jsx";
import useApi from "../components/useApi.js";

const JOBS = [
  { value: "after_close", label: "Chuỗi sau phiên (giá, quốc tế, dbt, chất lượng)" },
  { value: "rss", label: "Thu thập RSS" },
  { value: "dbt", label: "Dựng lại kho (dbt run)" },
  { value: "quality", label: "Kiểm thử và kiểm tra chất lượng" },
  { value: "news", label: "Làm sạch tin (30-40 phút)" },
];

// Trang quản trị mẫu: người dùng, chạy lại ETL, nhật ký chạy. TV2 hoàn thiện.
export default function Admin() {
  const users = useApi("/api/admin/users");
  const runs = useApi("/api/admin/etl/runs", { params: { page_size: 10 } });
  const dq = useApi("/api/admin/dq-log", { params: { page_size: 10, failed_only: true } });
  const sources = useApi("/api/admin/sources");
  const models = useApi("/api/admin/models");
  const [job, setJob] = useState("after_close");
  const [message, setMessage] = useState(null);

  async function runEtl() {
    if (!window.confirm(`Xác nhận chạy lại job ${job}?`)) return;
    setMessage(null);
    try {
      const r = await api("/api/admin/etl/run", { method: "POST", body: { job } });
      setMessage({ kind: "success", text: `Đã bắt đầu lần chạy #${r.run_id}` });
      runs.reload();
    } catch (err) {
      setMessage({ kind: "error", text: err.message });
    }
  }

  async function patchUser(id, patch) {
    if (patch.is_active === false && !window.confirm("Xác nhận khóa tài khoản này?")) return;
    await api(`/api/admin/users/${id}`, { method: "PATCH", body: patch });
    users.reload();
  }

  async function patchSource(code, is_enabled) {
    await api(`/api/admin/sources/${code}`, { method: "PUT", body: { is_enabled } });
    sources.reload();
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Quản trị" />
      <Card
        title="Chạy lại ETL"
        actions={
          <Button variant="secondary" onClick={runs.reload}>
            Làm mới
          </Button>
        }
      >
        <div className="mb-3 flex gap-2">
          <select
            className="rounded-md border border-slate-300 px-3 py-2 text-sm"
            value={job}
            onChange={(e) => setJob(e.target.value)}
          >
            {JOBS.map((j) => (
              <option key={j.value} value={j.value}>
                {j.label}
              </option>
            ))}
          </select>
          <Button onClick={runEtl}>Chạy</Button>
        </div>
        {message && <Alert kind={message.kind}>{message.text}</Alert>}
        {runs.loading && <Spinner />}
        {runs.data && (
          <DataTable
            rows={runs.data.items}
            columns={[
              { key: "id", label: "#" },
              { key: "job", label: "Công việc" },
              { key: "trigger_type", label: "Nguồn kích hoạt" },
              { key: "status", label: "Trạng thái" },
              { key: "started_at", label: "Bắt đầu", render: (r) => new Date(r.started_at).toLocaleString("vi-VN") },
            ]}
          />
        )}
      </Card>
      <Card title="Kiểm tra chất lượng chưa đạt (mới nhất)">
        {dq.data && (
          <DataTable
            rows={dq.data.items}
            empty="Không có kiểm tra nào chưa đạt"
            columns={[
              { key: "check_name", label: "Kiểm tra" },
              { key: "severity", label: "Mức" },
              { key: "business_date", label: "Ngày" },
              { key: "metric_value", label: "Giá trị", align: "right" },
            ]}
          />
        )}
      </Card>
      <Card title="Nguồn thu thập">
        {sources.data && (
          <DataTable
            rows={sources.data}
            columns={[
              { key: "code", label: "Nguồn" },
              { key: "name", label: "Tên" },
              { key: "kind", label: "Loại" },
              { key: "is_enabled", label: "Trạng thái", render: (row) => (
                <Button variant="secondary" onClick={() => patchSource(row.code, !row.is_enabled)}>
                  {row.is_enabled ? "Tắt" : "Bật"}
                </Button>
              ) },
            ]}
          />
        )}
      </Card>
      <Card title="Hiệu năng mô hình">
        {models.data?.items && (
          <DataTable
            rows={models.data.items}
            columns={[
              { key: "name", label: "Mô hình" },
              { key: "task", label: "Nhiệm vụ" },
              { key: "version", label: "Phiên bản" },
              { key: "metrics", label: "Chỉ số", render: (row) => JSON.stringify(row.metrics || {}) },
            ]}
          />
        )}
      </Card>
      <Card title="Người dùng">
        {users.data && (
          <DataTable
            rows={users.data.items}
            columns={[
              { key: "email", label: "Email" },
              { key: "role", label: "Vai trò", render: (u) => (
                <select
                  value={u.role}
                  onChange={(event) => patchUser(u.id, { role: event.target.value })}
                  className="rounded border px-2 py-1 text-sm"
                >
                  <option value="investor">Nhà đầu tư</option>
                  <option value="admin">Quản trị</option>
                </select>
              ) },
              { key: "is_active", label: "Hoạt động", render: (u) => (
                <Button variant="secondary" onClick={() => patchUser(u.id, { is_active: !u.is_active })}>
                  {u.is_active ? "Khóa" : "Mở khóa"}
                </Button>
              ) },
            ]}
          />
        )}
      </Card>
    </div>
  );
}
