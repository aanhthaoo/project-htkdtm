# Bàn giao kiểm thử TV5 · Nguyễn Văn Quang

Vòng kiểm tra ngày 29–30/11/2026 trên nhánh Integration. Kho cục bộ có 1.839 mã, 2.487.026 dòng giá và 315.957 bài. Dữ liệu giá phủ từ 01/09/2020 đến 25/11/2026. Các số này lấy từ mục 2 của `python -m handover.check`.

| Phạm vi | Kết quả quan sát | Người tiếp nhận / điều kiện đóng |
|---|---|---|
| API tin tức, chuỗi vĩ mô và tương quan | Contract xuất từ FastAPI đã bổ sung kỳ tháng, ngày công bố và mô tả tương quan. Test so sánh bản xuất với API đạt. | TV5 bàn giao contract cho TV1 |
| Hồi quy độc lập dịch vụ | 202 pytest đạt, 121 smoke bị loại theo cấu hình mặc định. Vitest đạt 30/30; Node đạt 14/14 ca về dispatch và email. | TV5 |
| Tập kiểm định cảm xúc | 30/11: 390/390 dòng trống `label_human`. **12/12: đã gán đủ 390/390, 0 lỗi; đo trên 313 bài có điểm: accuracy 73,8%, F1 0,739, κ 0,607** (`ml_ket_qua.md` mục 4). | Còn: người thứ hai gán độc lập 100 bài đầu để đo độ nhất quán. |
| Cảnh báo theo phiên và bản tin tuần | 30/11: OpenAPI chưa có hai GET nội bộ `/api/internal/alerts/triggers` và `/api/internal/digest`. **12/12: cả hai đã có (digest do TV1 bổ sung), `dispatch` ghi `app.alert_log` để không gửi trùng; smoke test trên PostgreSQL đạt.** | TV5 chạy lại qua webhook, ghi ID execution và số thư trong hộp SMTP thử. |
| Giao diện điện thoại | Chrome ở 390 px hiển thị tiêu đề Tổng quan và Tin tức, không tràn ngang ở hai trang này. Khách mở Vĩ mô được chuyển tới Đăng nhập. | TV5 kiểm tra lại khi tích hợp các trang của nhóm. |
| Checklist trình duyệt toàn hệ thống | Cần xác nhận đăng ký, đăng xuất, hết hạn token, lọc dashboard nhúng, thêm/xóa mã, dự báo 19 ngành, thay đổi vai trò và nhật ký qua màn hình quản trị. | TV2–TV4 phụ trách trang tương ứng, TV5 tổng hợp theo [mục 5](kiem_thu_tu_dau.md). |

## Tái hiện

### Tương quan vĩ mô trên PostgreSQL

Ngày 30/11/2026, tài khoản nhà đầu tư demo gọi `GET /api/macro/correlation` qua frontend cục bộ, với `codes=DXY` và `against=foreign_net`. API dùng mức thay đổi phần trăm của DXY và dòng tiền ròng khối ngoại cùng ngày. Kết quả phụ thuộc phiên mới nhất trong kho.

| Cửa sổ (phiên) | HTTP | Hệ số Pearson |
|---:|---:|---:|
| 20 | 200 | 0,463177 |
| 60 | 200 | 0,228742 |
| 120 | 200 | 0,093828 |

[Ảnh bảng tương quan trên trang Vĩ mô, cửa sổ 60 phiên](kiem_thu/macro_postgresql.png)

### Workflow và kiểm tra bàn giao

Đã nạp 7 workflow vào n8n cục bộ. Gửi job `tv5-test-invalid-job` tới webhook trả HTTP 502 như dự kiến; n8n ghi execution 1 và 2 thành công. Webhook đã được tắt lại sau phép thử. SMTP tắt trong lần chạy này.

Trên stack đã khởi động, mục 1 của `handover.check` xác nhận 5 dịch vụ HTTP và PostgreSQL hoạt động. Mục 4 đạt 37 ca, mục 5 đạt 3 ca đối chiếu contract và mục 8 đạt 42 ca mẫu. Mục 7 chỉ xác nhận có tệp và hướng dẫn gán nhãn. Ở mục 6, kho mô hình có 21 ca đạt và 1 ca lỗi; 6 ca API mô hình đạt. TV1 tiếp nhận phần kho mô hình. Mục 3 ghi nhận Superset trả HTTP 400 khi tài khoản đọc thiếu quyền trên schema `dw`; đã áp lại quyền trong `src/database/init/02-schemas.sql` cho kho cục bộ.

Chạy `pytest -q` và `node --test tests/unit/test_n8n_alert_dispatch.cjs` từ thư mục nhóm; chạy `npm test` trong `src/frontend`. Từ `src`, chạy `python -m handover.check --frontend http://127.0.0.1:15173 --superset http://127.0.0.1:18088` trên cấu hình cục bộ này. Khi đọc kết quả, kiểm tra số ca thực chạy ở từng mục vì pytest có thể trả thành công khi tất cả ca đều bị bỏ qua.

## Tài liệu bàn giao

- TV1 nhận [quy trình kiểm định nhãn](huong_dan_gan_nhan_cam_xuc.md). Sau khi hai người hoàn tất, ghép lượt thứ hai theo mã bài rồi chạy `python -m ml.sentiment_check <tệp>.csv --json ket_qua.json` trong `src`.
- TV3 có thể nhúng `NewsHighlights` từ `src/frontend/src/components/NewsHighlights.jsx`.
- TV4 nhận [năm sơ đồ, mỗi sơ đồ có nguồn draw.io và ảnh SVG](so_do/) cùng [slide PDF 9 trang](slide_tv5.pdf) và [bản HTML để chỉnh sửa](slide_tv5.html). Insight trên slide lấy từ kết quả GĐ1 và chờ TV1 chốt bản cuối.
- TV5 dùng [kịch bản thử ba workflow](../src/n8n/README.md) để ghi kết quả gửi email sau khi có API và hộp thư thử.

## Kiểm tra bổ sung ngày 30/11/2026

- Công cụ `ml.sentiment_check` tính độ nhất quán trên các bài có nhãn của cả hai người. Ca hồi quy xác nhận đủ 390 nhãn lượt một và đúng 100 cặp nhãn đi vào phép đo. Tệp mẫu thực tế còn 0/390 nhãn người. Đã chuẩn bị tệp CSV cục bộ chứa đúng 100 bài đầu, đối chiếu bằng `sample_id`, để người thứ hai gán độc lập.
- Thao tác trên Chrome ở chiều rộng 390 px với phản hồi API giả lập. Tin tức hiển thị 5 bài cho khách. Khách mở Vĩ mô được chuyển tới Đăng nhập và trở lại trang Vĩ mô sau đăng nhập. Đã kiểm tra ngày công bố của chuỗi tháng, cửa sổ tương quan 120 phiên, lọc tin theo mã và ngành, giữ điều kiện khi phân trang và đăng xuất. Tin tức ở hai vai trò và Vĩ mô ở vai trò nhà đầu tư đều vừa màn hình. Vitest đạt 30/30, Node đạt 14/14 và bản dựng Vite thành công.
- `pytest -q` đạt 204 ca, 123 ca smoke nằm ngoài cấu hình mặc định.
- Đã chạy đủ 10 mục `handover.check`. Sau khi Superset khởi động xong, chạy lại mục 1 và 3. Cả 5 dịch vụ HTTP và PostgreSQL hoạt động, 14/14 ca Superset đạt. Các mục còn lại đều đạt, gồm 22 ca kho mô hình, 6 ca API mô hình và job `quality` số 4 thành công, ghi thêm 52 dòng `dq_log`. Mục 7 xác nhận tệp mẫu và hướng dẫn để người gán nhãn.
- Sau khi Docker lên, đã thử Tin tức và Vĩ mô trên Chrome ở 390 px với backend và PostgreSQL thật. Khách nhận 5 tin. Lọc mã `FPT` và ngành `9500` trả HTTP 200, có 5.496 bài và chuyển được sang trang 2 với bộ lọc giữ nguyên. API vĩ mô trả đủ 7 hệ số ở cửa sổ 120 phiên. Chuỗi tháng trả HTTP 200 với danh sách rỗng, chờ dữ liệu TV4. Đã xác nhận đăng xuất xóa token.
- Kiểm tra Chrome trên stack ghép nhóm: đăng ký được, mật khẩu 7 ký tự bị từ chối, token hết hạn trả `401 token_expired` và trình duyệt về Đăng nhập. Tìm được `VNM`, trang Dự báo hiển thị 19 ngành từ mô hình thật, dashboard Luân chuyển ngành tạo iframe Superset và trang Quản trị tải người dùng, lần chạy ETL và nhật ký chất lượng. Checklist còn phần đổi bộ lọc dashboard, thao tác danh sách theo dõi trên màn hình Cổ phiếu, chi tiết so mô hình cơ sở trên trang Dự báo và thao tác đổi vai trò trên màn hình Quản trị.
- Nạp bản sao ba workflow con vào n8n 1.76.1 trong container cô lập. Gọi `POST /webhook/tv5-mail-check` với mốc thứ Sáu `2026-11-27T15:30:00+07:00` trả HTTP 200 và chạy cả ba luồng. API nội bộ giả lập và SMTP cục bộ đã ghi nhận đúng 4 thư gồm đảo chiều dòng tiền, tin tiêu cực, bản tin tuần và báo lỗi ETL. Điều kiện có danh sách người nhận rỗng gửi 0 thư. Đã đối chiếu người nhận, liên kết website, mô hình cơ sở trong bản tin và mã nhật ký ETL. Cần hai API thật của TV2 để chạy lại trên stack ghép nhóm.

## Vòng kiểm tra ngày 12/12/2026 (TV1, nhánh `nhom01-65httt-anhthao-hoanthien`)

Stack dựng lại bằng `docker compose up -d --build backend frontend` (không `down -v`). Kho: 1.839 mã, 2.491.583 dòng giá (01/09/2020 đến 30/11/2026), 315.701 bài.

- `handover.check`: lần đầu 5/10 vì Superset chưa khởi động xong và mục 7 chỉ chấp nhận cột nhãn trống (đã sửa để chấp nhận tệp gán đủ, nhãn hợp lệ). Sau khi sửa và nạp dữ liệu: 8/10, còn mục 3 (do `ds_macro_monthly` trống, xem dưới; đã đạt 14/14 sau khi nạp) và mục 6 (xem dưới).
- `pytest -m "smoke or not smoke"`: 376 đạt, 2 lỗi. Một lỗi do chính vòng kiểm tra gây ra (lấy lại khối ngoại tháng 11 vào raw nhưng chưa chạy dbt nên job `quality` báo `reconcile_foreign_net` lệch); đã chạy `dbt run --select "source:raw.vnd_foreigns+"` và ca này đạt lại. Lỗi còn lại ghi ở dưới.
- **Superset không nạp được zip trên máy khác.** `provision.py` tạo kết nối `BI_DW` với uuid ngẫu nhiên, trong khi 5 zip trỏ tới uuid của máy đã xuất, nên `superset import-dashboards` báo `Must provide a password for the database`. Đã cố định uuid trong `spec.DATABASE_UUID`, thêm unit test chặn zip lệch uuid. Lần chạy đầu `provision.py` còn để lại dashboard rỗng chiếm slug `overview` làm hỏng bước nạp zip; đã sửa để kiểm tra đủ biểu đồ trước khi tạo. Sau sửa: nạp đủ 5 zip, `provision.py` lần 2 dựng đủ 6 dashboard và bật nhúng; đã xuất `macro.zip` và `forecast.zip` mới.
- **Số liệu nhập tay chưa được nạp trên máy này** (`raw.manual_*` trống, nên dashboard Vĩ mô và 3 view mới trống). Đã nạp đúng 3 tệp thật trong `docs/nhap_lieu/` (vĩ mô 26 dòng, ETF 9, cá nhân 3; `--dry-run` sạch trước), chạy dbt; 28 test dbt đạt. Số kỳ vẫn ít hơn kế hoạch (Bước 2).
- **Đã đóng 14/12/2026: `test_gia_tri_thuc_te_khop_du_lieu_dong_tien`.** Tuần 23/11/2026 có giá trị thực tế trong `fact_prediction` lệch với `fact_money_flow` ở cả 18 ngành (5 tuần trước khớp). Nguyên nhân: lần nạp ngày 30/11 ghi đè khối ngoại phiên 23/11 bằng số 0 (`stg_day_quality.n_foreign_active = 0`, nên phiên bị loại đúng quy tắc), phiên 24/11 nguồn không có. Lấy lại tháng 11 từ VNDirect ngày 12/12 vẫn nhận số 0 cho 23/11. Giá trị thực tế cũ được tính trước lần ghi đè. Đóng khi chạy lại `python -m ml.forecast` ở Bước 5. Cập nhật 14/12/2026: phiên 23/11 đã có khối ngoại từ Vietcap (278 mã, ròng −393,3 tỷ); bộ nạp VNDirect không còn ghi đè phiên đủ bằng số 0; cả 18 phiên VNDirect thiếu trong lịch sử đã được bù, `foreign_incomplete_days` = 0, `foreign_cross_source` lệch 0,12% (ngưỡng 1%), dbt test 163/163. 24/11/2026 không phải ngày giao dịch. Ca test này vẫn lỗi tới khi chạy lại `ml.forecast`, vì `fact_prediction` còn giữ giá trị thực tế cũ (−39,24 thay vì 79,566). Đã chạy lại `python -m ml.forecast` ngày 14/12/2026 (`model_key` 14, 3.838 dự báo): smoke test 144/144 đạt, `handover.check` 10/10.

## Kiểm thử n8n và chống gửi trùng ngày 14/12/2026 (TV1, mục 6.1-6.2)

Không dùng SMTP thử (MailHog) theo quyết định của nhóm: các nút gửi email trong workflow đều tắt sẵn, nên lần thử kiểm luồng đến bước soạn thư, không kiểm việc gửi thư thật. Lần gửi thư thật gần nhất là ngày 30/11 (mục trên).

- **Lỗi phát hiện: n8n trên hệ thống chính chỉ có 4/7 workflow.** Ba workflow con `alert-triggers-after-close`, `weekly-digest-after-close`, `etl-failure-notification` chưa được nạp, nên `etl-after-close` gọi chúng sẽ lỗi. Chưa gây hậu quả vì chưa có ai đăng ký cảnh báo. Đã sửa: `python src/n8n/build_workflows.py` rồi `n8n import:workflow --separate --input=/workflows`; bật lại đúng 3 workflow đang bật trước đó (`etl-after-close`, `etl-hourly`, `etl-rerun-webhook`), khởi động lại n8n. Lưu ý: lệnh import **tắt** mọi workflow được nạp, phải bật lại.
- **`etl-rerun-webhook`** (`POST /webhook/etl-run`, job không hợp lệ): trả HTTP 502 `etl_start_failed`; `app.etl_runs` có dòng `failed`, `trigger_type = 'n8n'`, kèm lý do; workflow con `etl-failure-notification` chạy thành công (nút email tắt).
- **`alert-triggers-after-close` và `weekly-digest-after-close`**: gọi qua một workflow tạm (Webhook → gán `started_at` = thứ Sáu 27/11 15h30 → hai workflow con), với một tài khoản thử đăng ký `flow_reversal` và `weekly_digest` cho ngành 1700. Cả hai chạy thành công, tra được đúng người nhận thử. Workflow tạm và đăng ký thử đã xóa sau khi thử.
- **Lỗi phát hiện và đã sửa: ngày chống gửi trùng lệch ngày tín hiệu.** Bước tra người nhận gọi `POST /api/internal/alerts/dispatch` không truyền `business_date`, nên backend ghi `app.alert_log` theo ngày gọi (14/12) dù điều kiện thuộc ngày 27/11. Chạy đúng lịch 15h30 thì hai ngày trùng nhau, nhưng chạy lại sau nửa đêm sẽ chống trùng sai ngày. Đã sửa `build_workflows.py`: truyền `business_date` lấy từ ngày của bước lấy điều kiện; cập nhật `test_n8n_alert_dispatch.cjs` (14/14 đạt). Chạy lại: `alert_log` ghi đúng 27/11.
- **6.2 Không gửi trùng** (gọi HTTP trên backend chính, ngày nghiệp vụ 30/11, 26 điều kiện kích hoạt): tài khoản thử đăng ký `flow_reversal` ngành 9500; `dispatch` lần 1 trả 1 người nhận, lần 2 trả 0 (bỏ qua 1); gọi không có khóa dịch vụ trả 401. Đăng ký thử đã xóa.

## Vòng kiểm tra cuối ngày 14/12/2026 (TV1, mục 5.5 và 6.4)

Sau khi huấn luyện lại mô hình, nhúng dashboard vĩ mô, thêm bộ lọc dùng chung và sửa n8n:
- `python dbt_dw/run.py test`: 163/163 đạt.
- `python -m handover.check`: 10/10 hạng mục đạt.
- `pytest -m "smoke or not smoke"`: 390 đạt, 0 lỗi.
- `npx vitest run` (frontend): 14 tệp, 51 test đạt. Lưu ý: máy có `node_modules` thiếu `recharts` làm 2 tệp test lỗi nạp; `npm ci` khắc phục.
- `node tests/unit/test_n8n_alert_dispatch.cjs`: 14/14 đạt.
- Lịch sử git của thư mục nhóm (mọi nhánh): không có `.env`, `data/`, gói dump hay tệp trên 5 MB; 11 giá trị bí mật trong `.env` không xuất hiện trong commit nào; `.env.example` chỉ có giá trị mẫu `change_me_...`.
- Chỉ `POST /ml/sentiment` còn có thể trả `stub: true` (khi backend không có thư viện học máy).

Chưa làm theo quyết định của nhóm: rà giao diện thủ công kèm ảnh chụp (6.3), tập demo.

## Thử gửi email qua hộp thư giả MailHog ngày 14/12/2026 (TV1)

Cách dựng (tạm thời, không sửa tệp nào trong kho mã):
- Container `mailhog/mailhog` gắn vào mạng `htkdtm_nhom01_default` (bí danh `mailhog`, SMTP 1025).
- Tạo lại n8n với `SMTP_FROM_EMAIL`, `ETL_ALERT_EMAIL_TO`, `APP_PUBLIC_URL` là địa chỉ `@example.com` và `http://localhost:5173`.
- Credential SMTP trỏ `mailhog:1025`. Gắn credential vào 4 nút Send Email và **bỏ cờ `disabled`**: `build_workflows.py` sinh nút email ở trạng thái tắt, phải bật khi cấu hình SMTP thật.
- Tài khoản thử `@example.com` đăng ký qua API: `flow_reversal` ngành 0500, `negative_news` và `weekly_digest` ngành 1700.

Kết quả (ngày nghiệp vụ thứ Sáu 11/12, gọi hai workflow con qua một webhook tạm):

| Workflow | Kết quả |
|---|---|
| `etl-failure-notification` (webhook chạy lại ETL với job không tồn tại) | Webhook trả 502; 1 thư tới địa chỉ quản trị: tên job, giai đoạn "Khởi động job", mã nhật ký lỗi, đường dẫn `/admin`, câu lưu ý. |
| `alert-triggers-after-close` | 2 thư: "Cảnh báo đảo chiều dòng tiền: 0500" (`reversal_up`) và "Cảnh báo tin tiêu cực: 1700" (−0,31, 12 bài), đúng ngày tín hiệu, có câu lưu ý. |
| `weekly-digest-after-close` | 1 thư "Bản tin cuối tuần – 1700 – 2026-12-11": ngành nổi bật, dự báo kèm mô hình cơ sở, khuyến nghị kèm kết quả backtest, 5 tin nổi bật (tiêu đề, nguồn, liên kết, không toàn văn), câu lưu ý. |
| Chạy lại lần 2 cùng ngày | Không có thư mới (tổng vẫn 4): chống gửi trùng qua `app.alert_log` hoạt động. |

Tiếng Việt có dấu hiển thị đúng ở tiêu đề và nội dung. Sau khi thử: xóa workflow tạm, credential, tài khoản thử; nạp lại 3 workflow từ kho mã (nút email tắt như cũ); tạo lại n8n không có biến email; gỡ MailHog.

Ghi nhận khi đọc nội dung thư, đã sửa ngày 15/12/2026:
- Lý do khuyến nghị bắt đầu bằng "Nên giảm tỷ trọng"/"Nên tăng tỷ trọng", gần với lời khuyên đầu tư mà R7 tránh. **Đã sửa** `ml/recommend.py` thành "Tín hiệu tăng/giảm tỷ trọng: ..." (test mới trong `test_recommend.py`), chạy lại khuyến nghị (`model_key` 18): 0 lý do còn chữ "Nên".
- Cảnh báo dùng mã ngành (`1700`) thay vì tên; lý do đảo chiều hiện nguyên `reversal_up`; điểm cảm xúc viết dấu chấm. **Đã sửa**: `GET /api/internal/alerts/triggers` thêm `entity_name` (tên ngành/mã tiếng Việt), lý do viết tiếng Việt ("khối ngoại vừa chuyển từ mua ròng sang bán ròng"), số kiểu Việt (-0,31); email cảnh báo và bản tin hiện "Tài nguyên cơ bản (1700)", thiếu tên thì chỉ hiện mã. Test: smoke `test_n8n_dieu_kien_canh_bao_co_ten_doi_tuong_va_ly_do_tieng_viet`, `test_n8n_alert_dispatch.cjs` 15/15.
- Dữ liệu dừng ở 30/11: lịch `after_close` 15h30 không chạy vì máy tắt, không phải lỗi mã. **Đã bù** các phiên 01–14/12 (`ingestion.cli daily --days 16`, chuỗi `after_close` qua webhook: 4/4 bước thành công). Khi bù phát hiện **yfinance 0.2.51 không còn lấy được dữ liệu Yahoo** (7 chuỗi quốc tế dừng ở 24/11, lệnh vẫn báo "không lỗi"): nâng lên 1.8.0, `yfinance_prices.load` báo lỗi khi cả 7 chuỗi rỗng (test mới); 7 chuỗi đã có đến 14/12. Chạy lại dự báo (`model_key` 17) và khuyến nghị (`model_key` 18), xem `ml_ket_qua.md` mục 2 và 5.
- Thử lại qua MailHog sau khi sửa: 3 thư (cảnh báo đảo chiều "Hóa chất (1300)", tin tiêu cực "Tài nguyên cơ bản (1700)", bản tin tuần) đúng nội dung; đã dọn như lần trước. Bản tin dựng lùi cho ngày 11/12 nhưng chạy ngày 15/12 nên lấy số liệu mới nhất (tuần 14/12, mới có phiên thứ Hai); chạy đúng lịch thứ Sáu thì không gặp.
- Chưa thử với máy chủ SMTP thật: cần credential thật trên n8n và địa chỉ thật, không đưa vào kho mã (R5).
