import { useState } from "react";
import Alert from "../../components/Alert.jsx";
import Card from "../../components/Card.jsx";
import KpiCard from "../../components/KpiCard.jsx";
import PageHeader from "../../components/PageHeader.jsx";
import Spinner from "../../components/Spinner.jsx";
import SupersetEmbed from "../../components/SupersetEmbed.jsx";
import useApi from "../../components/useApi.js";
import { BarChart, formatBn, formatDate } from "../../components/charts";

const SENTIMENT = {
  positive: { text: "Tích cực", className: "text-up" },
  neutral: { text: "Trung tính", className: "text-slate-600" },
  negative: { text: "Tiêu cực", className: "text-down" },
};

// Chi tiết một ngành từ GET /api/sectors/{icb_l2_code}: dòng tiền 26 tuần, cảm xúc tin, top mã.
function SectorDetail({ code, onClose }) {
  const detail = useApi(`/api/sectors/${code}`);
  const d = detail.data;
  const weeks = d ? d.net_bn_by_week : [];
  const total = weeks.reduce((sum, w) => sum + (w.net_bn ?? 0), 0);
  const last4 = weeks.slice(-4).reduce((sum, w) => sum + (w.net_bn ?? 0), 0);
  const sentiment = d?.sentiment_label ? SENTIMENT[d.sentiment_label] : null;

  return (
    <Card title={d ? `Chi tiết ngành: ${d.name_vi}` : "Chi tiết ngành"}>
      <div className="mb-3 flex justify-end">
        <button type="button" onClick={onClose} className="text-sm text-slate-500 hover:underline">
          Đóng
        </button>
      </div>
      {detail.loading && <Spinner />}
      {detail.error && <Alert kind="error">{detail.error.message}</Alert>}
      {d && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <KpiCard label={`Khối ngoại ròng ${weeks.length} tuần`} value={formatBn(total, 0)} />
            <KpiCard label="Khối ngoại ròng 4 tuần gần nhất" value={formatBn(last4, 0)} />
            <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-sm text-slate-500">Cảm xúc tin tuần gần nhất</p>
              <p className={`mt-1 text-2xl font-semibold ${sentiment ? sentiment.className : "text-slate-400"}`}>
                {sentiment ? sentiment.text : "Chưa có tin"}
              </p>
            </div>
          </div>
          <BarChart
            title="Khối ngoại mua/bán ròng theo tuần (tỷ đồng)"
            data={weeks.map((w) => ({ ...w, week: formatDate(w.week_start_date) }))}
            xKey="week"
            yKey="net_bn"
            label="Ròng"
            valueFormatter={formatBn}
            height={260}
          />
          <BarChart
            title="Mã khối ngoại vào/ra nhiều nhất 4 tuần"
            data={d.top_stocks}
            xKey="symbol"
            yKey="net_bn"
            label="Ròng"
            layout="vertical"
            valueFormatter={formatBn}
            height={220}
          />
          <p className="text-xs text-slate-500">{d.disclaimer}</p>
        </div>
      )}
    </Card>
  );
}

// Phân tích ngành (TV3): ma trận dòng tiền khối ngoại ngành x tuần, bấm ngành để xem chi tiết,
// kèm dashboard Luân chuyển ngành nhúng từ Superset.
export default function SectorsPage() {
  const flow = useApi("/api/sectors/flow", { params: { granularity: "week", investor_type: "FOREIGN" } });
  const [selected, setSelected] = useState(null);
  const f = flow.data;
  const recent = f ? f.periods.slice(-6) : [];
  const offset = f ? f.periods.length - recent.length : 0;
  return (
    <div className="space-y-4">
      <PageHeader
        title="Phân tích ngành"
        subtitle="Khối ngoại mua/bán ròng theo ngành ICB cấp 2 (tỷ đồng). Bấm tên ngành để xem chi tiết."
      />
      {flow.loading && <Spinner />}
      {flow.error && <Alert kind="error">{flow.error.message}</Alert>}
      {f && (
        <Card>
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-100 text-slate-600">
                <tr>
                  <th className="px-3 py-2 text-left">Ngành</th>
                  {recent.map((p) => (
                    <th key={p} className="px-3 py-2 text-right">
                      {p.slice(5)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {f.sectors.map((s) => (
                  <tr
                    key={s.icb_l2_code}
                    className={`border-t border-slate-100 ${selected === s.icb_l2_code ? "bg-slate-50" : ""}`}
                  >
                    <td className="px-3 py-2">
                      <button
                        type="button"
                        onClick={() => setSelected(s.icb_l2_code)}
                        className="text-left font-medium text-brand-700 hover:underline"
                      >
                        {s.name_vi}
                      </button>
                    </td>
                    {s.net_bn.slice(offset).map((v, i) => (
                      <td
                        key={recent[i]}
                        className={`px-3 py-2 text-right tabular-nums ${v > 0 ? "text-up" : v < 0 ? "text-down" : ""}`}
                      >
                        {v === null ? "—" : v.toLocaleString("vi-VN", { maximumFractionDigits: 0 })}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {selected && <SectorDetail key={selected} code={selected} onClose={() => setSelected(null)} />}

      <Card title="Luân chuyển ngành">
        <SupersetEmbed dashboardKey="sector-rotation" height={1500} />
      </Card>
    </div>
  );
}
