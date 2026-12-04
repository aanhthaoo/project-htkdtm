
import Card from "../../components/Card.jsx";
import Alert from "../../components/Alert.jsx";
import Spinner from "../../components/Spinner.jsx";
import DataTable from "../../components/DataTable.jsx";
import useApi from "../../components/useApi.js";

const actionLabels = {
  increase: "Tăng tỷ trọng",
  decrease: "Giảm tỷ trọng",
  hold: "Giữ tỷ trọng",
};

const actionColors = {
  increase: "bg-green-100 text-green-700",
  decrease: "bg-red-100 text-red-700",
  hold: "bg-slate-100 text-slate-700",
};

const confidenceLabels = {
  high: "Cao",
  medium: "Trung bình",
  low: "Thấp",
};

const confidenceColors = {
  high: "bg-green-100 text-green-700",
  medium: "bg-amber-100 text-amber-700",
  low: "bg-red-100 text-red-700",
};

const formatPercent = (value) =>
  value == null
    ? "—"
    : `${(Number(value) * 100).toFixed(2)}%`;

const formatScore = (value) =>
  value == null ? "—" : Number(value).toFixed(2);

function ActionLabel({ value }) {
  return (
    <span
      className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${
        actionColors[value] || "bg-slate-100"
      }`}
    >
      {actionLabels[value] || value || "—"}
    </span>
  );
}

function ConfidenceLabel({ value }) {
  return (
    <span
      className={`inline-block rounded-full px-3 py-1 text-xs font-medium ${
        confidenceColors[value] || "bg-slate-100"
      }`}
    >
      {confidenceLabels[value] || value || "—"}
    </span>
  );
}

export default function RecommendationTable({ week = "" }) {
  const { data, loading, error, reload } = useApi(
    "/api/recommendations",
    {
      params: week ? { week } : {},
    }
  );

  const rows = [...(data?.items || [])].sort(
    (a, b) => (b.score ?? 0) - (a.score ?? 0)
  );

  const increase = rows.filter(
    (row) => row.action === "increase"
  ).length;

  const decrease = rows.filter(
    (row) => row.action === "decrease"
  ).length;

  const hold = rows.filter(
    (row) => row.action === "hold"
  ).length;

  return (
    <Card title="Khuyến nghị theo ngành">

      {loading && <Spinner />}

      {error && (
        <Alert kind="error">
          <p>{error.message || String(error)}</p>

          <button
            onClick={reload}
            className="mt-2 rounded border px-3 py-1"
          >
            Thử lại
          </button>
        </Alert>
      )}

      {!loading && !error && data && (
        <>
          {data.stub && (
            <Alert kind="warning">
              Chưa có kết quả khuyến nghị thực tế.
            </Alert>
          )}

          {/* Thông tin khuyến nghị */}

          <div className="mb-4 rounded-lg bg-slate-50 p-4">
            <p className="text-sm">
              <strong>Tuần khuyến nghị:</strong>{" "}
              {data.week || "—"}
            </p>

            <p className="mt-1 text-sm">
              <strong>Phiên bản quy tắc:</strong>{" "}
              {data.rule_version || "—"}
            </p>
          </div>

          {/* Thống kê khuyến nghị */}

          <div className="mb-5 grid gap-4 sm:grid-cols-3">

            <div className="rounded-lg border bg-green-50 p-4">
              <p className="text-sm text-slate-600">
                Tăng tỷ trọng
              </p>

              <p className="mt-2 text-3xl font-bold text-green-600">
                {increase}
              </p>

              <p className="text-xs text-slate-500">
                ngành
              </p>
            </div>

            <div className="rounded-lg border bg-red-50 p-4">
              <p className="text-sm text-slate-600">
                Giảm tỷ trọng
              </p>

              <p className="mt-2 text-3xl font-bold text-red-600">
                {decrease}
              </p>

              <p className="text-xs text-slate-500">
                ngành
              </p>
            </div>

            <div className="rounded-lg border bg-slate-50 p-4">
              <p className="text-sm text-slate-600">
                Giữ tỷ trọng
              </p>

              <p className="mt-2 text-3xl font-bold text-slate-600">
                {hold}
              </p>

              <p className="text-xs text-slate-500">
                ngành
              </p>
            </div>

          </div>

          {/* Bảng khuyến nghị */}

          {!rows.length ? (
            <Alert kind="info">
              Chưa có khuyến nghị cho tuần đang xem.
            </Alert>
          ) : (
            <DataTable
              rowKey="icb_l2_code"
              rows={rows}
              columns={[
                {
                  key: "icb_l2_code",
                  label: "Mã ngành",
                },
                {
                  key: "name_vi",
                  label: "Tên ngành",
                },
                {
                  key: "action",
                  label: "Khuyến nghị",
                  render: (row) => (
                    <ActionLabel value={row.action} />
                  ),
                },
                {
                  key: "prob_inflow",
                  label: "Xác suất mua ròng",
                  render: (row) =>
                    formatPercent(row.prob_inflow),
                },
                {
                  key: "score",
                  label: "Điểm",
                  render: (row) => (
                    <span
                      className={
                        row.score > 0
                          ? "font-medium text-green-600"
                          : row.score < 0
                            ? "font-medium text-red-600"
                            : "text-slate-600"
                      }
                    >
                      {formatScore(row.score)}
                    </span>
                  ),
                },
                {
                  key: "confidence",
                  label: "Độ chắc chắn",
                  render: (row) => (
                    <ConfidenceLabel value={row.confidence} />
                  ),
                },
                {
                  key: "signal",
                  label: "Tín hiệu",
                  render: (row) =>
                    !row.signal || row.signal === "none"
                      ? "Không có"
                      : row.signal,
                },
                {
                  key: "signals",
                  label: "Tín hiệu thành phần",
                  render: (row) => (
                    <div className="space-y-1">
                      {(row.signals || []).map((signal, index) => (
                        <p
                          key={index}
                          className="text-xs text-slate-600"
                        >
                          • {signal}
                        </p>
                      ))}
                    </div>
                  ),
                },
                {
                  key: "reason",
                  label: "Giải thích",
                  render: (row) => (
                    <p className="text-sm">
                      {row.reason || "—"}
                    </p>
                  ),
                },
              ]}
            />
          )}

          {/* Hướng dẫn đọc kết quả */}

          <div className="mt-5 rounded-lg bg-slate-50 p-4 text-sm">
            <h3 className="font-semibold">
              Hướng dẫn đọc khuyến nghị
            </h3>

            <p className="mt-2">
              Tăng tỷ trọng: mô hình quy tắc ghi nhận
              tín hiệu tích cực đối với ngành.
            </p>

            <p className="mt-1">
              Giảm tỷ trọng: mô hình quy tắc ghi nhận
              tín hiệu tiêu cực đối với ngành.
            </p>

            <p className="mt-1">
              Giữ tỷ trọng: tín hiệu chưa đủ rõ ràng
              để thay đổi tỷ trọng.
            </p>

            <p className="mt-3 text-xs text-slate-500">
              Độ chắc chắn của quy tắc không đồng nghĩa
              với xác suất sinh lời trong tương lai.
            </p>
          </div>

          <p className="mt-3 text-xs text-slate-500">
            {data.disclaimer ||
              "Thông tin chỉ phục vụ học tập, không phải khuyến nghị đầu tư."}
          </p>
        </>
      )}
    </Card>
  );
}
