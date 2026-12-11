
import { useState } from "react";
import { api } from "../../api/client.js";
import Card from "../../components/Card.jsx";
import Alert from "../../components/Alert.jsx";
import Button from "../../components/Button.jsx";

const ALERT_TYPES = {
  flow_reversal: "Đảo chiều dòng tiền",
  negative_news: "Tin tức tiêu cực",
  weekly_digest: "Bản tin tổng hợp hằng tuần",
};

const ENTITY_TYPES = {
  STOCK: "Cổ phiếu",
  SECTOR: "Ngành",
};

export default function AlertSubscriptions() {
  const [entityType, setEntityType] = useState("STOCK");
  const [entityCode, setEntityCode] = useState("");
  const [alertType, setAlertType] = useState("flow_reversal");

  const [subscriptions, setSubscriptions] = useState([]);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  // Đăng ký cảnh báo
  async function handleSubscribe(event) {
    event.preventDefault();

    setError(null);
    setSuccess(null);

    const code = entityCode.trim().toUpperCase();

    if (!code) {
      setError("Vui lòng nhập mã cổ phiếu hoặc mã ngành.");
      return;
    }

    setSaving(true);

    try {
      const data = await api(
        "/api/alerts/subscriptions",
        {
          method: "POST",
          body: {
            entity_type: entityType,
            entity_code: code,
            alert_type: alertType,
          },
        }
      );

      setSubscriptions((previous) => [
        ...previous.filter((item) => item.id !== data.id),
        data,
      ]);

      setEntityCode("");
      setSuccess("Đăng ký cảnh báo thành công.");
    } catch (err) {
      setError(
        err.message || "Không thể đăng ký cảnh báo."
      );
    } finally {
      setSaving(false);
    }
  }

  // Hủy đăng ký cảnh báo
  async function handleUnsubscribe(id) {
    setError(null);
    setSuccess(null);
    setSaving(true);

    try {
      await api(
        `/api/alerts/subscriptions/${id}`,
        {
          method: "DELETE",
        }
      );

      setSubscriptions((previous) =>
        previous.filter((item) => item.id !== id)
      );

      setSuccess("Đã hủy đăng ký cảnh báo.");
    } catch (err) {
      setError(
        err.message || "Không thể hủy cảnh báo."
      );
    } finally {
      setSaving(false);
    }
  }

  const inputClass =
    "w-full rounded-md border border-slate-300 px-3 py-2 text-sm";

  return (
    <Card title="Đăng ký cảnh báo">
      <div className="space-y-4">

        <p className="text-sm text-slate-500">
          Đăng ký nhận cảnh báo về dòng tiền,
          tin tức tiêu cực và bản tin hằng tuần.
        </p>

        {error && (
          <Alert kind="error">{error}</Alert>
        )}

        {success && (
          <Alert kind="success">{success}</Alert>
        )}

        {/* Form đăng ký */}

        <form
          onSubmit={handleSubscribe}
          className="space-y-4"
        >
          <div>
            <label
              htmlFor="alert-type"
              className="mb-1 block text-sm font-medium"
            >
              Loại cảnh báo
            </label>

            <select
              id="alert-type"
              value={alertType}
              disabled={saving}
              onChange={(e) =>
                setAlertType(e.target.value)
              }
              className={inputClass}
            >
              {Object.entries(ALERT_TYPES).map(
                ([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                )
              )}
            </select>
          </div>

          <div>
            <label
              htmlFor="alert-entity-type"
              className="mb-1 block text-sm font-medium"
            >
              Đối tượng cảnh báo
            </label>

            <select
              id="alert-entity-type"
              value={entityType}
              disabled={saving}
              onChange={(e) => {
                setEntityType(e.target.value);
                setEntityCode("");
              }}
              className={inputClass}
            >
              <option value="STOCK">
                Cổ phiếu
              </option>

              <option value="SECTOR">
                Ngành
              </option>
            </select>
          </div>

          <div>
            <label
              htmlFor="alert-entity-code"
              className="mb-1 block text-sm font-medium"
            >
              {entityType === "STOCK"
                ? "Mã cổ phiếu"
                : "Mã ngành ICB"}
            </label>

            <input
              id="alert-entity-code"
              type="text"
              value={entityCode}
              disabled={saving}
              required
              placeholder={
                entityType === "STOCK"
                  ? "Ví dụ: VNM, FPT"
                  : "Ví dụ: 8300"
              }
              onChange={(e) =>
                setEntityCode(e.target.value)
              }
              className={`${inputClass} uppercase`}
            />
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              disabled={saving}
            >
              {saving
                ? "Đang xử lý..."
                : "Đăng ký cảnh báo"}
            </Button>
          </div>
        </form>

        {/* Danh sách cảnh báo */}

        <div className="border-t pt-4">
          <h3 className="mb-3 font-semibold">
            Cảnh báo vừa đăng ký
          </h3>

          {!subscriptions.length ? (
            <p className="py-4 text-center text-sm text-slate-500">
              Chưa có cảnh báo mới trong phiên này.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="p-3 text-left">
                      Mã
                    </th>

                    <th className="p-3 text-left">
                      Đối tượng
                    </th>

                    <th className="p-3 text-left">
                      Loại cảnh báo
                    </th>

                    <th className="p-3 text-left">
                      Kênh
                    </th>

                    <th className="p-3 text-left">
                      Trạng thái
                    </th>

                    <th className="p-3">
                      Thao tác
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {subscriptions.map((item) => (
                    <tr
                      key={item.id}
                      className="border-b"
                    >
                      <td className="p-3 font-semibold">
                        {item.entity_code}
                      </td>

                      <td className="p-3">
                        {ENTITY_TYPES[item.entity_type] ||
                          item.entity_type}
                      </td>

                      <td className="p-3">
                        {ALERT_TYPES[item.alert_type] ||
                          item.alert_type}
                      </td>

                      <td className="p-3">
                        {item.channel || "—"}
                      </td>

                      <td className="p-3">
                        <span
                          className={
                            item.is_active
                              ? "text-green-600"
                              : "text-slate-500"
                          }
                        >
                          {item.is_active
                            ? "Đang bật"
                            : "Đã tắt"}
                        </span>
                      </td>

                      <td className="p-3 text-center">
                        <Button
                          type="button"
                          variant="secondary"
                          disabled={saving}
                          onClick={() =>
                            handleUnsubscribe(item.id)
                          }
                        >
                          Hủy đăng ký
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <p className="mt-3 text-xs text-slate-500">
            Hiện chỉ hiển thị các cảnh báo vừa đăng ký
            trong phiên mở trang này.
          </p>
        </div>

      </div>
    </Card>
  );
}
