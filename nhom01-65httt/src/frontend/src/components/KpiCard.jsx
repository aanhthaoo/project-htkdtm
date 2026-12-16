import GlossaryTip from "./GlossaryTip.jsx";

// Thẻ KPI: giá trị lớn, nhãn, giải thích thuật ngữ tùy chọn và độ thay đổi (xanh = dương, đỏ = âm)
export default function KpiCard({
  label,
  value,
  unit,
  delta,
  subtext,
  glossaryKey,
  accent = "default",
  className = "",
}) {
  const tone =
    delta === undefined || delta === null ? "text-slate-500" : delta >= 0 ? "text-up" : "text-down";
  const pillBg =
    delta === undefined || delta === null
      ? ""
      : delta >= 0
        ? "bg-emerald-50 text-emerald-700"
        : "bg-rose-50 text-rose-700";

  const borderAccent = {
    default: "border-slate-200/80 bg-white",
    brand: "border-brand-200 bg-gradient-to-br from-brand-50/70 to-white",
    up: "border-emerald-200/80 bg-gradient-to-br from-emerald-50/50 to-white",
    down: "border-rose-200/80 bg-gradient-to-br from-rose-50/50 to-white",
  }[accent] || "border-slate-200/80 bg-white";

  return (
    <div className={`rounded-2xl border p-4 shadow-sm ${borderAccent} ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        {glossaryKey && <GlossaryTip term={glossaryKey} align="right" />}
      </div>
      <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
        {value ?? "—"}
        {unit && <span className="ml-1 text-sm font-medium text-slate-500">{unit}</span>}
      </p>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        {delta !== undefined && delta !== null ? (
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${pillBg} ${tone}`}
          >
            {delta >= 0 ? "▲" : "▼"}{" "}
            {Math.abs(delta).toLocaleString("vi-VN", { maximumFractionDigits: 2 })}
          </span>
        ) : (
          <span />
        )}
        {subtext && <span className="text-xs text-slate-500 tabular-nums">{subtext}</span>}
      </div>
    </div>
  );
}
