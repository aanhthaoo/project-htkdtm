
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
                  render: (row) => {
                    if (row.signal === "mismatch") {
                      return (
                        <span className="inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
                          ⚠ Lệch pha
                        </span>
                      );
                    }

                    return !row.signal || row.signal === "none"
                      ? "Không có"
                      : row.signal;
                  },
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
              Điểm khuyến nghị được tổng hợp từ dự báo chiều
              dòng tiền, tín hiệu đảo chiều và cảm xúc ngành.
            </p>

            <p className="mt-2">
              <strong>Tăng tỷ trọng:</strong> Điểm từ 0,5 trở lên.
            </p>

            <p className="mt-1">
              <strong>Giảm tỷ trọng:</strong> Điểm từ -0,5 trở xuống.
            </p>

            <p className="mt-1">
              <strong>Giữ tỷ trọng:</strong> Điểm nằm giữa
              -0,5 và 0,5.
            </p>

            <p className="mt-2">
              Các ngưỡng được xác định trước và không
              tinh chỉnh theo kết quả backtest.
            </p>

            <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-800">
              <strong>⚠ Cảnh báo lệch pha (mismatch):</strong>

              <p className="mt-1">
                Cảm xúc ngành và dòng tiền có tín hiệu trái chiều.
                Khi đó, tổng điểm khuyến nghị được nhân với 0,5
                để giảm mức độ mạnh của tín hiệu.
              </p>
            </div>

            <p className="mt-3">
              Khuyến nghị có khả năng phân biệt chiều dòng tiền
              khối ngoại tuần sau, nhưng không mang lại lợi suất
              vượt trội so với chiến lược mua đều 19 ngành
              sau khi tính phí giao dịch.
            </p>

            <p className="mt-2">
              Backtest ngoài mẫu trong 147 tuần giai đoạn
              2024–2026 cho thấy danh mục lệch đạt -3,1%
              sau phí, trong khi mua đều 19 ngành đạt +6,8%.
            </p>

            <p className="mt-2 font-medium">
              Khuyến nghị là công cụ theo dõi dòng tiền,
              không phải tín hiệu sinh lời.
            </p>

            <p className="mt-3 text-xs text-slate-500">
              Độ chắc chắn của quy tắc không đồng nghĩa
              với xác suất sinh lời trong tương lai.
            </p>

            <p className="mt-2 text-xs text-slate-500">
              Nguồn: docs/ml_ket_qua.md, mục 5.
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
