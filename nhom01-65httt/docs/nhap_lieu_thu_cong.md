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
| CPI | Báo cáo kinh tế – xã hội của Cục Thống kê | Đủ 09/2020–11/2026 (mục 8) |
| IIP | Báo cáo kinh tế – xã hội và bài Chỉ số sản xuất công nghiệp của Cục Thống kê | 59/75 tháng (mục 8) |
| Xuất khẩu | Báo cáo kinh tế – xã hội của Cục Thống kê | Đủ 09/2020–11/2026 (mục 8) |
| Nhập khẩu | Báo cáo kinh tế – xã hội của Cục Thống kê | Đủ 09/2020–11/2026 (mục 8) |
| Nhà đầu tư cá nhân | Bản tin sáng SSI Research (GTGD theo loại nhà đầu tư theo tuần trên HOSE) | 38 tuần 10/2024–07/2025 (mục 9) |
| ETF | Bản tin sáng SSI Research, mục Cập nhật ETF (nguồn Bloomberg, SSI) | 5 quỹ lớn 10/2024–11/2026 (mục 10) |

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

## 8. Bổ sung vĩ mô 09/2020–11/2026 (13/12/2026)

`macro_monthly.csv` nay có 284 dòng: giữ nguyên 26 dòng ở trên, thêm 258 dòng.

**Cách lấy số**
- Nguồn: báo cáo tình hình kinh tế – xã hội hằng tháng của NSO (75 tháng liên tục). Mỗi số lấy từ báo cáo của chính tháng đó, tức số công bố lần đầu, không dùng số đã điều chỉnh về sau.
- Số được trích bằng công cụ: tìm câu nhắc đúng chỉ tiêu và đúng tháng trong toàn văn báo cáo. Mỗi dòng kèm đường dẫn nguồn. Câu gốc của từng số được lưu riêng để người kiểm đối chiếu. Không có câu khớp thì để trống, không suy ra.
- `published_date` là ngày NSO đăng bài. Đến 07/2024, NSO đăng báo cáo vào ngày 29 của chính tháng (số ước tính), nên `published_date` đặt bằng ngày cuối tháng và ngày đăng thật ghi ở cột `note`.
- IIP tháng cuối quý (3, 6, 9, 12) không có trong báo cáo quý, vì báo cáo quý chỉ ghi IIP của cả quý. 10 tháng loại này lấy từ bài "Chỉ số sản xuất công nghiệp tháng X" của NSO, cột `source` trỏ tới bài đó.

**Kiểm tra**
- Cả 26 dòng nhập tay trước đó khớp đúng với số trích được.
- Người kiểm đối chiếu với báo cáo gốc 26 dòng (10% phần thêm mới, chọn ngẫu nhiên theo từng chỉ tiêu): đúng 26/26.
- Giá trị nằm trong khoảng hợp lý. Các bước nhảy lớn giữa hai tháng liền nhau rơi vào tháng Tết.
- Có 2 ô bài NSO viết không rõ tháng: IIP 09/2026 (bài ghi nhầm "tháng Sáu") và IIP 11/2026. Cả hai trùng với số đã nhập tay trước đó.
- `load-csv macro --dry-run`: hợp lệ 284 dòng. Sau khi nạp: `raw.manual_macro_monthly`, `stg.stg_macro_manual` và `dw.ds_macro_monthly` đều có 284 dòng. `dbt build --select "source:raw.manual_macro_monthly+"`: PASS 14/14.

| Chỉ tiêu | Số tháng có số / 75 | Thiếu |
|---|:---:|---|
| CPI_YOY | 75 | |
| EXPORT_USD_BN | 75 | |
| IMPORT_USD_BN | 75 | |
| IIP_YOY | 59 | 16 tháng cuối quý NSO không công bố IIP tháng: 09/2020, 12/2020, 03–12/2021 (4 tháng), 03, 06, 12/2022, 03, 09, 12/2023, 03/2024, 03, 06, 09/2025 |

## 9. Bổ sung nhà đầu tư cá nhân (14/12/2026)

`individual_investors_weekly.csv` nay có 38 tuần, từ 07/10/2024 đến 21/07/2025: giữ nguyên 3 dòng cũ (khớp đúng số trích), thêm 35 dòng.

**Cách lấy số**
- Nguồn: bản tin sáng SSI Research đầu mỗi tuần, mục "Giao dịch theo loại NĐT", biểu đồ "GTGD theo loại nhà đầu tư theo tuần trên HOSE", cột "Cá nhân trong nước". Mỗi dòng có đường dẫn PDF; cột `note` ghi ngày bản tin, số trang và khoảng ngày của tuần.
- Số được trích bằng công cụ từ chữ trong PDF. Chỉ nhận tuần khi mua − bán bằng đúng số ròng in trong bản tin.
- Bỏ bảng "tuần" của bản tin giữa tuần, vì bảng đó chỉ gồm các phiên của tuần đang chạy (ví dụ bản tin 08/10/2024 chỉ có phiên 07/10).
- Tuần có ngày nghỉ đầu tuần vẫn quy về thứ Hai (ví dụ tuần 07/04/2025 chỉ có 4 phiên, ghi trong `note`).

**Kiểm tra**
- Mua và bán của cá nhân từng tuần không vượt tổng giá trị giao dịch cùng tuần trong `dw.mv_market_daily_kpi`. Tổng 4 nhóm nhà đầu tư theo SSI lệch khoảng 2% so với kho.
- Người kiểm đối chiếu với PDF gốc 4 dòng (10% phần thêm mới): đúng 4/4.
- Nạp: `raw.manual_individual_weekly` và `dw.fact_individual_flow_weekly` có 38 dòng; `dbt build --select "source:raw.manual_individual_weekly+"` PASS 9/9.

**Giới hạn**
- Không có số trước 10/2024: máy chủ SSI không còn bản tin cũ hơn. Từ 08/2025, bản tin không còn mục này.
- **Chuỗi gãy từ tuần 05/05/2025.** Ngày đó HOSE chuyển sang hệ thống KRX và SSI phân loại lại nhà đầu tư: "tổ chức trong nước" tăng từ khoảng 10 lên 42 nghìn tỷ/tuần, "cá nhân trong nước" giảm tương ứng (tỷ lệ mua của cá nhân trên tổng giá trị giao dịch từ khoảng 0,8 xuống 0,37), trong khi tổng 4 nhóm vẫn khớp với kho. Hai đoạn trước và sau mốc này không so sánh trực tiếp được. Các dòng sau mốc có ghi chú trong `note`.
- Thiếu 5 tuần trong khoảng:
  - 30/09/2024: chỉ có bản tin giữa tuần.
  - 27/01/2025: nghỉ Tết.
  - 14/04/2025 và 14/07/2025: bản tin không có mục này.
  - 28/04/2025: đã loại, vì tổng 4 nhóm theo SSI là 43.756 tỷ cho 2 phiên, trong khi kho ghi 28.031 tỷ (lệch 56%) và không xác minh được.

## 10. Bổ sung dòng vốn ETF (14/12/2026)

`etf_flows_monthly.csv` nay có 139 dòng. 9 dòng cũ (07 và 09/2024) giữ nguyên. Thêm 130 dòng: dòng vốn ròng hằng tháng của 5 quỹ lớn (Fubon FTSE Vietnam ETF, DCVFMVN DIAMOND ETF, DCVFMVN30 ETF, VanEck Vietnam ETF, Xtrackers FTSE Vietnam ETF), từ 10/2024 đến 11/2026.

**Cách lấy số**
- Nguồn: bảng "Cập nhật ETF" trong bản tin sáng SSI Research (dữ liệu Bloomberg, SSI), có lũy kế dòng vốn từ đầu năm cho từng quỹ.
- Mốc cuối tháng M là bản tin ngày giao dịch đầu tiên của tháng M+1. Dòng vốn tháng M bằng lũy kế ở mốc tháng M trừ lũy kế ở mốc tháng trước; với tháng 1, dòng vốn bằng chính lũy kế.
- Bảng ở dạng chữ trong PDF (6 tháng) thì trích trực tiếp. Bảng ở dạng ảnh thì đọc ảnh, đối chiếu với OCR, rồi người kiểm toàn bộ. Cột `note` ghi bản tin, phép tính và cách xử lý mốc.
- Từ năm 2026, bảng có thêm cột "1 Năm" sau cột lũy kế năm; số lấy từ cột "2026".
- Ba mốc xử lý riêng:
  - 09/2024 và 03/2025: lũy kế ở bản tin gần nhất trừ dòng vốn các ngày đầu tháng có trong cùng bảng.
  - 12/2025: không có bản tin 02/01/2026; dùng bản tin 05/01/2026, bản này vẫn ghi cột lũy kế năm 2025, và dòng vốn ngày 02/01 của 5 quỹ đều bằng 0.

**Kiểm tra**
- So dòng vốn tháng tính ra với cột "1M" của cùng bản tin: 118/130 ô lệch không quá 50 tỷ. 12 ô lệch lớn hơn chủ yếu do cửa sổ 1M không trùng tháng dương lịch. Ô lệch lớn nhất là Fubon 10/2025 (−748 so với 1M −2.049); giữ số tính từ lũy kế vì lũy kế nhất quán qua 3 bản tin liên tiếp.
- Người kiểm đối chiếu toàn bộ 130 dòng với bản tin gốc: đúng hết.
- Nạp: `raw.manual_etf_monthly` và `dw.fact_etf_flow_monthly` có 139 dòng; `dbt build --select "source:raw.manual_etf_monthly+"` PASS 8/8.

## 11. Hạn chế

- Vĩ mô: 16 ô IIP để trống như bảng ở mục 8, không nội suy.
- Nhà đầu tư cá nhân: chỉ có 10/2024–07/2025 và chuỗi gãy từ 05/05/2025 (mục 9).
- ETF: chỉ có 5 quỹ lớn từ 10/2024; các quỹ nhỏ (dưới vài chục tỷ mỗi tháng) chưa nhập. Máy chủ SSI không còn bản tin trước 10/2024. Với quỹ ngoại, SSI thường cập nhật trễ 1 phiên, nên mốc tháng của quỹ ngoại có thể lệch 1 phiên so với quỹ nội.