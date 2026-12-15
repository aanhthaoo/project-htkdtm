import { useEffect, useRef, useState } from "react";
import { IconHelp } from "./icons.jsx";

export const GLOSSARY = {
  foreign_net: {
    title: "Khối ngoại ròng",
    what: "Chênh lệch giữa giá trị mua vào và bán ra của nhà đầu tư nước ngoài (tỷ đồng).",
    why: "Số dương (+) cho thấy dòng vốn ngoại đang gom ròng; kéo dài nhiều tuần thường hỗ trợ tâm lý nhóm cổ phiếu lớn.",
  },
  prop_net: {
    title: "Tự doanh ròng",
    what: "Chênh lệch mua/bán của bộ phận giao dịch tự doanh tại các công ty chứng khoán.",
    why: "Phản ánh góc nhìn của tổ chức trong nước, giúp đối chiếu xem tiền nội và tiền ngoại có đồng thuận hay trái chiều.",
  },
  other_domestic: {
    title: "Trong nước khác",
    what: "Phần dòng tiền dẫn xuất còn lại (chủ yếu từ nhà đầu tư cá nhân và tổ chức ngoài tự doanh/khối ngoại).",
    why: "Giúp thấy bên nào đang đối ứng hấp thụ lực mua hoặc lực bán của khối ngoại.",
  },
  icb_l2: {
    title: "Ngành ICB cấp 2",
    what: "Chuẩn phân loại 19 nhóm ngành cấp 2 trên thị trường chứng khoán Việt Nam (Ngân hàng, Bất động sản, Công nghệ...).",
    why: "Thay vì xem từng mã rời rạc, phân tích theo ICB cấp 2 giúp phát hiện dòng tiền đang xoay sang nhóm ngành nào.",
  },
  prob_inflow: {
    title: "Xác suất mua ròng (AI)",
    what: "Xác suất từ 0% đến 100% do mô hình ML ước lượng khả năng khối ngoại mua ròng ngành này vào tuần tới.",
    why: "Xác suất càng xa 50% (ví dụ trên 65% hoặc dưới 35%) thì tín hiệu phân loại càng rõ ràng hơn.",
  },
  baseline: {
    title: "Mô hình cơ sở (Baseline)",
    what: "Cách dự đoán đơn giản theo quán tính: 'tuần sau khối ngoại sẽ lặp lại đúng chiều mua/bán của tuần này'.",
    why: "Làm thước đo chuẩn: mô hình AI chỉ thực sự có giá trị khi đạt độ chính xác cao hơn đường cơ sở này.",
  },
  mismatch: {
    title: "Tín hiệu lệch pha (Mismatch)",
    what: "Trạng thái tin tức/cảm xúc của ngành đi ngược với dự báo dòng tiền (ví dụ tin rất tốt nhưng tiền lớn lại rút ra).",
    why: "Hệ thống tự nhân đôi sự thận trọng (giảm nửa điểm khuyến nghị) để tránh chạy theo tin tức bề mặt.",
  },
  reversal: {
    title: "Tín hiệu đảo chiều",
    what: "Dấu hiệu dòng tiền khối ngoại vừa chấm dứt chuỗi bán/mua ròng nhiều tuần để quay đầu sang hướng ngược lại.",
    why: "Giúp nhận diện sớm các ngành đang chuyển pha từ bị rút vốn sang bắt đầu hút tiền.",
  },
  pearson: {
    title: "Hệ số tương quan Pearson (r)",
    what: "Chỉ số từ -1 đến +1 đo mức độ biến động cùng chiều (+) hay ngược chiều (-) giữa chỉ số vĩ mô và dòng tiền ngoại.",
    why: "Gần -1 hoặc +1 cho thấy hai chuỗi có xu hướng đi kèm nhau mạnh hơn trong giai đoạn đó (không đồng nghĩa nhân quả).",
  },
  cluster: {
    title: "Nhãn cụm hành vi (Clustering)",
    what: "Nhóm phân loại cổ phiếu dựa trên thanh khoản, mức độ tham gia của khối ngoại/tự doanh và độ ổn định dòng tiền.",
    why: "Giúp người mới biết ngay cổ phiếu này thuộc tuýp 'tiền ngoại dẫn dắt' hay 'thanh khoản thấp / biến động mạnh'.",
  },
  sentiment: {
    title: "Cảm xúc tin tức",
    what: "Điểm phân tích ngôn ngữ tự động phân loại bài báo liên quan thành Tích cực, Trung tính hoặc Tiêu cực.",
    why: "Dùng để đối chiếu xem truyền thông có đang ủng hộ xu hướng dòng tiền hay tạo ra sự lệch pha.",
  },
};

export default function GlossaryTip({ term, align = "left", className = "" }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const entry = GLOSSARY[term];

  useEffect(() => {
    if (!open) return undefined;
    function onDocClick(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    function onKeyDown(e) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (!entry) return null;

  return (
    <span ref={wrapRef} className={`relative inline-flex items-center align-middle ${className}`}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-label={`Giải thích ${entry.title}`}
        aria-expanded={open}
        className="inline-flex h-4 w-4 items-center justify-center rounded-full text-slate-400 transition hover:bg-brand-50 hover:text-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
      >
        <IconHelp className="h-3.5 w-3.5" />
      </button>
      {open && (
        <div
          role="dialog"
          aria-label={entry.title}
          onClick={(e) => e.stopPropagation()}
          className={`absolute top-full z-40 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-3.5 text-left text-xs leading-relaxed text-slate-700 shadow-xl ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="font-semibold text-slate-900">{entry.title}</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded px-1.5 py-0.5 text-[11px] text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              Đóng
            </button>
          </div>
          <p className="text-slate-600">
            <strong className="text-slate-800">Là gì: </strong>
            {entry.what}
          </p>
          <p className="mt-1.5 text-slate-600">
            <strong className="text-brand-700">Dùng để làm gì: </strong>
            {entry.why}
          </p>
        </div>
      )}
    </span>
  );
}
