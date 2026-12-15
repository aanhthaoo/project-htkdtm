import { useState } from "react";
import Alert from "../../components/Alert.jsx";
import Button from "../../components/Button.jsx";
import Card from "../../components/Card.jsx";
import GlossaryTip from "../../components/GlossaryTip.jsx";
import Spinner from "../../components/Spinner.jsx";
import useApi from "../../components/useApi.js";

export default function MacroCorrelation({ codes, indicatorNames }) {
  const [window, setWindow] = useState(60);
  const { data, loading, error, reload } = useApi("/api/macro/correlation", {
    params: { codes, against: "foreign_net", window },
  });

  const validItems = (data?.items || []).filter(
    (item) => item.correlation !== null && item.correlation !== undefined,
  );
  const strongest = validItems
    .slice()
    .sort((a, b) => Math.abs(b.correlation) - Math.abs(a.correlation))[0];

  return (
    <Card
      title="Tương quan với dòng tiền ròng khối ngoại"
      subtitle="Đo mức độ biến động cùng chiều (+) hay ngược chiều (-) giữa chỉ số quốc tế và dòng tiền ngoại cùng ngày"
      badge={<GlossaryTip term="pearson" />}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
            Cửa sổ tương quan
            <select
              value={window}
              onChange={(event) => setWindow(Number(event.target.value))}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-normal text-slate-800"
            >
              {[20, 60, 120, 250].map((size) => (
                <option key={size} value={size}>
                  {size} phiên
                </option>
              ))}
            </select>
          </label>
          <Button type="button" variant="secondary" disabled={loading} onClick={reload}>
            Làm mới tương quan
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <p className="text-xs leading-relaxed text-slate-600">
          Hệ số Pearson giữa thay đổi % hằng ngày của chỉ số và dòng tiền ròng khối ngoại cùng
          ngày, trong cửa sổ phiên gần nhất. Hệ số từ -1 đến 1; dấu âm là ngược chiều, dấu dương là
          cùng chiều.
        </p>

        <Alert>
          Tương quan không thể hiện quan hệ nhân quả. Chỉ số quốc tế có thể đóng cửa sau thị trường
          Việt Nam. Thông tin chỉ phục vụ nghiên cứu, không phải khuyến nghị đầu tư.
        </Alert>

        {loading && <Spinner />}
        {error && (
          <Alert kind="error">
            Không tải được tương quan.{" "}
            <Button variant="secondary" onClick={reload} className="ml-2">
              Thử lại tương quan
            </Button>
          </Alert>
        )}

        {!loading &&
          data &&
          (data.items.length === 0 ? (
            <Alert>Chưa đủ dữ liệu để tính tương quan trong cửa sổ đã chọn.</Alert>
          ) : (
            <div className="space-y-4">
              {/* Tóm tắt tự động + Biểu đồ thanh 2 chiều (div thuần, không ảnh hưởng table test) */}
              {strongest && (
                <div className="rounded-2xl border border-brand-200/80 bg-brand-50/50 p-3.5 text-xs leading-relaxed text-slate-700">
                  <strong className="text-brand-800">Nhận diện nhanh ({window} phiên): </strong>
                  Chỉ số có tương quan mạnh nhất với dòng tiền khối ngoại là{" "}
                  <strong>
                    {indicatorNames[strongest.code] || strongest.code} ({strongest.code})
                  </strong>{" "}
                  với hệ số{" "}
                  <strong className="tabular-nums">
                    {strongest.correlation.toLocaleString("vi-VN", { maximumFractionDigits: 3 })}
                  </strong>{" "}
                  (
                  {strongest.correlation > 0
                    ? "xu hướng cùng chiều"
                    : strongest.correlation < 0
                      ? "xu hướng ngược chiều"
                      : "không rõ hướng"}
                  ).
                </div>
              )}

              <div
                aria-label="Biểu đồ thanh tương quan"
                className="space-y-2 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4"
              >
                <div className="mb-1 flex justify-between text-[11px] font-medium text-slate-400">
                  <span>-1,0 (Ngược chiều)</span>
                  <span>0</span>
                  <span>+1,0 (Cùng chiều)</span>
                </div>
                {codes.split(",").map((code) => {
                  const item = data.items.find((entry) => entry.code === code);
                  const val = item?.correlation;
                  const pct = val != null ? Math.min(100, Math.round(Math.abs(val) * 100)) : 0;
                  const isPos = val != null && val >= 0;
                  return (
                    <div key={code} className="grid grid-cols-12 items-center gap-2 text-xs">
                      <span className="col-span-5 truncate font-medium text-slate-700 sm:col-span-4">
                        {indicatorNames[code]} ({code})
                      </span>
                      <div className="col-span-5 flex h-3 items-center rounded-full bg-slate-200/70 sm:col-span-6">
                        <div className="flex h-full w-1/2 justify-end border-r border-slate-400">
                          {val != null && val < 0 && (
                            <div
                              className="h-full rounded-l-full bg-rose-500"
                              style={{ width: `${pct}%` }}
                            />
                          )}
                        </div>
                        <div className="flex h-full w-1/2 justify-start">
                          {val != null && val > 0 && (
                            <div
                              className="h-full rounded-r-full bg-emerald-500"
                              style={{ width: `${pct}%` }}
                            />
                          )}
                        </div>
                      </div>
                      <span
                        className={`col-span-2 text-right font-semibold tabular-nums ${
                          val == null ? "text-slate-400" : isPos ? "text-up" : "text-down"
                        }`}
                      >
                        {val != null
                          ? val.toLocaleString("vi-VN", { maximumFractionDigits: 2 })
                          : "—"}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200/70">
                <table className="min-w-full text-sm">
                  <caption className="my-2 px-3 text-left text-xs text-slate-500">
                    Cửa sổ {window} phiên gần nhất; chỉ ghép dữ liệu cùng ngày.
                  </caption>
                  <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                    <tr>
                      <th scope="col" className="px-3 py-2 text-left">
                        Chỉ số ngày
                      </th>
                      <th scope="col" className="px-3 py-2 text-right">
                        Hệ số tương quan
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {codes.split(",").map((code) => {
                      const item = data.items.find((entry) => entry.code === code);
                      return (
                        <tr key={code} className="hover:bg-slate-50">
                          <th scope="row" className="px-3 py-2 text-left font-normal text-slate-800">
                            {indicatorNames[code]} ({code})
                          </th>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {item
                              ? item.correlation.toLocaleString("vi-VN", {
                                  maximumFractionDigits: 4,
                                })
                              : "Chưa đủ dữ liệu hoặc hệ số không xác định"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
      </div>
    </Card>
  );
}
