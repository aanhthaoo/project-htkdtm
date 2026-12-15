export default function Spinner({ label = "Đang tải..." }) {
  return (
    <div role="status" className="flex items-center gap-2.5 p-5 text-sm text-slate-500">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
      <span>{label}</span>
    </div>
  );
}
