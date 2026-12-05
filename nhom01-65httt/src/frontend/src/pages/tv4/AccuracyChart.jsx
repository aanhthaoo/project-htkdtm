
import { useState } from "react";
import Card from "../../components/Card.jsx";
import Alert from "../../components/Alert.jsx";
import Spinner from "../../components/Spinner.jsx";
import useApi from "../../components/useApi.js";

const percent = (value) =>
  value == null ? "—" : `${(value * 100).toFixed(2)}%`;

export default function AccuracyChart() {
  const [weeks, setWeeks] = useState(12);

  const { data, loading, error } = useApi(
    "/api/predictions/accuracy",
    {
      params: { weeks },
    }
  );

  const points = [...(data?.points || [])].sort(
    (a, b) =>
      a.week_start_date.localeCompare(b.week_start_date)
  );

  const ai = data?.overall_accuracy;
  const baseline = data?.overall_baseline_accuracy;

  const difference =
    ai == null || baseline == null
      ? null
      : (ai - baseline) * 100;

  const width = 900;
  const height = 320;

  const x = (index) =>
    65 + index * 780 / Math.max(points.length - 1, 1);

  const y = (value) => 260 - value * 220;

  function createLine(key) {
    return points
      .map((point, index) =>
        point[key] == null
          ? null
          : `${x(index)},${y(point[key])}`
      )
      .filter(Boolean)
      .join(" ");
  }

  return (
    <Card title="So sánh độ chính xác mô hình và mô hình cơ sở">
      {/* Bộ lọc */}
      <div className="mb-4 flex items-center gap-3">
        <label htmlFor="accuracy-weeks">
          Khoảng thời gian:
        </label>

        <select
          id="accuracy-weeks"
          value={weeks}
          onChange={(e) =>
            setWeeks(Number(e.target.value))
          }
          className="rounded-lg border px-3 py-2"
        >
          <option value={12}>12 tuần</option>
          <option value={26}>26 tuần</option>
          <option value={52}>52 tuần</option>
          <option value={104}>104 tuần</option>
        </select>
      </div>

      {loading && <Spinner />}

      {error && (
        <Alert kind="error">
          {error.message}
        </Alert>
      )}

      {!loading && !error && data && (
        <>
          {data.stub && (
            <Alert kind="warning">
              Chưa có dữ liệu đánh giá thực tế.
            </Alert>
          )}

          {/* Các thẻ KPI */}
          <div className="mb-6 grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border bg-blue-50 p-4">
              <p className="text-sm text-slate-600">
                Độ chính xác mô hình
              </p>

              <p className="mt-2 text-3xl font-bold text-blue-600">
                {percent(ai)}
              </p>
            </div>

            <div className="rounded-xl border bg-amber-50 p-4">
              <p className="text-sm text-slate-600">
                Độ chính xác mô hình cơ sở
              </p>

              <p className="mt-2 text-3xl font-bold text-amber-600">
                {percent(baseline)}
              </p>
            </div>

            <div className="rounded-xl border bg-slate-50 p-4">
              <p className="text-sm text-slate-600">
                Chênh lệch
              </p>

              <p
                className={`mt-2 text-3xl font-bold ${
                  difference == null
                    ? "text-slate-500"
                    : difference >= 0
                      ? "text-green-600"
                      : "text-red-600"
                }`}
              >
                {difference == null
                  ? "—"
                  : `${difference > 0 ? "+" : ""}${difference.toFixed(2)}`}
              </p>

              <p className="text-xs text-slate-500">
                Điểm phần trăm
              </p>
            </div>
          </div>

          {/* Biểu đồ */}
          {points.length > 0 ? (
            <div className="overflow-x-auto">
              <svg
                viewBox={`0 0 ${width} ${height}`}
                className="w-full min-w-[600px]"
                role="img"
                aria-label="Biểu đồ độ chính xác mô hình và mô hình cơ sở"
              >
                {/* Trục tung */}
                {[0, 0.25, 0.5, 0.75, 1].map((value) => (
                  <g key={value}>
                    <line
                      x1="65"
                      y1={y(value)}
                      x2="845"
                      y2={y(value)}
                      stroke="#e2e8f0"
                    />

                    <text
                      x="15"
                      y={y(value) + 4}
                      fontSize="12"
                      fill="#64748b"
                    >
                      {value * 100}%
                    </text>
                  </g>
                ))}

                {/* Đường mô hình */}
                <polyline
                  points={createLine("accuracy")}
                  fill="none"
                  stroke="#2563eb"
                  strokeWidth="3"
                />

                {/* Đường mô hình cơ sở */}
                <polyline
                  points={createLine("baseline_accuracy")}
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="3"
                  strokeDasharray="7 4"
                />

                {/* Các điểm dữ liệu */}
                {points.map((point, index) => (
                  <g key={point.week_start_date}>
                    {point.accuracy != null && (
                      <circle
                        cx={x(index)}
                        cy={y(point.accuracy)}
                        r="4"
                        fill="#2563eb"
                      >
                        <title>
                          {point.week_start_date}
                          {" | Mô hình: "}
                          {percent(point.accuracy)}
                          {" | Số ngành: "}
                          {point.n_sectors}
                        </title>
                      </circle>
                    )}

                    {point.baseline_accuracy != null && (
                      <circle
                        cx={x(index)}
                        cy={y(point.baseline_accuracy)}
                        r="4"
                        fill="#f59e0b"
                      >
                        <title>
                          {point.week_start_date}
                          {" | Mô hình cơ sở: "}
                          {percent(point.baseline_accuracy)}
                        </title>
                      </circle>
                    )}
                  </g>
                ))}

                {/* Trục thời gian */}
                {points.map((point, index) =>
                  index === 0 ||
                  index === points.length - 1 ||
                  index % Math.ceil(points.length / 6) === 0 ? (
                    <text
                      key={point.week_start_date}
                      x={x(index)}
                      y="285"
                      fontSize="11"
                      textAnchor="middle"
                      fill="#64748b"
                    >
                      {point.week_start_date}
                    </text>
                  ) : null
                )}
              </svg>

              <div className="flex justify-center gap-8 text-sm">
                <span className="font-medium text-blue-600">
                  ● Mô hình 
                </span>

                <span className="font-medium text-amber-600">
                  ● Mô hình cơ sở
                </span>
              </div>
            </div>
          ) : (
            <p className="py-6 text-center text-slate-500">
              Chưa có dữ liệu đánh giá.
            </p>
          )}

          {/* Bảng kết quả theo tuần */}
          <div className="mt-6 overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead className="bg-slate-100">
                <tr>
                  <th className="border p-3">Tuần</th>
                  <th className="border p-3">Độ chính xác mô hình</th>
                  <th className="border p-3">Độ chính xác mô hình cơ sở</th>
                  <th className="border p-3">Chênh lệch</th>
                  <th className="border p-3">Số ngành</th>
                </tr>
              </thead>

              <tbody>
                {points.map((point) => {
                  const diff =
                    point.accuracy == null ||
                    point.baseline_accuracy == null
                      ? null
                      : (
                          point.accuracy -
                          point.baseline_accuracy
                        ) * 100;

                  return (
                    <tr key={point.week_start_date}>
                      <td className="border p-3">
                        {point.week_start_date}
                      </td>

                      <td className="border p-3 text-center text-blue-600">
                        {percent(point.accuracy)}
                      </td>

                      <td className="border p-3 text-center text-amber-600">
                        {percent(point.baseline_accuracy)}
                      </td>

                      <td
                        className={`border p-3 text-center ${
                          diff != null && diff >= 0
                            ? "text-green-600"
                            : "text-red-600"
                        }`}
                      >
                        {diff == null
                          ? "—"
                          : `${diff > 0 ? "+" : ""}${diff.toFixed(2)}`}
                      </td>

                      <td className="border p-3 text-center">
                        {point.n_sectors}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="mt-4 rounded-lg bg-slate-50 p-4 text-sm">
            <strong>Giải thích:</strong>

            <p className="mt-2">
              Accuracy đo tỷ lệ dự báo đúng chiều dòng tiền.
              Chênh lệch trên biểu đồ phản ánh kết quả 
              trong khoảng thời gian đang xem.
            </p>

            <p className="mt-2">
              Theo kết quả đánh giá ngoài mẫu, dự báo chiều
              dòng tiền đạt độ chính xác 63,4% so với 62,6%
              của mô hình cơ sở, nhưng chưa vượt trội
              có ý nghĩa thống kê.
            </p>

            <p className="mt-2">
              Tuy nhiên, dự báo giá trị dòng tiền ròng
              tốt hơn rõ rệt so với mô hình cơ sở.
            </p>

            <p className="mt-2 text-xs text-slate-500">
              Nguồn: docs/ml_ket_qua.md, mục 2.
            </p>

            <p className="mt-2 text-xs text-slate-500">
              {data.disclaimer}
            </p>
          </div>
        </>
      )}
    </Card>
  );
}
