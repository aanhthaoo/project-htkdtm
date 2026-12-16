// Lưu ý: giữ component độc lập với Router vì test render trực tiếp <NewsHighlights />
import Alert from "./Alert.jsx";
import Button from "./Button.jsx";
import Card from "./Card.jsx";
import Spinner from "./Spinner.jsx";
import useApi from "./useApi.js";

const SENTIMENT_BADGE = {
  positive: { label: "Tích cực", cls: "bg-emerald-50 text-emerald-700" },
  negative: { label: "Tiêu cực", cls: "bg-rose-50 text-rose-700" },
  neutral: { label: "Trung tính", cls: "bg-slate-100 text-slate-600" },
};

export default function NewsHighlights() {
  const { data, loading, error, reload } = useApi("/api/news/highlights");
  return (
    <Card title="Tin nổi bật" subtitle="Các bản tin đáng chú ý mới được tổng hợp gần đây">
      {loading && <Spinner />}
      {error && (
        <Alert kind="error">
          Không tải được tin nổi bật.{" "}
          <Button variant="secondary" onClick={reload} className="ml-2">
            Thử lại
          </Button>
        </Alert>
      )}
      {!loading &&
        data &&
        (data.items.length === 0 ? (
          <p className="text-sm text-slate-600">Chưa có tin nổi bật.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.items.map((article) => {
              const badge = article.sentiment_label
                ? SENTIMENT_BADGE[article.sentiment_label]
                : null;
              return (
                <li
                  key={article.url}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <a
                      className="text-sm font-semibold text-brand-700 hover:underline"
                      href={article.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {article.title}
                    </a>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {article.source} · {article.session_date}
                    </p>
                  </div>
                  {badge && (
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        ))}
    </Card>
  );
}
