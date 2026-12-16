const STYLES = {
  info: "border-brand-200 border-l-4 border-l-brand-500 bg-brand-50/70 text-brand-900",
  error: "border-rose-200 border-l-4 border-l-rose-500 bg-rose-50/80 text-rose-900",
  success: "border-emerald-200 border-l-4 border-l-emerald-500 bg-emerald-50/80 text-emerald-900",
  warning: "border-amber-200 border-l-4 border-l-amber-500 bg-amber-50/80 text-amber-900",
};

export default function Alert({ kind = "info", title, children, className = "" }) {
  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      className={`rounded-xl border px-4 py-3 text-sm ${STYLES[kind] || STYLES.info} ${className}`}
    >
      {title && <p className="mb-0.5 font-semibold">{title}</p>}
      {children}
    </div>
  );
}
