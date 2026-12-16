import { useState } from "react";
import Alert from "../../components/Alert.jsx";
import Card from "../../components/Card.jsx";
import GlossaryTip from "../../components/GlossaryTip.jsx";
import Spinner from "../../components/Spinner.jsx";
import useApi from "../../components/useApi.js";

const percent = (value) =>
  value == null ? "—" : `${(value * 100).toFixed(2)}%`;

export default function AccuracyChart() {
  const [weeks, setWeeks] = useState(12);

  const { data, loading, error } = useApi("/api/predictions/accuracy", {
    params: { weeks },
  });

  const points = [...(data?.points || [])].sort((a, b) =>
    a.week_start_date.localeCompare(b.week_start_date),
  );

  const ai = data?.overall_accuracy;
  const baseline = data?.overall_baseline_accuracy;
  const difference =
    ai == null || baseline == null ? null : (ai - baseline) * 100;

  const width = 900;
  const height = 300;
  const x = (index) => 65 + (index * 780) / Math.max(points.length - 1, 1);
  const y = (value) => 250 - value * 210;

  function createLine(key) {
    return points
      .map((point, index) =>
        point[key] == null ? null : `${x(index)},${y(point[key])}`,
      )
      .filter(Boolean)
      .join(" ");
  }

  return (
    <Card
      title="Kiểm chứng độ chính xác: Mô hình AI vs Mô hình cơ sở"
      subtitle="Đối chiếu tỷ lệ đoán đúng chiều mua/bán ròng ngoài mẫu qua từng tuần"
      badge={<GlossaryTip term="baseline" />}
      actions={
        <div className="flex items-center gap-2 text-xs">
          <label htmlFor="accuracy-weeks" className="font-medium text-slate-600">
            Khoảng thời gian:
          </label>
          <select
            id="accuracy-weeks"
            value={weeks}
            onChange={(e) => setWeeks(Number(e.target.value))}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 font-medium text-slate-700"
          >
            <option value={12}>12 tuần</option>
            <option value={26}>26 tuần</option>
            <option value={52}>52 tuần</option>
            <option value={104}>104 tuần</option>
          </select>
        </div>
      }
    >
      <div className="mb-4 rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3 text-xs leading-relaxed text-slate-600">
        <strong className="text-slate-800">Cách hiểu cho người mới:</strong> Đường{" "}
        <span className="font-semibold text-brand-700">Xanh dương (AI)</span> thể hiện tỷ lệ dự báo
        đúng chiều dòng tiền. Đường{" "}
        <span className="font-semibold text-amber-700">Vàng nét đứt (Mô hình cơ sở)</span> là cách
        đoán theo quán tính “tuần sau giống hệt tuần này”. Đường xanh nằm cao hơn cho thấy AI vượt
        qua phép thử quán tính đơn giản.
      </div>

      {loading && <Spinner />}
      {error && <Alert kind="error">{error.message}</Alert>}

      {!loading && !error && data && (
        <>
          {data.stub && (
            <Alert kind="warning" className="mb-4">
              Chưa có dữ liệu đánh giá thực tế.
            </Alert>
          )}

          {/* 3 Thẻ KPI đối chiếu */}
          <div className="mb-5 grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-brand-200 bg-brand-50/50 p-4">
              <p className="text-xs font-medium text-slate-600">Độ chính xác mô hình</p>
              <p className="mt-1.5 text-3xl font-bold text-brand-700 tabular-nums">
                {percent(ai)}
              </p>
            </div>

            <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4">
              <p className="text-xs font-medium text-slate-600">Độ chính xác mô hình cơ sở</p>
              <p className="mt-1.5 text-3xl font-bold text-amber-700 tabular-nums">
                {percent(baseline)}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-medium text-slate-600">Chênh lệch AI vs Cơ sở</p>
              <p
                className={`mt-1.5 text-3xl font-bold tabular-nums ${
                  difference == null
                    ? "text-slate-500"
                    : difference >= 0
                      ? "text-up"
                      : "text-down"
                }`}
              >
                {difference == null
                  ? "—"
                  : `${difference > 0 ? "+" : ""}${difference.toFixed(2)}`}
              </p>
              <p className="text-xs text-slate-500">Điểm phần trăm</p>
            </div>
          </div>

          {/* Biểu đồ SVG (giữ strokeDasharray="7 4" cho baseline) */}
          {points.length > 0 ? (
            <div className="overflow-x-auto rounded-xl border border-slate-100 bg-white p-2">
              <svg
                viewBox={`0 0 ${width} ${height}`}
                className="w-full min-w-[600px]"
                role="img"
                aria-label="Biểu đồ độ chính xác mô hình và mô hình cơ sở"
              >
                {[0, 0.25, 0.5, 0.75, 1].map((value) => (
                  <g key={value}>
                    <line
                      x1="65"
                      y1={y(value)}
                      x2="845"
                      y2={y(value)}
                      stroke="#e2e8f0"
                    />
                    <text x="15" y={y(value) + 4} fontSize="12" fill="#64748b">
                      {value * 100}%
                    </text>
                  </g>
                ))}

                <polyline
                  points={createLine("accuracy")}
                  fill="none"
                  stroke="#2563eb"
                  strokeWidth="3"
                />

                <polyline
                  points={createLine("baseline_accuracy")}
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="3"
                  strokeDasharray="7 4"
                />

                {points.map((point, index) => (
                  <g key={point.week_start_date}>
                    {point.accuracy != null && (
                      <circle cx={x(index)} cy={y(point.accuracy)} r="4" fill="#2563eb">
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

                {points.map((point, index) =>
                  index === 0 ||
                  index === points.length - 1 ||
                  index % Math.ceil(points.length / 6) === 0 ? (
                    <text
                      key={point.week_start_date}
                      x={x(index)}
                      y="275"
                      fontSize="11"
                      textAnchor="middle"
                      fill="#64748b"
                    >
                      {point.week_start_date}
                    </text>
                  ) : null,
                )}
              </svg>

              <div className="flex justify-center gap-8 py-2 text-xs font-medium">
                <span className="text-brand-700">● Mô hình AI</span>
                <span className="text-amber-700">— — Mô hình cơ sở</span>
              </div>
            </div>
          ) : (
            <p className="py-6 text-center text-sm text-slate-500">
              Chưa có dữ liệu đánh giá.
            </p>
          )}

          {/* Bảng chi tiết từng tuần gọn trong details */}
          {points.length > 0 && (
            <details className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/50 p-3">
              <summary className="cursor-pointer text-xs font-semibold text-slate-700 hover:text-brand-700">
                Xem bảng số liệu chi tiết theo từng tuần ({points.length} tuần)
              </summary>
              <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200/70 bg-white">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                    <tr>
                      <th className="px-3 py-2 text-left">Tuần</th>
                      <th className="px-3 py-2 text-right">Độ chính xác mô hình</th>
                      <th className="px-3 py-2 text-right">Mô hình cơ sở</th>
                      <th className="px-3 py-2 text-right">Chênh lệch</th>
                      <th className="px-3 py-2 text-right">Số ngành</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {points.map((point) => {
                      const diff =
                        point.accuracy == null || point.baseline_accuracy == null
                          ? null
                          : (point.accuracy - point.baseline_accuracy) * 100;
                      return (
                        <tr key={point.week_start_date}>
                          <td className="px-3 py-2 tabular-nums">{point.week_start_date}</td>
                          <td className="px-3 py-2 text-right font-medium text-brand-700 tabular-nums">
                            {percent(point.accuracy)}
                          </td>
                          <td className="px-3 py-2 text-right font-medium text-amber-700 tabular-nums">
                            {percent(point.baseline_accuracy)}
                          </td>
                          <td
                            className={`px-3 py-2 text-right font-semibold tabular-nums ${
                              diff != null && diff >= 0 ? "text-up" : "text-down"
                            }`}
                          >
                            {diff == null ? "—" : `${diff > 0 ? "+" : ""}${diff.toFixed(2)}`}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {point.n_sectors}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </details>
          )}

          <div className="mt-4 rounded-xl bg-slate-50 p-4 text-xs leading-relaxed text-slate-600">
            <strong className="text-slate-800">Kết luận đánh giá khoa học:</strong>{" "}
            Accuracy đo tỷ lệ dự báo đúng chiều dòng tiền. Theo đánh giá ngoài mẫu, dự báo
            chiều dòng tiền đạt 63,4% so với 62,6% của mô hình cơ sở (chưa vượt trội có ý nghĩa
            thống kê), tuy nhiên dự báo giá trị dòng tiền ròng tốt hơn rõ rệt so với mô hình cơ sở.{" "}
            <span className="text-slate-400">(Nguồn: docs/ml_ket_qua.md, mục 2)</span>
            {data.disclaimer && <p className="mt-1.5 text-slate-400">{data.disclaimer}</p>}
          </div>
        </>
      )}
    </Card>
  );
}
