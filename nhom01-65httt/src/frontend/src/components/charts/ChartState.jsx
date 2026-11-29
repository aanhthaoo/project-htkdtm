// Trạng thái chung của biểu đồ: đang tải, lỗi, không có dữ liệu.
// Trả về null khi có dữ liệu để biểu đồ tự vẽ.
export default function ChartState({ loading = false, error = null, empty = false, height = 300 }) {
  const box = "flex items-center justify-center rounded border border-dashed border-slate-200 text-sm";

  if (loading) {
    return (
      <div role="status" className={`${box} text-slate-500`} style={{ height }}>
        Đang tải dữ liệu…
      </div>
    );
  }
  if (error) {
    return (
      <div role="alert" className={`${box} text-down`} style={{ height }}>
        Không tải được dữ liệu{typeof error === "string" ? `: ${error}` : ""}
      </div>
    );
  }
  if (empty) {
    return (
      <div className={`${box} text-slate-400`} style={{ height }}>
        Chưa có dữ liệu cho bộ lọc này
      </div>
    );
  }
  return null;
}
