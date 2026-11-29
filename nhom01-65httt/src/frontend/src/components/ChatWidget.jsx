import { useEffect, useRef, useState } from "react";
import { api } from "../api/client.js";
import { useAuth } from "../auth/AuthContext.jsx";

export default function ChatWidget() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [items, setItems] = useState([]);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [items, open]);

  if (!user) return null;

  async function send(event) {
    event.preventDefault();
    const text = message.trim();
    if (!text || busy) return;
    setItems((old) => [...old, { role: "user", text }]);
    setMessage("");
    setBusy(true);
    try {
      const data = await api("/api/chat", { method: "POST", body: { message: text } });
      setItems((old) => [...old, { role: "bot", text: data.answer, sources: data.sources, disclaimer: data.disclaimer }]);
    } catch (error) {
      setItems((old) => [...old, { role: "bot", text: error.message || "Không thể hỏi chatbot." }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed bottom-4 right-4 z-50">
      {open && (
        <div className="mb-2 flex h-[430px] w-[340px] flex-col rounded-lg border border-slate-200 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b px-4 py-3">
            <div>
              <div className="font-semibold text-slate-800">Trợ lý dòng tiền</div>
              <div className="text-xs text-slate-500">Chỉ truy vấn dữ liệu có sẵn</div>
            </div>
            <button type="button" className="text-slate-500" onClick={() => setOpen(false)} aria-label="Đóng chat">×</button>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto p-3 text-sm">
            {items.length === 0 && (
              <p className="text-slate-500">Ví dụ: “Giá VNM phiên gần nhất?”, “Top mã khối ngoại mua ròng?”, “Dự báo ngành tuần tới?”</p>
            )}
            {items.map((item, index) => (
              <div key={index} className={item.role === "user" ? "ml-8 rounded-md bg-brand-50 p-2" : "mr-5 rounded-md bg-slate-100 p-2"}>
                <p>{item.text}</p>
                {item.sources?.length > 0 && (
                  <div className="mt-1 text-xs text-slate-500">Nguồn: {item.sources.map((s) => s.title).join("; ")}</div>
                )}
                {item.disclaimer && <div className="mt-1 text-xs italic text-slate-400">{item.disclaimer}</div>}
              </div>
            ))}
            {busy && <div className="mr-5 rounded-md bg-slate-100 p-2 text-slate-500">Đang truy vấn...</div>}
            <div ref={endRef} />
          </div>
          <form onSubmit={send} className="flex gap-2 border-t p-3">
            <input
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              maxLength={2000}
              placeholder="Nhập câu hỏi..."
              className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
            <button type="submit" disabled={busy || !message.trim()} className="rounded-md bg-brand-700 px-3 text-sm text-white disabled:opacity-50">Gửi</button>
          </form>
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="ml-auto block rounded-full bg-brand-700 px-4 py-3 text-sm font-semibold text-white shadow-lg"
        aria-label="Mở trợ lý dòng tiền"
      >
        Trợ lý
      </button>
    </div>
  );
}
