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

- Ngày thực hiện: 05/12/2026.
- Kiểm tra bộ CSV mẫu: 13/13 test thành công.
- Kiểm thử Unit Test toàn hệ thống: 160/160 test thành công.

### 5.1. Kiểm tra CSV bằng dry-run

| Tệp dữ liệu | Số dòng hợp lệ | Kết quả |
|---|:---:|:---:|
| `macro_monthly.csv` | 26 | PASS |
| `individual_investors_weekly.csv` | 3 | PASS |
| `etf_flows_monthly.csv` | 9 | PASS |
| **Tổng cộng** | **38** | **PASS** |

Toàn bộ 38 dòng dữ liệu vượt qua bước kiểm tra dry-run của bộ nạp CSV.

### 5.2. Kiểm thử dbt

Lệnh thực hiện:
```bash
python dbt_dw/run.py test --select "fact_macro_indicator fact_individual_flow_weekly fact_etf_flow_monthly manual_macro_published_after_period"
```

| STT | Nội dung kiểm thử | Kết quả |
|:---:|---|:---:|
| 1 | Ngày công bố dữ liệu vĩ mô sau kỳ dữ liệu | PASS |
| 2 | Khóa ngày của dữ liệu ETF không rỗng | PASS |
| 3 | Khóa tuần của dữ liệu nhà đầu tư cá nhân không rỗng | PASS |
| 4 | Khóa chỉ tiêu vĩ mô không rỗng | PASS |
| 5 | Giá trị chỉ tiêu vĩ mô không rỗng | PASS |
| 6 | Quan hệ giữa dữ liệu ETF và dim_time | PASS |
| 7 | Quan hệ giữa dữ liệu cá nhân và dim_time | PASS |
| 8 | Quan hệ giữa dữ liệu vĩ mô và dim_indicator | PASS |
| 9 | Tính duy nhất của tổ hợp tháng và tên ETF | PASS |
| 10 | Tính duy nhất của tổ hợp chỉ tiêu và ngày | PASS |
| 11 | Tính duy nhất của khóa tuần dữ liệu cá nhân | PASS |

**Kết quả thực thi:**
- PASS = 11
- WARN = 0
- ERROR = 0
- SKIP = 0
- TOTAL = 11
- Thời gian thực thi các data test: 0,64 giây.
- Tỷ lệ kiểm thử thành công: 100%.

**Kết luận:** Các bộ dữ liệu đáp ứng toàn bộ 11 điều kiện kiểm thử dbt được lựa chọn, bao gồm tính duy nhất, tính toàn vẹn tham chiếu, giá trị không rỗng và điều kiện ngày công bố dữ liệu vĩ mô.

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

### 7.1. Nạp dữ liệu vào RAW
Dữ liệu được nạp trực tiếp từ các tệp CSV thông qua ingestion CLI.

| Bảng RAW | Số dòng được báo cáo đã nạp | Trạng thái |
|---|:---:|:---:|
| `raw.manual_macro_monthly` | 26 | Thành công |
| `raw.manual_individual_weekly` | 3 | Thành công |
| `raw.manual_etf_monthly` | 9 | Thành công |
| **Tổng cộng** | **38** | **Thành công** |

### 7.2. Chuyển đổi dữ liệu bằng dbt
Lệnh thực hiện:
```bash
python dbt_dw/run.py run --select "stg_macro_manual+ stg_individual_weekly+ stg_etf_monthly+"
```

| Model | Loại model | Kết quả |
|---|:---:|:---:|
| `stg.stg_macro_manual` | Table | SELECT 26 |
| `stg.stg_individual_weekly` | Table | SELECT 3 |
| `stg.stg_etf_monthly` | Table | SELECT 9 |
| `dw.fact_macro_indicator` | Incremental | INSERT 0 75 |
| `dw.fact_individual_flow_weekly` | View | CREATE VIEW |
| `dw.fact_etf_flow_monthly` | View | CREATE VIEW |
| `dw.ds_macro_daily` | View | CREATE VIEW |

**Kết quả thực thi:**
- PASS = 7
- WARN = 0
- ERROR = 0
- SKIP = 0
- TOTAL = 7
- Thời gian thực thi: 4,88 giây.
- Tỷ lệ thành công: 100%.

### 7.3. Kiểm tra số lượng bản ghi trong DW
Kết quả truy vấn `COUNT(*)` trực tiếp trên PostgreSQL, database `bi_dw`:

| Bảng DW | Tổng số bản ghi |
|---|:---:|
| `dw.fact_macro_indicator` | 11,053 |
| `dw.fact_individual_flow_weekly` | 3 |
| `dw.fact_etf_flow_monthly` | 9 |
| **Tổng cộng** | **11,065** |

*Ghi chú:* Số lượng bản ghi trong `fact_macro_indicator` bao gồm dữ liệu vĩ mô hiện có trong kho, không chỉ riêng 26 dòng nhập liệu thủ công.

### 7.4. Kết luận
- Đã thực hiện thành công quy trình nạp 38 dòng dữ liệu thủ công vào RAW, chuyển đổi qua Staging và cập nhật Data Warehouse.
- Toàn bộ 7 model dbt được lựa chọn thực thi thành công và 11/11 data test đạt yêu cầu, không phát sinh lỗi hoặc cảnh báo.
- Dữ liệu đã được đưa vào DW để phục vụ các chức năng phân tích và dự báo của hệ thống.

## 8. Hạn chế

Dữ liệu lịch sử chưa đầy đủ. Tiếp tục bổ sung từ các nguồn đã xác minh và thông báo cho TV1, TV3, TV5 sau khi hoàn thành nạp và kiểm thử dữ liệu.