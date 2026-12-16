import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api/client.js";
import { useAuth } from "../auth/AuthContext.jsx";
import { ASK_AI_EVENT } from "./chatBridge.js";
import { IconBot, IconX } from "./icons.jsx";

const QUICK_PROMPTS = [
  "Phiên gần nhất khối ngoại mua bán ròng thế nào?",
  "Top mã khối ngoại gom ròng 5 phiên gần nhất?",
  "Dự báo ngành tuần tới có gì nổi bật?",
  "Giải thích tín hiệu lệch pha là gì?",
];

export default function ChatWidget() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [items, setItems] = useState([]);
  const endRef = useRef(null);
  const busyRef = useRef(false);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [items, open]);

  const submitPrompt = useCallback(async (rawText) => {
    const text = String(rawText || "").trim();
    if (!text || busyRef.current) return;
    busyRef.current = true;
    setItems((old) => [...old, { role: "user", text }]);
    setMessage("");
    setBusy(true);
    try {
      const data = await api("/api/chat", { method: "POST", body: { message: text } });
      setItems((old) => [
        ...old,
        { role: "bot", text: data.answer, sources: data.sources, disclaimer: data.disclaimer },
      ]);
    } catch (error) {
      setItems((old) => [...old, { role: "bot", text: error.message || "Không thể hỏi chatbot." }]);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return undefined;
    function onAskAi(event) {
      const prompt = event?.detail?.prompt;
      setOpen(true);
      if (prompt) submitPrompt(prompt);
    }
    window.addEventListener(ASK_AI_EVENT, onAskAi);
    return () => window.removeEventListener(ASK_AI_EVENT, onAskAi);
  }, [user, submitPrompt]);

  if (!user) return null;

  function send(event) {
    event.preventDefault();
    submitPrompt(message);
  }

  return (
    <div className="fixed bottom-4 right-4 z-50">
      {open && (
        <div className="mb-3 flex h-[470px] w-[360px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          <div className="flex items-center justify-between bg-gradient-to-r from-brand-700 to-indigo-700 px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/15">
                <IconBot className="h-4 w-4" />
              </span>
              <div>
                <div className="text-sm font-semibold">Trợ lý dòng tiền</div>
                <div className="text-[11px] text-brand-100">Truy vấn trực tiếp từ kho dữ liệu</div>
              </div>
            </div>
            <button
              type="button"
              className="rounded-lg p-1 text-white/80 hover:bg-white/15 hover:text-white"
              onClick={() => setOpen(false)}
              aria-label="Đóng chat"
            >
              <IconX className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/70 p-3.5 text-sm">
            {items.length === 0 && (
              <div className="space-y-2.5">
                <p className="text-xs leading-relaxed text-slate-500">
                  Chọn nhanh một câu hỏi gợi ý hoặc gõ mã cổ phiếu / ngành bạn muốn tra cứu:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => submitPrompt(q)}
                      className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-left text-xs text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {items.map((item, index) => (
              <div
                key={index}
                className={
                  item.role === "user"
                    ? "ml-8 rounded-2xl rounded-br-sm bg-brand-600 px-3.5 py-2.5 text-white shadow-xs"
                    : "mr-4 rounded-2xl rounded-bl-sm border border-slate-200/80 bg-white px-3.5 py-2.5 text-slate-800 shadow-xs"
                }
              >
                <p className="whitespace-pre-line leading-relaxed">{item.text}</p>
                {item.sources?.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {item.sources.map((s, idx) => (
                      <span
                        key={idx}
                        className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-500"
                      >
                        {s.title}
                      </span>
                    ))}
                  </div>
                )}
                {item.disclaimer && (
                  <div className="mt-1.5 text-[11px] italic text-slate-400">{item.disclaimer}</div>
                )}
              </div>
            ))}

            {busy && (
              <div className="mr-4 rounded-2xl border border-slate-200/80 bg-white px-3.5 py-2.5 text-xs text-slate-500">
                Đang truy vấn dữ liệu...
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form onSubmit={send} className="flex gap-2 border-t border-slate-200 bg-white p-3">
            <input
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              maxLength={2000}
              placeholder="Nhập câu hỏi về mã, ngành, dự báo..."
              className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-brand-500 focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy || !message.trim()}
              className="rounded-xl bg-brand-600 px-3.5 text-sm font-medium text-white transition hover:bg-brand-700 disabled:opacity-50"
            >
              Gửi
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="ml-auto flex items-center gap-2 rounded-full bg-gradient-to-r from-brand-600 to-indigo-700 px-4 py-3 text-sm font-semibold text-white shadow-lg transition hover:scale-[1.02] hover:shadow-xl"
        aria-label="Mở trợ lý dòng tiền"
      >
        <IconBot className="h-4 w-4" />
        <span>Trợ lý AI</span>
      </button>
    </div>
  );
}
