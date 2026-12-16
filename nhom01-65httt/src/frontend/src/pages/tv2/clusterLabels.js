// Ánh xạ nhãn phân cụm hành vi dòng tiền sang tên hiển thị và mô tả
// Tham chiếu: docs/ml_ket_qua.md (mục 1) và docs/Ke_hoach_thuc_hien_BTL_Nhom01.md (việc 2.2)

export const CLUSTER_LABELS = {
  // Cụm chính (K=4)
  "ngoai_giao_dich_deu+thanh_khoan_cao": {
    label: "Khối ngoại giao dịch đều, thanh khoản cao",
    description: "Khối ngoại tham gia đều đặn các phiên, thanh khoản khớp lệnh cao trên thị trường.",
  },
  "ngoai_giao_dich_thua+dong_tien_on_dinh": {
    label: "Khối ngoại giao dịch thưa, dòng tiền ổn định",
    description: "Khối ngoại ít tham gia liên tục, dòng tiền tổng thể ít biến động đột biến.",
  },
  "dong_tien_bat_on+ngoai_mua_deu": {
    label: "Dòng tiền bất ổn, khối ngoại mua đều",
    description: "Dòng tiền có mức biến động lớn nhưng khối ngoại duy trì tỷ lệ số phiên mua ròng cao.",
  },
  "tu_doanh_chu_dao+thanh_khoan_cao": {
    label: "Tự doanh chủ đạo, thanh khoản cao",
    description: "Khối tự doanh chiếm tỷ trọng giao dịch đáng kể, mã có thanh khoản cao.",
  },
  // Tên cùng cụm sau lần chạy lại 14/12/2026 (tên sinh từ hai đặc trưng nổi bật nhất; cụm vẫn thanh khoản cao nhất)
  "tu_doanh_chu_dao+ngoai_chu_dao": {
    label: "Tự doanh và khối ngoại chủ đạo",
    description:
      "Tự doanh và khối ngoại cùng chiếm tỷ trọng giao dịch lớn nhất trong các cụm; mã có thanh khoản cao.",
  },

  // Nhóm phụ (K=3, mã ít giao dịch khối ngoại hoặc thanh khoản thấp)
  "phu_gia_hoi_quy+gia_it_bien_dong": {
    label: "Ổn định, giá hồi quy",
    description: "Giá ít biến động mạnh và có xu hướng hồi quy về trung bình.",
  },
  "phu_gia_bien_dong_manh+tac_dong_gia_lon": {
    label: "Biến động mạnh, kém thanh khoản",
    description: "Giá biến động mạnh, mức độ tác động giá khi giao dịch (Amihud) lớn.",
  },
  "phu_tac_dong_gia_nho+bien_dong_theo_khoi_luong": {
    label: "Thanh khoản khá, nhạy thị trường",
    description: "Tác động giá nhỏ, mức biến động giá gắn liền với khối lượng giao dịch.",
  },

  // Nhãn quy tắc / trạng thái dữ liệu
  "chua_du_du_lieu": {
    label: "Chưa đủ dữ liệu",
    description: "Mã niêm yết mới hoặc chưa đủ số phiên tối thiểu (dưới 200 phiên) để phân cụm.",
  },
  "thanh_khoan_thap": {
    label: "Thanh khoản thấp",
    description: "Giá trị giao dịch trung vị hàng ngày quá thấp để phân cụm hành vi dòng tiền.",
  },
  "it_khoi_ngoai": {
    label: "Ít khối ngoại giao dịch",
    description: "Tỷ lệ phiên có giao dịch khối ngoại quá thấp để phân cụm theo khối ngoại.",
  },
};

/**
 * Lấy thông tin nhãn hiển thị và mô tả từ mã nhãn phân cụm.
 * Nhãn lạ (hoặc null/undefined) hiện nguyên văn, không báo lỗi.
 * @param {string|null|undefined} clusterKey
 * @returns {{ label: string, description: string }}
 */
export function getClusterLabel(clusterKey) {
  if (!clusterKey) {
    return {
      label: "Chưa có nhãn",
      description: "Cổ phiếu chưa được phân cụm hành vi dòng tiền.",
    };
  }

  if (CLUSTER_LABELS[clusterKey]) {
    return CLUSTER_LABELS[clusterKey];
  }

  // Nhãn lạ khi mô hình huấn luyện lại: hiển thị nguyên văn, không báo lỗi
  return {
    label: clusterKey,
    description: "Nhãn phân cụm mới từ hệ thống phân tích.",
  };
}

export default getClusterLabel;
