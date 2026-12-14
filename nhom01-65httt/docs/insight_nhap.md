# Insight chốt (giai đoạn 3)

Trạng thái: **bản chốt** gồm 5 insight. Mọi con số lấy từ `python -m ml.insights` (chỉ đọc `dw.ds_flow_daily`, `dw.mv_market_daily_kpi`, `dw.fact_individual_flow_weekly`, `dw.fact_etf_flow_monthly`, `dw.dim_model.metrics`). Lần chạy 14/12/2026, dữ liệu giao dịch đến 30/11/2026; năm 2026 chưa đủ năm. Đơn vị: tỷ đồng; "nghìn tỷ" = 1.000 tỷ.

Đây là mô tả dữ liệu, **không phải khuyến nghị đầu tư**. "Đề xuất hành động" là việc theo dõi và cách dùng hệ thống, không phải lời khuyên mua hay bán.

## 1. Khối ngoại bán ròng ngày càng mạnh từ 2023, tập trung vào Bất động sản và Ngân hàng

Khối ngoại mua/bán ròng cả thị trường theo năm:

| Năm | Ròng (nghìn tỷ) |
|---|---|
| 2022 | +26,0 |
| 2023 | −17,7 |
| 2024 | −82,3 |
| 2025 | **−133,9** |
| 2026 (đến 30/11) | **−126,9** |

Mức bán ròng năm 2025 gấp khoảng 1,6 lần năm 2024 và 7,6 lần năm 2023.

Hai ngành bị bán nhiều nhất:
- 2025: Bất động sản **−44,5 nghìn tỷ**, Ngân hàng **−32,1**. Ngành thứ ba là Dịch vụ tài chính (−13,7).
- 2026: Bất động sản **−49,2**, Ngân hàng **−47,8**. Ngành thứ ba là Công nghệ thông tin (−18,5).
- Bất động sản và Ngân hàng chiếm **57%** tổng bán ròng năm 2025 và **76%** năm 2026.

*Nguồn:* `foreign_net_by_year_market_bn` và `sector_extremes`. Tỷ trọng = (Bất động sản + Ngân hàng) / tổng thị trường.

*Đề xuất hành động:*
- Dashboard Tổng quan thị trường và Luân chuyển ngành đặt hai ngành này làm mặc định khi theo dõi khối ngoại.
- Cảnh báo email cho nhà đầu tư theo dõi hai ngành này nên bật mặc định ngưỡng bán ròng bất thường.
- Báo cáo nêu câu hỏi mở: vì sao hai ngành vốn hóa lớn nhất bị bán nhiều nhất (định giá, room, sự kiện). Chưa phân tích nguyên nhân.

## 2. Luân chuyển: vài ngành đi ngược xu hướng bán ròng chung

- **Tài nguyên cơ bản** đổi từ −5,3 nghìn tỷ (2025) sang **+7,8** (2026), thành ngành được mua ròng nhiều nhất năm 2026.
- **Bán lẻ** mua ròng ba năm liền: +0,9; +0,6; +3,7 nghìn tỷ.
- **Bảo hiểm** đổi chiều mỗi năm: −0,07 → +2,8 → −0,3 → +0,4.
- Năm 2023 sang 2024, nhiều ngành cùng đổi từ mua ròng sang bán ròng:
  - Tài nguyên cơ bản: +5,3 → −8,4.
  - Dịch vụ tài chính: +1,7 → −5,2.
  - Công nghệ thông tin: +0,2 → −7,2.

*Nguồn:* `sector_flips_between_years` và `sector_extremes`.

*Đề xuất hành động:*
- Heatmap ngành × tháng trên dashboard Luân chuyển ngành dùng để phát hiện sớm ngành đổi chiều.
- Báo cáo tuần (digest) nên nêu tên ngành đổi chiều so với 4 tuần trước.
- Kiểm tra lại theo tháng và theo nhóm vốn hóa trước khi đưa ra kết luận về một ngành cụ thể.

## 3. Nhà đầu tư cá nhân trong nước là bên đối ứng chính của khối ngoại

Trong 38 tuần có số liệu (10/2024–07/2025, sàn HOSE, bản tin SSI):
- Dòng tiền ròng của cá nhân trong nước **ngược chiều** khối ngoại ở **82%** số tuần.
- Tương quan giữa hai chuỗi là **−0,81**. Riêng 27 tuần trước 05/05/2025 là −0,73.
- Cộng dồn: cá nhân mua ròng **+49,8 nghìn tỷ**, cùng lúc khối ngoại bán ròng **−53,4 nghìn tỷ**.
- Tương quan với tự doanh yếu hơn nhiều (−0,42).

*Giới hạn:*
- Số cá nhân chỉ tính trên HOSE, còn khối ngoại tính cả thị trường.
- Chuỗi cá nhân gãy từ 05/05/2025 (hệ thống KRX). Sau mốc này chỉ còn 11 tuần, nên không so mức tuyệt đối trước và sau.
- Tương quan không chỉ ra bên nào dẫn dắt.

*Nguồn:* `individual_vs_foreign_weekly`. Dữ liệu ở `docs/nhap_lieu/individual_investors_weekly.csv`.

*Đề xuất hành động:*
- Dashboard Nhà đầu tư nên đặt cá nhân và khối ngoại trên cùng một biểu đồ tuần.
- Khi có nguồn số liệu cá nhân dài hơn (sau KRX), bổ sung để kiểm tra lại. Hiện chuỗi quá ngắn để dùng làm đặc trưng dự báo (xem insight 5).

## 4. Quỹ ETF chỉ giải thích một phần nhỏ dòng tiền khối ngoại rút ra

Từ 10/2024 đến 11/2026 (26 tháng), 5 quỹ ETF lớn rút ròng **−26,5 nghìn tỷ**. Mức này chỉ bằng **9%** khối ngoại bán ròng cùng kỳ (−286,3 nghìn tỷ).
- ETF bị rút ròng 23/26 tháng.
- Tương quan theo tháng với khối ngoại là 0,65, tức cùng nhịp nhưng nhỏ về quy mô.
- Riêng Fubon FTSE Vietnam ETF chiếm −14,4 nghìn tỷ, hơn một nửa mức rút của cả 5 quỹ.
- Các quỹ còn lại: VanEck −4,7; DCVFMVN30 −3,5; DCVFMVN Diamond −2,1; Xtrackers −1,8.

*Giới hạn:*
- Hai quỹ nội (DCVFMVN30, Diamond) có cả nhà đầu tư trong nước, nên tỷ lệ 9% chỉ là ước lượng.
- Dòng vốn ETF tính từ lũy kế trong bản tin SSI (xem `nhap_lieu_thu_cong.md` mục 10).

*Nguồn:* `etf5_vs_foreign_monthly`.

*Đề xuất hành động:*
- Báo cáo không nên quy việc khối ngoại bán ròng chủ yếu cho ETF: hơn 90% đến từ nhà đầu tư ngoại khác (quỹ chủ động, tổ chức, cá nhân).
- Dashboard Vĩ mô và khối ngoại hiển thị dòng vốn ETF như một chỉ báo phụ cùng nhịp, không phải nguồn chính.

## 5. Dòng tiền ngành có quán tính; mô hình dự báo được giá trị nhưng chưa vượt quán tính về chiều

**Quán tính và mô hình:**
- Tuần sau cùng chiều tuần này trong **62,3%** ngành-tuần (3.876 dự báo ngoài mẫu từ 2023, lần chạy 15/12/2026).
- Mô hình XGBoost đúng **62,9%**. Chênh lệch giai đoạn 2024 trở đi là +0,9 điểm, khoảng tin cậy 95% [−0,7; +2,4], **chưa có ý nghĩa thống kê**.
- Dự báo **giá trị** ròng giảm sai số từ 258 xuống 201 tỷ đồng (−22%), có ý nghĩa (khoảng tin cậy [−88; −52] tỷ).

**Đặc trưng thêm vào không cải thiện:**
- Giá, vĩ mô thế giới, lịch, room ngoại, cảm xúc tin tức đều không cải thiện.
- Ba nhóm số liệu nhập tay ở giai đoạn 3 cũng vậy: CPI/IIP/cán cân thương mại làm kém đi 2 điểm; ETF và cá nhân chênh trong nhiễu.

**Khuyến nghị theo dõi dòng tiền:**
- Khi khuyến nghị "tăng, độ chắc chắn cao", tuần sau khối ngoại mua ròng trong **73,9%** trường hợp (69 ngành-tuần). Với "giảm, độ chắc chắn cao" là **24,3%** (152 ngành-tuần). Mức chung là 42,3%.
- Tuy vậy khuyến nghị **không** tạo lợi suất vượt mua đều sau phí: giai đoạn 2024–2026, danh mục lệch −4,0% so với +3,9% của mua đều 19 ngành và +38,5% của VN-Index; mức thua mua đều (−0,05 điểm/tuần) có ý nghĩa thống kê.

*Nguồn:* `dim_model.metrics` của mô hình dự báo và khuyến nghị; `docs/ml_ket_qua.md` mục 2 và 5.

*Đề xuất hành động:*
- Trang Dự báo và khuyến nghị luôn hiện mô hình cơ sở "tuần sau giống tuần này" cạnh mô hình.
- Dùng dự báo giá trị ròng và mức độ chắc chắn để *theo dõi* dòng tiền, không làm tín hiệu sinh lời.
- Khi bảo vệ, trình bày trung thực giới hạn này.

## Ghi nhận thêm (không đưa vào 5 insight chính)

**Tin tức phản ánh giá cùng phiên nhưng không dự báo được giá.**
- Mỗi phiên, xếp hạng mã theo điểm cảm xúc tin có tương quan hạng **+0,08** với lợi suất vượt VN-Index cùng phiên (gộp 0,087, khoảng tin cậy 95% [0,055; 0,119], 5.216 mã-phiên có tin).
- Từ phiên kế tiếp, tương quan còn 0,02 và không khác 0.
- Nguồn: `python -m ml.sentiment_validity` (`docs/ml_thi_nghiem/cam_xuc_kiem_chung_mo_hinh_moi.json`). Phần này chưa chạy lại ở giai đoạn 3 vì tin tức và mô hình cảm xúc không đổi.

## Giới hạn chung

- Chưa phân tích nguyên nhân (định giá, room, sự kiện, tỷ giá) cho insight 1 và 2.
- Insight 3 và 4 dựa trên chuỗi ngắn từ bản tin SSI: cá nhân 38 tuần, ETF 26 tháng.
- Số liệu năm 2026 chưa đủ năm.
