// Định dạng số và màu dùng chung cho mọi biểu đồ (TV3).
// Số kiểu Việt: dấu chấm phân cách hàng nghìn, dấu phẩy thập phân (1.234,5).

export const COLOR_UP = "#16a34a"; // xanh: mua ròng, giá trị dương
export const COLOR_DOWN = "#dc2626"; // đỏ: bán ròng, giá trị âm
export const SERIES_COLORS = ["#2563eb", "#f59e0b", "#7c3aed", "#0891b2", "#db2777", "#65a30d"];

function isEmpty(value) {
  return value === null || value === undefined || value === "" || Number.isNaN(Number(value));
}

// Số thường, mặc định 1 chữ số thập phân
export function formatNumber(value, digits = 1) {
  if (isEmpty(value)) return "—";
  return Number(value).toLocaleString("vi-VN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  });
}

// Giá trị tiền (tỷ đồng)
export function formatBn(value, digits = 1) {
  const text = formatNumber(value, digits);
  return text === "—" ? text : `${text} tỷ`;
}

// Tỷ lệ phần trăm
export function formatPct(value, digits = 1) {
  const text = formatNumber(value, digits);
  return text === "—" ? text : `${text}%`;
}

// Ngày "2026-11-27" -> "27/11/2026"
export function formatDate(value) {
  if (!value) return "";
  const [y, m, d] = String(value).slice(0, 10).split("-");
  if (!d) return String(value);
  return `${d}/${m}/${y}`;
}

// Màu theo dấu: dương xanh, âm đỏ
export function signColor(value) {
  return Number(value) >= 0 ? COLOR_UP : COLOR_DOWN;
}
