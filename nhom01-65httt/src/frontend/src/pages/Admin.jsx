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

function fmtPct(v) {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return "—";
  return `${(Number(v) * 100).toFixed(1)}%`;
}

// Cấu trúc thật của dw.dim_model.metrics: độ chính xác mô hình nằm lồng trong "model" (không phải ở cấp ngoài cùng),
// mô hình cơ sở nằm ở "baseline_same_as_last_week" (dự báo) hoặc "baseline_majority" (cảm xúc: chọn lớp phổ biến nhất).
function extractModelAccuracy(metrics = {}) {
  return metrics.model?.accuracy ?? metrics.accuracy ?? metrics.report_accuracy ?? metrics.dev_accuracy ?? null;
}

function extractBaseline(metrics = {}) {
  const sameAsLastWeek =
    metrics.accuracy_baseline_same_as_last_week ??
    metrics.baseline_same_as_last_week?.accuracy ??
    metrics.report_baseline ??
    metrics.baseline;
  if (typeof sameAsLastWeek === "number") return { value: sameAsLastWeek, label: "tuần sau giống tuần này" };
  const majority = metrics.baseline_majority?.accuracy;
  if (typeof majority === "number") return { value: majority, label: "luôn chọn lớp phổ biến nhất" };
  return { value: null, label: null };
}

const NESTED_METRICS = ["auc", "f1_macro", "log_loss"]; // lấy từ metrics.model
const TOP_METRICS = ["silhouette", "k", "n_clustered", "n_tail_clustered", "n", "weeks", "test_n", "train_n", "rule_version"];

function formatExtraMetrics(metrics = {}) {
  const fmt = (k, v) => `${k}: ${typeof v === "number" ? (Number.isInteger(v) ? v : Number(v).toFixed(3)) : v}`;
  const parts = [];
  for (const k of NESTED_METRICS) {
    const v = metrics.model?.[k];
    if (typeof v === "number") parts.push(fmt(k, v));
  }
  for (const k of TOP_METRICS) {
    const v = metrics[k];
    if (typeof v === "number" || typeof v === "string") parts.push(fmt(k, v));
  }
  return parts.length ? parts.join(" · ") : "—";
}

function ExtraMetrics({ metrics }) {
  const note = typeof metrics?.note === "string" ? metrics.note : "";
  return (
    <div>
      <div>{formatExtraMetrics(metrics)}</div>
      {note && (
        <details className="mt-1 text-xs text-slate-500">
          <summary className="cursor-pointer">Ghi chú</summary>
          <p className="mt-1 max-w-xl">{note}</p>
        </details>
      )}
    </div>
  );
}

export default function Admin() {
  const [dqSeverity, setDqSeverity] = useState("");
  const [dqFailedOnly, setDqFailedOnly] = useState(true);
  const [dqFrom, setDqFrom] = useState("");
  const [dqTo, setDqTo] = useState("");

  const dqParams = { page_size: 10, failed_only: dqFailedOnly };
  if (dqSeverity) dqParams.severity = dqSeverity;
  if (dqFrom) dqParams.from = dqFrom;
  if (dqTo) dqParams.to = dqTo;

  const users = useApi("/api/admin/users");
  const runs = useApi("/api/admin/etl/runs", { params: { page_size: 10 } });
  const dq = useApi("/api/admin/dq-log", { params: dqParams });
  const sources = useApi("/api/admin/sources");
  const models = useApi("/api/admin/models");

  const [job, setJob] = useState("after_close");
  const [etlLoading, setEtlLoading] = useState(false);
  const [etlMsg, setEtlMsg] = useState(null);
  const [sourceMsg, setSourceMsg] = useState(null);
  const [userMsg, setUserMsg] = useState(null);

  const hasRunningJob =
    etlLoading || Boolean(runs.data?.items?.some((r) => r.status === "running"));

  async function runEtl() {
    const prompt =
      job === "news"
        ? "Job 'news' mất 30-40 phút để làm sạch tin. Xác nhận chạy lại?"
        : `Xác nhận chạy lại job ${job}?`;
    if (!window.confirm(prompt)) return;
    setEtlMsg(null);
    setEtlLoading(true);
    try {
      const r = await api("/api/admin/etl/run", { method: "POST", body: { job } });
      setEtlMsg({ kind: "success", text: `Đã bắt đầu lần chạy #${r.run_id} (${r.status})` });
      runs.reload();
    } catch (err) {
      const text =
        err.status === 409
          ? "Đang có một lần chạy ETL khác (409), vui lòng thử lại sau."
          : err.message || "Không thể khởi chạy ETL.";
      setEtlMsg({ kind: "error", text });
    } finally {
      setEtlLoading(false);
    }
  }

  async function patchUser(id, patch) {
    if (patch.is_active === false && !window.confirm("Xác nhận khóa tài khoản này?")) return;
    setUserMsg(null);
    try {
      await api(`/api/admin/users/${id}`, { method: "PATCH", body: patch });
      setUserMsg({ kind: "success", text: "Đã cập nhật người dùng." });
      users.reload();
    } catch (err) {
      setUserMsg({ kind: "error", text: err.message || "Không cập nhật được người dùng." });
    }
  }

  async function patchSource(code, is_enabled) {
    setSourceMsg(null);
    try {
      await api(`/api/admin/sources/${code}`, { method: "PUT", body: { is_enabled } });
      setSourceMsg({
        kind: "success",
        text: `Đã ${is_enabled ? "bật" : "tắt"} nguồn ${code}.`,
      });
      sources.reload();
    } catch (err) {
      setSourceMsg({ kind: "error", text: err.message || "Không cập nhật được nguồn thu thập." });
    }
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
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <select
            className="rounded-md border border-slate-300 px-3 py-2 text-sm"
            value={job}
            onChange={(e) => setJob(e.target.value)}
            disabled={etlLoading}
          >
            {JOBS.map((j) => (
              <option key={j.value} value={j.value}>
                {j.label}
              </option>
            ))}
          </select>
          <Button onClick={runEtl} disabled={hasRunningJob}>
            {hasRunningJob ? "Đang chạy..." : "Chạy"}
          </Button>
          {hasRunningJob && (
            <span className="text-xs font-medium text-amber-600">
              Hệ thống đang có tác vụ ETL chạy nền
            </span>
          )}
        </div>
        {etlMsg && <Alert kind={etlMsg.kind}>{etlMsg.text}</Alert>}
        {runs.loading && <Spinner />}
        {runs.data && (
          <DataTable
            rows={runs.data.items}
            columns={[
              { key: "id", label: "#" },
              { key: "job", label: "Công việc" },
              { key: "trigger_type", label: "Nguồn kích hoạt" },
              { key: "status", label: "Trạng thái" },
              {
                key: "started_at",
                label: "Bắt đầu",
                render: (r) => new Date(r.started_at).toLocaleString("vi-VN"),
              },
            ]}
          />
        )}
      </Card>

      <Card title="Nhật ký chất lượng dữ liệu (dw.dq_log)">
        <div className="mb-3 flex flex-wrap items-center gap-3 text-sm">
          <label className="flex items-center gap-1.5">
            <span>Mức độ:</span>
            <select
              className="rounded border border-slate-300 px-2 py-1"
              value={dqSeverity}
              onChange={(e) => setDqSeverity(e.target.value)}
            >
              <option value="">Tất cả</option>
              <option value="error">error</option>
              <option value="warning">warning</option>
              <option value="info">info</option>
            </select>
          </label>
          <label className="flex items-center gap-1.5">
            <span>Từ ngày:</span>
            <input
              type="date"
              className="rounded border border-slate-300 px-2 py-1"
              value={dqFrom}
              onChange={(e) => setDqFrom(e.target.value)}
            />
          </label>
          <label className="flex items-center gap-1.5">
            <span>Đến ngày:</span>
            <input
              type="date"
              className="rounded border border-slate-300 px-2 py-1"
              value={dqTo}
              onChange={(e) => setDqTo(e.target.value)}
            />
          </label>
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={dqFailedOnly}
              onChange={(e) => setDqFailedOnly(e.target.checked)}
            />
            <span>Chỉ hiện chưa đạt</span>
          </label>
        </div>
        {dq.loading && <Spinner />}
        {dq.data && (
          <DataTable
            rows={dq.data.items}
            empty="Không có bản ghi phù hợp"
            columns={[
              { key: "check_name", label: "Kiểm tra" },
              { key: "severity", label: "Mức" },
              {
                key: "passed",
                label: "Kết quả",
                render: (row) => (row.passed ? "Đạt" : "Chưa đạt"),
              },
              { key: "business_date", label: "Ngày" },
              { key: "metric_value", label: "Giá trị", align: "right" },
            ]}
          />
        )}
      </Card>

      <Card title="Nguồn thu thập">
        {sourceMsg && (
          <div className="mb-3">
            <Alert kind={sourceMsg.kind}>{sourceMsg.text}</Alert>
          </div>
        )}
        {sources.loading && <Spinner />}
        {sources.data && (
          <DataTable
            rowKey="code"
            rows={sources.data}
            columns={[
              { key: "code", label: "Nguồn" },
              { key: "name", label: "Tên" },
              { key: "kind", label: "Loại" },
              {
                key: "is_enabled",
                label: "Trạng thái",
                render: (row) => (
                  <Button variant="secondary" onClick={() => patchSource(row.code, !row.is_enabled)}>
                    {row.is_enabled ? "Tắt" : "Bật"}
                  </Button>
                ),
              },
            ]}
          />
        )}
      </Card>

      <Card title="Hiệu năng mô hình">
        {models.loading && <Spinner />}
        {models.data?.items && (
          <DataTable
            rowKey="model_key"
            rows={models.data.items}
            columns={[
              { key: "name", label: "Mô hình" },
              { key: "task", label: "Nhiệm vụ" },
              { key: "version", label: "Phiên bản" },
              {
                key: "accuracy",
                label: "Accuracy mô hình",
                align: "right",
                render: (row) => fmtPct(extractModelAccuracy(row.metrics)),
              },
              {
                key: "baseline",
                label: "Accuracy cơ sở",
                align: "right",
                render: (row) => {
                  const base = extractBaseline(row.metrics);
                  return (
                    <div>
                      <div>{fmtPct(base.value)}</div>
                      {base.label && <div className="text-xs text-slate-500">{base.label}</div>}
                    </div>
                  );
                },
              },
              {
                key: "metrics",
                label: "Chỉ số khác",
                render: (row) => <ExtraMetrics metrics={row.metrics} />,
              },
            ]}
          />
        )}
      </Card>

      <Card title="Người dùng">
        {userMsg && (
          <div className="mb-3">
            <Alert kind={userMsg.kind}>{userMsg.text}</Alert>
          </div>
        )}
        {users.loading && <Spinner />}
        {users.data && (
          <DataTable
            rows={users.data.items}
            columns={[
              { key: "email", label: "Email" },
              {
                key: "role",
                label: "Vai trò",
                render: (u) => (
                  <select
                    value={u.role}
                    onChange={(event) => patchUser(u.id, { role: event.target.value })}
                    className="rounded border px-2 py-1 text-sm"
                  >
                    <option value="investor">Nhà đầu tư</option>
                    <option value="admin">Quản trị</option>
                  </select>
                ),
              },
              {
                key: "is_active",
                label: "Hoạt động",
                render: (u) => (
                  <Button variant="secondary" onClick={() => patchUser(u.id, { is_active: !u.is_active })}>
                    {u.is_active ? "Khóa" : "Mở khóa"}
                  </Button>
                ),
              },
            ]}
          />
        )}
      </Card>
    </div>
  );
}
