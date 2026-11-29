# n8n: workflow lõi

n8n chạy ở http://localhost:5678 (lần đầu mở sẽ yêu cầu tạo tài khoản chủ sở hữu). Workflow nằm ở `src/n8n/workflows/*.json`, **sinh từ `src/n8n/build_workflows.py`**; sửa script rồi chạy lại để các tệp luôn nhất quán (có test kiểm tra).

```bash
python src/n8n/build_workflows.py                                   # sinh lại JSON (từ thư mục nhom01-65httt/)
docker compose up -d n8n                                            # thư mục workflows được gắn vào container ở /workflows
MSYS_NO_PATHCONV=1 docker exec htkdtm_nhom01-n8n-1 n8n import:workflow --separate --input=/workflows
MSYS_NO_PATHCONV=1 docker exec htkdtm_nhom01-n8n-1 n8n update:workflow --id=etl-hourly --active=true   # lặp lại cho từng workflow cần bật
docker restart htkdtm_nhom01-n8n-1                                  # bắt buộc để kích hoạt có hiệu lực
```
(`MSYS_NO_PATHCONV=1` chỉ cần khi chạy lệnh trong Git Bash trên Windows.) Cũng có thể import bằng giao diện: Workflows → Import from file.

Workflow đọc biến môi trường của n8n (đặt trong `docker-compose.yml`, không ghi cứng): `ETL_RUNNER_URL`, `BACKEND_URL`, `SERVICE_KEY`.

| Workflow (id) | Kích hoạt | Việc làm | Mặc định |
|---------------|-----------|----------|----------|
| `etl-hourly` | Mỗi giờ + nút chạy thủ công | Gọi bộ chạy ETL job `rss`; nếu nguồn lỗi, ghi sự kiện lỗi vào `app.etl_runs` | bật |
| `etl-after-close` | 15h30 thứ Hai–thứ Sáu + nút chạy thủ công | Job `after_close`: cập nhật giá, khối ngoại, tự doanh, VN-Index, quốc tế, tin → `dbt run` → `dbt test` → kiểm tra chất lượng. Chờ và đọc trạng thái mỗi 60 giây; lỗi thì ghi nhật ký | bật |
| `etl-rerun-webhook` | `POST /webhook/etl-run` body `{"job": "..."}` | Chạy lại thủ công một job; lỗi thì ghi nhật ký và trả 502 | bật |
| `alert-dispatch-sample` | `POST /webhook/alert-dispatch` | **Mẫu cho TV5:** lấy người đăng ký cảnh báo và đếm số người nhận khi chạy thử. Nút Send Email (SMTP) tắt sẵn. | tắt |
| `alert-triggers-after-close` | Workflow con của `etl-after-close` sau khi job thành công | Lấy điều kiện theo ngày bắt đầu ETL (giờ Việt Nam), tra người nhận cho đảo chiều dòng tiền và tin tiêu cực, bỏ qua điều kiện có danh sách người nhận rỗng. | gọi từ workflow cha |
| `weekly-digest-after-close` | Workflow con của `etl-after-close` khi job bắt đầu vào thứ Sáu (giờ Việt Nam) và thành công | Lấy nội dung, tra người nhận và soạn email bản tin tuần theo từng đối tượng đăng ký. Nút SMTP tắt sẵn. | gọi từ workflow cha |
| `etl-failure-notification` | Workflow con được gọi sau bước ghi nhật ký lỗi ở ba workflow ETL | Soạn email cho quản trị viên với tên job, giai đoạn, mã lần chạy và mã nhật ký lỗi nếu có. | nút SMTP tắt sẵn |

Tin tức: job `news` (làm sạch toàn bộ tin, 30–40 phút) **không** nằm trong `after_close`; chạy riêng (ví dụ ban đêm) bằng webhook hoặc thêm workflow lịch riêng.

Import `alert-triggers-after-close` và `weekly-digest-after-close` cùng `etl-after-close` để n8n tìm được workflow con theo ID. Cả hai luồng dùng `GET /api/internal/alerts/triggers` của TV2. Bản tin gọi thêm `GET /api/internal/digest` theo mã cổ phiếu hoặc mã ngành, sau đó tra người nhận qua `POST /api/internal/alerts/dispatch`. Các workflow con chạy riêng với lần ETL.

Các nút **Gửi email đảo chiều dòng tiền** và **Gửi email tin tiêu cực** lấy mã đối tượng, ngày tín hiệu và lý do từ kết quả TV2. Email tin tiêu cực giải thích rằng cảm xúc phản ánh tin trong phiên. Cả hai nút tắt mặc định. Dùng cấu hình SMTP bên dưới để thử với người nhận thử.

### Dữ liệu dùng để thử bản tin cuối tuần

Mẫu email đang được kiểm thử với định dạng phản hồi dự kiến của `GET /api/internal/digest`. Xác nhận các trường với TV2 trước khi bật nút **Gửi email bản tin**.

| Trường | Kiểu và nội dung |
|---|---|
| `top_sectors` | Mảng chuỗi tóm tắt các ngành nổi bật |
| `forecast`, `recommendations` | Mảng chuỗi tóm tắt dự báo tuần tới và khuyến nghị nổi bật |
| `forecast_baseline`, `recommendations_baseline` | Chuỗi mô tả mô hình cơ sở của từng phần. Mẫu email chỉ hiển thị kết quả mô hình khi có mô tả đối chiếu tương ứng. |
| `highlights` | Mảng tin gồm `title`, `source` và `url`. Mẫu email chỉ lấy các trường này. |

### Cấu hình SMTP cho bản thử

1. Đặt `SMTP_FROM_EMAIL` thành địa chỉ gửi mà máy chủ SMTP cho phép và `APP_PUBLIC_URL` thành URL của website trong `.env`. Chạy `docker compose up -d n8n` để nạp biến môi trường.
2. Tạo credential **SMTP** trong n8n bằng thông tin máy chủ và tài khoản thử. Chọn credential đó tại nút **Gửi email SMTP** sau khi import workflow.
3. Bật nút gửi email trong môi trường thử có danh sách người nhận thử. Khi nút tắt, trường `dispatched` là số người nhận đi qua workflow.

Import `etl-failure-notification` cùng ba workflow ETL. Workflow con nhận `job`, `stage` (`start` hoặc `run`) và các mã `run_id`, `event_id` nếu có. Webhook chạy lại trả HTTP 502 sau bước ghi nhật ký và trước khi gọi workflow con. Đặt `ETL_ALERT_EMAIL_TO` trong `.env` cho người nhận thử và chọn credential SMTP ở nút **Gửi email lỗi ETL**. Email trỏ đến trang quản trị để xem chi tiết lỗi.

## Kiểm thử đã làm
- Chạy job `after_close` qua webhook: giá và khối ngoại mới (23/11 → 25/11) vào `raw` rồi `dw`; 4 bước (`daily` 40 giây, `dbt_run` 84 giây, `dbt_test` 17 giây, `quality` 8 giây) đều thành công.
- Kịch bản lỗi: gọi job không tồn tại, n8n ghi một dòng `failed` (trigger `n8n`) vào `app.etl_runs` và trả 502.
- Từ thư mục `nhom01-65httt/`, chạy `python -m pytest tests/unit/test_n8n_workflows_runner.py` để kiểm tra cấu trúc ba workflow gửi email, cấu hình HTTP nội bộ và đối chiếu toàn bộ JSON sinh lại trong thư mục tạm với các tệp đã lưu.
- Từ thư mục `nhom01-65httt/`, chạy `node --test tests/unit/test_n8n_alert_dispatch.cjs` để kiểm tra payload, truy vấn bản tin, nhánh người nhận và nội dung email với dữ liệu giả lập.

## Thêm workflow mới (TV5)
Thêm hàm sinh vào `build_workflows.py` (mẫu: `alert_sample`), đăng ký trong `main()`, thêm id vào bảng trên và test `test_co_du_workflow`. Hoặc dựng trong giao diện n8n, xuất JSON vào thư mục `workflows/`.
