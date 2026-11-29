import { useState } from "react";
import { api } from "../../api/client.js";
import Alert from "../../components/Alert.jsx";
import Button from "../../components/Button.jsx";
import useApi from "../../components/useApi.js";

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
        body: { entity_type: entityType, entity_code: entityCode.toUpperCase(), alert_type: alertType },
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
    <div className="space-y-3">
      {message && <Alert kind={message.kind}>{message.text}</Alert>}
      <form onSubmit={subscribe} className="grid gap-2 md:grid-cols-4">
        <select value={entityType} onChange={(e) => setEntityType(e.target.value)} className="rounded-md border px-3 py-2 text-sm">
          <option value="STOCK">Mã cổ phiếu</option>
          <option value="SECTOR">Ngành ICB</option>
        </select>
        <input required value={entityCode} onChange={(e) => setEntityCode(e.target.value)} placeholder="VNM hoặc 8300" className="rounded-md border px-3 py-2 text-sm uppercase" />
        <select value={alertType} onChange={(e) => setAlertType(e.target.value)} className="rounded-md border px-3 py-2 text-sm">
          <option value="flow_reversal">Đảo chiều dòng tiền</option>
          <option value="negative_news">Tin tiêu cực</option>
          <option value="weekly_digest">Bản tin cuối tuần</option>
        </select>
        <Button type="submit">Đăng ký</Button>
      </form>
      <div className="space-y-2">
        {(subscriptions.data || []).map((item) => (
          <div key={item.id} className="flex items-center justify-between rounded border px-3 py-2 text-sm">
            <span>{item.entity_type} · {item.entity_code} · {item.alert_type}</span>
            <Button variant="secondary" onClick={() => unsubscribe(item.id)}>Hủy</Button>
          </div>
        ))}
        {!subscriptions.loading && (!subscriptions.data || subscriptions.data.length === 0) && (
          <p className="text-sm text-slate-500">Chưa có đăng ký cảnh báo.</p>
        )}
      </div>
      <p className="text-xs text-slate-400">Theo dõi mã: {(watchlist.data || []).length} mục.</p>
    </div>
  );
}
