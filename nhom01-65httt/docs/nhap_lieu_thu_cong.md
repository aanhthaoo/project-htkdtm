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

Giá trị mua và bán của nhà đầu tư cá nhân từng tuần phải được đối chiếu với tổng giá trị giao dịch của thị trường trong cùng tuần.

Kết quả đối chiếu: chờ thực thi truy vấn.

## 7. Kết quả nạp dữ liệu

| Bộ dữ liệu | Số dòng đã nạp | Trạng thái |
|---|---|---|
| Vĩ mô | Chưa xác nhận | Chờ kiểm tra |
| Nhà đầu tư cá nhân | Chưa xác nhận | Chờ kiểm tra |
| ETF | Chưa xác nhận | Chờ kiểm tra |

## 8. Hạn chế

Dữ liệu lịch sử chưa đầy đủ. Tiếp tục bổ sung từ các nguồn đã xác minh và thông báo cho TV1, TV3, TV5 sau khi hoàn thành nạp và kiểm thử dữ liệu.