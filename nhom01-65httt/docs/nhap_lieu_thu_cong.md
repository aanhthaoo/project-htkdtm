# Báo cáo nhập liệu thủ công – TV4

## 1. Mục đích

Bổ sung dữ liệu kinh tế vĩ mô, giao dịch của nhà đầu tư cá nhân và dòng vốn ETF phục vụ phân tích dòng tiền, dashboard và mô hình dự báo.

## 2. Danh sách tệp dữ liệu

| Tệp | Nội dung |
|---|---|
| docs/nhap_lieu/macro_monthly.csv | CPI, IIP, xuất khẩu, nhập khẩu |
| docs/nhap_lieu/individual_investors_weekly.csv | Giao dịch nhà đầu tư cá nhân |
| docs/nhap_lieu/etf_flows_monthly.csv | Dòng vốn ròng ETF |

Các tệp mẫu trong src/ingestion/templates/ được giữ nguyên để phục vụ kiểm thử.

## 3. Nguồn dữ liệu

| Chỉ tiêu | Nguồn | Ngày truy cập |
|---|---|---|
| CPI | Báo cáo kinh tế – xã hội của Cục Thống kê | Bổ sung theo ngày truy cập thực tế |
| IIP | Báo cáo kinh tế – xã hội của Cục Thống kê | Bổ sung theo ngày truy cập thực tế |
| Xuất khẩu | Báo cáo kinh tế – xã hội của Cục Thống kê | Bổ sung theo ngày truy cập thực tế |
| Nhập khẩu | Báo cáo kinh tế – xã hội của Cục Thống kê | Bổ sung theo ngày truy cập thực tế |
| Nhà đầu tư cá nhân | Báo cáo giao dịch theo tuần | Chờ đối chiếu |
| ETF | Báo cáo dòng vốn ETF | Chờ đối chiếu |

URL cụ thể và ngày công bố cần được đối chiếu với từng dòng dữ liệu trong CSV.

## 4. Phạm vi dữ liệu

Phạm vi vĩ mô yêu cầu từ tháng 09/2020 đến tháng gần nhất có số liệu công bố.

Ưu tiên bổ sung các tháng gần đây. Những kỳ chưa tìm được nguồn đáng tin cậy được ghi nhận là thiếu dữ liệu, không nội suy hoặc tự ước lượng.

## 5. Kiểm thử dữ liệu

- Kiểm tra bộ CSV mẫu: 13/13 test thành công.
- Kiểm thử Unit Test toàn hệ thống: 160/160 test thành công.
- Kiểm tra dry-run dữ liệu bổ sung: chờ kết quả thực thi.
- Kiểm tra dbt: chờ kết quả thực thi.

## 6. Kiểm tra khớp với kho dữ liệu

### Phương pháp đối chiếu
- Sử dụng bảng `dw.mv_market_daily_kpi` để tổng hợp giá trị giao dịch cổ phiếu theo tuần.
- Sử dụng bảng `dw.fact_individual_flow_weekly` để lấy giá trị mua và bán của nhà đầu tư cá nhân.
- Đối chiếu theo trường `week_start_date`.
- Điều kiện kiểm tra: giá trị mua và giá trị bán không âm và không vượt tổng giá trị giao dịch thị trường trong cùng tuần.

### Kết quả thực hiện
- Ngày kiểm tra: 05/12/2026.
- Đơn vị: tỷ đồng.

| Tuần bắt đầu | Giá trị mua | Giá trị bán | Tổng giá trị thị trường | Kết quả |
| :--- | :---: | :---: | :---: | :---: |
| 2025-06-30 | 43,104.05 | 46,271.68 | 121,372.37 | PASS |
| 2025-07-07 | 57,284.60 | 62,095.20 | 163,442.33 | PASS |
| 2025-07-21 | 85,691.60 | 85,139.60 | 191,599.57 | PASS |

### Tổng hợp
- Tổng số tuần kiểm tra: 3.
- Số tuần đạt: 3.
- Số tuần không đạt: 0.
- Số tuần thiếu dữ liệu đối chiếu: 0.
- Tỷ lệ đạt: 100%.

### Kết luận
Toàn bộ 3 bản ghi được kiểm tra đều thỏa mãn điều kiện giới hạn giá trị giao dịch. Không phát hiện trường hợp giá trị mua hoặc bán của nhà đầu tư cá nhân vượt tổng giá trị giao dịch cổ phiếu trong cùng tuần.

Kết quả xác nhận tính hợp lý về giới hạn giá trị, không thay thế việc xác minh nguồn và phạm vi dữ liệu gốc.

## 7. Kết quả nạp dữ liệu

| Bộ dữ liệu | Số dòng đã nạp | Trạng thái |
|---|---|---|
| Vĩ mô | Chưa xác nhận | Chờ kiểm tra |
| Nhà đầu tư cá nhân | Chưa xác nhận | Chờ kiểm tra |
| ETF | Chưa xác nhận | Chờ kiểm tra |

## 8. Hạn chế

Dữ liệu lịch sử chưa đầy đủ. Tiếp tục bổ sung từ các nguồn đã xác minh và thông báo cho TV1, TV3, TV5 sau khi hoàn thành nạp và kiểm thử dữ liệu.