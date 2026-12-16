import { Link } from "react-router-dom";

const STEPS = [
  { step: 1, label: "Toàn cảnh phiên", to: "/" },
  { step: 2, label: "Luân chuyển ngành", to: "/sectors" },
  { step: 3, label: "Dự báo AI & Lý do", to: "/forecast" },
  { step: 4, label: "Chọn cổ phiếu", to: "/stocks" },
];

export default function DecisionFlowBar({ currentStep = 1 }) {
  return (
    <nav
      aria-label="Hành trình phân tích"
      className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200/80 bg-white px-4 py-2.5 text-xs shadow-sm"
    >
      <span className="mr-1 font-semibold uppercase tracking-wide text-slate-400">
        Quy trình 4 bước:
      </span>
      {STEPS.map((s, idx) => {
        const active = s.step === currentStep;
        const done = s.step < currentStep;
        return (
          <div key={s.step} className="flex items-center gap-2">
            <Link
              to={s.to}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium transition ${
                active
                  ? "bg-brand-600 text-white shadow-sm"
                  : done
                    ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
              }`}
            >
              <span
                className={`inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold ${
                  active
                    ? "bg-white/20 text-white"
                    : done
                      ? "bg-emerald-200/80 text-emerald-800"
                      : "bg-slate-200 text-slate-700"
                }`}
              >
                {s.step}
              </span>
              {s.label}
            </Link>
            {idx < STEPS.length - 1 && <span className="text-slate-300">→</span>}
          </div>
        );
      })}
    </nav>
  );
}
