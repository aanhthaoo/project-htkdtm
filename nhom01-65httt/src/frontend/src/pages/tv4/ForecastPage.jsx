
import { useState } from "react";
import Alert from "../../components/Alert.jsx";
import Card from "../../components/Card.jsx";
import DataTable from "../../components/DataTable.jsx";
import PageHeader from "../../components/PageHeader.jsx";
import Spinner from "../../components/Spinner.jsx";
import useApi from "../../components/useApi.js";
import AccuracyChart from "./AccuracyChart.jsx";
import RecommendationTable from "./RecommendationTable.jsx";
import Disclaimer from "../../components/Disclaimer.jsx";

const formatPercent = (value) =>
  value == null ? "—" : `${(value * 100).toFixed(2)}%`;

const formatNumber = (value) =>
  value == null
    ? "—"
    : Number(value).toLocaleString("vi-VN", {
        maximumFractionDigits: 2,
      });

function getNextMonday(value) {
  if (!value) return null;

  const date = new Date(
    `${String(value).slice(0, 10)}T00:00:00Z`
  );

  if (Number.isNaN(date.getTime())) return null;

  const day = date.getUTCDay();
  const daysUntilMonday = ((8 - day) % 7) || 7;

  date.setUTCDate(
    date.getUTCDate() + daysUntilMonday
  );

  return date.toISOString().slice(0, 10);
}
function FlowLabel({ value }) {
  if (value === "INFLOW") {
    return (
      <span className="font-medium text-green-600">
        Mua ròng
      </span>
    );
  }

  if (value === "OUTFLOW") {
    return (
      <span className="font-medium text-red-600">
        Bán ròng
      </span>
    );
  }

  return "—";
}

export default function ForecastPage() {
  const [week, setWeek] = useState("");
  const [selectedWeek, setSelectedWeek] = useState("");
  const [filterError, setFilterError] = useState("");

  const forecast = useApi("/api/predictions", {
    params: selectedWeek
      ? { week: selectedWeek, horizon: 1 }
      : { horizon: 1 },
  });

  const f = forecast.data;

  const market = useApi("/api/market/overview");

  const latestTradeDate = market.data?.date;

  const nextForecastWeek = getNextMonday(latestTradeDate);

  const rows = [...(f?.items || [])].sort(
    (a, b) => a.rank - b.rank
  );

  const isLiveForecast =
    Boolean(nextForecastWeek) &&
    !market.loading &&
    !market.error &&
    !f?.stub &&
    !f?.evaluated &&
    rows.length > 0 &&
    f?.target_week_start === nextForecastWeek;

const isHistoricalForecast =
  Boolean(f?.evaluated) ||
  (
    Boolean(nextForecastWeek) &&
    Boolean(f?.target_week_start) &&
    f.target_week_start < nextForecastWeek
  );

  const inflow = rows.filter(
    (row) => row.predicted_class === "INFLOW"
  ).length;

  const outflow = rows.filter(
    (row) => row.predicted_class === "OUTFLOW"
  ).length;

  function applyFilter(event) {
    event.preventDefault();

    if (
      week &&
      new Date(`${week}T00:00:00`).getDay() !== 1
    ) {
      setFilterError("Vui lòng chọn ngày thứ Hai.");
      return;
    }

    setFilterError("");
    setSelectedWeek(week);
  }

  function resetFilter() {
    setWeek("");
    setSelectedWeek("");
    setFilterError("");
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Dự báo và khuyến nghị"
        subtitle="Dự báo dòng tiền khối ngoại theo ngành ICB cấp 2"
      />

      {/* Bộ lọc tuần */}
      <Card title="Bộ lọc dự báo">
        <form
          onSubmit={applyFilter}
          className="flex flex-wrap items-end gap-3"
        >
          <div>
            <label
              htmlFor="forecast-week"
              className="mb-1 block text-sm font-medium"
            >
              Tuần mục tiêu
            </label>

            <input
              id="forecast-week"
              type="date"
              value={week}
              onChange={(e) => setWeek(e.target.value)}
              className="rounded-lg border px-3 py-2"
            />
          </div>

          <button
            type="submit"
            className="rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
          >
            Xem dự báo
          </button>

          <button
            type="button"
            onClick={resetFilter}
            className="rounded-lg border px-4 py-2"
          >
            Tuần mới nhất
          </button>
        </form>

        {filterError && (
          <p role="alert" className="mt-2 text-sm text-red-600">
            {filterError}
          </p>
        )}

        <p className="mt-2 text-xs text-slate-500">
          Chọn ngày thứ Hai của tuần cần xem.
        </p>
      </Card>

      {forecast.loading && <Spinner />}

      {forecast.error && (
        <Alert kind="error" title="Không thể tải dữ liệu">
          <p>{forecast.error.message}</p>
          <button
            onClick={forecast.reload}
            className="mt-2 rounded border px-3 py-1"
          >
            Thử lại
          </button>
        </Alert>
      )}

      {!forecast.loading && !forecast.error && f && (
        <>
          {f.stub && (
            <Alert kind="warning" title="Dữ liệu minh họa">
              Chưa có kết quả dự báo thực tế.
            </Alert>
          )}

          {/* Thông tin mô hình */}
          <Card title="Thông tin mô hình">
            <div className="grid gap-3 text-sm md:grid-cols-2">
              <p>
                <strong>Tuần mục tiêu:</strong>{" "}
                {f.target_week_start || "—"}
              </p>

              <p>
                <strong>Mô hình:</strong>{" "}
                {f.model?.name || "—"}
              </p>

              <p>
                <strong>Phiên bản:</strong>{" "}
                {f.model?.version || "—"}
              </p>

              <p>
                <strong>Chân trời dự báo:</strong>{" "}
                {f.horizon_weeks} tuần
              </p>

              <p>
                <strong>Trạng thái:</strong>{" "}
                {f.evaluated
                  ? "Đã đánh giá"
                  : "Chưa đánh giá"}
              </p>
            </div>
          </Card>

          {market.loading ? (
            <Alert kind="info">
              Đang kiểm tra trạng thái dự báo trực tiếp.
            </Alert>
          ) : market.error || !nextForecastWeek ? (
            <Alert kind="warning" title="Chưa xác định được trạng thái">
              Không thể xác định ngày giao dịch mới nhất
              để kiểm tra dự báo trực tiếp.
            </Alert>
          ) : isLiveForecast ? (
            <Alert kind="info" title="Dự báo trực tiếp">
              Đây là dự báo cho tuần tiếp theo của
              dữ liệu thị trường mới nhất.
            </Alert>
          ) : (
            <Alert kind="warning" title="Chưa có dự báo trực tiếp">
              <p>
                Kết quả đang xem không phải dự báo trực tiếp
                cho tuần tiếp theo của dữ liệu thị trường.
              </p>

              <p className="mt-2">
                Ngày giao dịch mới nhất: {latestTradeDate}
              </p>

              <p>
                Tuần dự báo trực tiếp cần có: {nextForecastWeek}
              </p>

              <p>
                Tuần dự báo đang xem: {f.target_week_start || "—"}
              </p>
            </Alert>
          )}

          {isHistoricalForecast && !f.stub && rows.length > 0 && (
            <Alert kind="info" title="Dự báo lịch sử">
              {f.evaluated
                ? "Kết quả dự báo ngoài mẫu đã có dữ liệu thực tế để đối chiếu."
                : "Đây là kết quả dự báo của tuần trước tuần mục tiêu trực tiếp."}
            </Alert>
          )}

          {!f.stub && !rows.length && (
            <Alert kind="info">
              Chưa có dự báo cho tuần đã chọn.
            </Alert>
          )}

          {/* Thống kê */}
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <p className="text-sm text-slate-500">
                Tổng số ngành
              </p>
              <p className="mt-2 text-3xl font-bold text-blue-600">
                {rows.length}
              </p>
            </Card>

            <Card>
              <p className="text-sm text-slate-500">
                Dự báo mua ròng
              </p>
              <p className="mt-2 text-3xl font-bold text-green-600">
                {inflow}
              </p>
            </Card>

            <Card>
              <p className="text-sm text-slate-500">
                Dự báo bán ròng
              </p>
              <p className="mt-2 text-3xl font-bold text-red-600">
                {outflow}
              </p>
            </Card>
          </div>

          {/* Bảng dự báo */}
          <Card title="Xếp hạng dòng tiền theo ngành">
            <DataTable
              rowKey="icb_l2_code"
              rows={rows}
              empty="Không có dữ liệu dự báo cho tuần này."
              columns={[
                {
                  key: "rank",
                  label: "Hạng",
                },
                {
                  key: "icb_l2_code",
                  label: "Mã ngành",
                },
                {
                  key: "name_vi",
                  label: "Tên ngành",
                },
                {
                  key: "predicted_class",
                  label: "Chiều dự báo",
                  render: (row) => (
                    <FlowLabel value={row.predicted_class} />
                  ),
                },
                {
                  key: "prob_inflow",
                  label: "Xác suất mua ròng",
                  align: "right",
                  render: (row) =>
                    formatPercent(row.prob_inflow),
                },
                {
                  key: "predicted_net_bn",
                  label: "Ròng dự báo (tỷ đồng)",
                  align: "right",
                  render: (row) =>
                    formatNumber(row.predicted_net_bn),
                },
                {
                  key: "actual_class",
                  label: "Chiều thực tế",
                  render: (row) => (
                    <FlowLabel value={row.actual_class} />
                  ),
                },
                {
                  key: "actual_net_bn",
                  label: "Ròng thực tế (tỷ đồng)",
                  align: "right",
                  render: (row) =>
                    formatNumber(row.actual_net_bn),
                },
                {
                  key: "result",
                  label: "Đánh giá",
                  render: (row) => {
                    if (row.actual_class == null) {
                      return "Chưa đánh giá";
                    }

                    return row.actual_class ===
                      row.predicted_class ? (
                      <span className="font-medium text-green-600">
                        Đúng
                      </span>
                    ) : (
                      <span className="font-medium text-red-600">
                        Sai
                      </span>
                    );
                  },
                },
              ]}
            />

            <p className="mt-4 text-xs text-slate-500">
              {f.disclaimer}
            </p>
          </Card>
        </>
      )}
      <AccuracyChart />
      <RecommendationTable week={selectedWeek} />
      <Disclaimer />
    </div>
  );
}
