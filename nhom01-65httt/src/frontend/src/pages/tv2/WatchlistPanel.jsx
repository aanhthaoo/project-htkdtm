import { useState } from "react";
import { api } from "../../api/client.js";
import Alert from "../../components/Alert.jsx";
import Button from "../../components/Button.jsx";
import useApi from "../../components/useApi.js";

const ALERT_LABELS = {
  flow_reversal: "Đảo chiều dòng tiền",
  negative_news: "Tin tiêu cực",
  weekly_digest: "Bản tin cuối tuần",
};

const ENTITY_LABELS = {
  STOCK: "Mã CP",
  SECTOR: "Ngành ICB",
};

export default function WatchlistPanel() {
  const subscriptions = useApi("/api/alerts/subscriptions");
  const watchlist = useApi("/api/watchlist");
  const [entityType, setEntityType] = useState("STOCK");
  const [entityCode, setEntityCode] = useState("");
  const [alertType, setAlertType] = useState("negative_news");
  const [message, setMessage] = useState(null);

  async function subscribe(event) {
    event.preventDefault();
    setMessage(null);
    try {
      await api("/api/alerts/subscriptions", {
        method: "POST",
        body: {
          entity_type: entityType,
          entity_code: entityCode.trim().toUpperCase(),
          alert_type: alertType,
        },
      });
      subscriptions.reload();
      setEntityCode("");
      setMessage({ kind: "success", text: "Đã đăng ký cảnh báo." });
    } catch (error) {
      setMessage({ kind: "error", text: error.message });
    }
  }

  async function unsubscribe(id) {
    await api(`/api/alerts/subscriptions/${id}`, { method: "DELETE" });
    subscriptions.reload();
  }

  return (
    <div className="space-y-4">
      {message && <Alert kind={message.kind}>{message.text}</Alert>}
      <form onSubmit={subscribe} className="grid gap-2 sm:grid-cols-2">
        <select
          value={entityType}
          onChange={(e) => setEntityType(e.target.value)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
        >
          <option value="STOCK">Mã cổ phiếu</option>
          <option value="SECTOR">Ngành ICB</option>
        </select>
        <input
          required
          value={entityCode}
          onChange={(e) => setEntityCode(e.target.value)}
          placeholder="VNM hoặc 8300"
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm uppercase focus:border-brand-500 focus:bg-white focus:outline-none"
        />
        <select
          value={alertType}
          onChange={(e) => setAlertType(e.target.value)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
        >
          <option value="flow_reversal">Đảo chiều dòng tiền</option>
          <option value="negative_news">Tin tiêu cực</option>
          <option value="weekly_digest">Bản tin cuối tuần</option>
        </select>
        <Button type="submit">Đăng ký cảnh báo</Button>
      </form>

      <div className="space-y-2">
        {(subscriptions.data || []).map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/60 px-3.5 py-2.5 text-sm"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-white px-2 py-0.5 text-xs font-semibold text-slate-600 shadow-xs">
                {ENTITY_LABELS[item.entity_type] || item.entity_type}
              </span>
              <span className="font-bold text-slate-900">{item.entity_code}</span>
              <span className="text-xs text-slate-500">
                · {ALERT_LABELS[item.alert_type] || item.alert_type}
              </span>
            </div>
            <Button variant="secondary" onClick={() => unsubscribe(item.id)}>
              Hủy
            </Button>
          </div>
        ))}
        {!subscriptions.loading &&
          (!subscriptions.data || subscriptions.data.length === 0) && (
            <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-sm text-slate-500">
              Chưa có đăng ký cảnh báo.
            </p>
          )}
      </div>
      <p className="text-xs text-slate-400">
        Đang theo dõi {(watchlist.data || []).length} mục trong danh sách.
      </p>
    </div>
  );
}
