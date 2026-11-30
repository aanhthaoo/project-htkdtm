# n8n: workflow lõi

n8n chạy ở http://localhost:5678 theo cấu hình mặc định. Tạo tài khoản chủ sở hữu khi mở lần đầu. Các tệp `src/n8n/workflows/*.json` được sinh từ `src/n8n/build_workflows.py`.

## Import và kích hoạt

Chạy từ thư mục `nhom01-65httt/` với `.env` của môi trường thử. Import theo lô giữ ID mà các nút **Execute Workflow** dùng để gọi workflow con. Nếu n8n đã có workflow cùng ID, import sẽ thay thế bản đó. [Tài liệu CLI n8n](https://docs.n8n.io/deploy/host-n8n/configure-n8n/use-the-command-line/#import-workflows-and-credentials)

```powershell
python src/n8n/build_workflows.py
docker compose up -d backend n8n
docker compose exec -T n8n n8n import:workflow --separate --input=/workflows
docker compose restart n8n
```

Nếu dùng Git Bash trên Windows, thêm tiền tố `MSYS_NO_PATHCONV=1` vào lệnh import để giữ đường dẫn `/workflows` trong container. Sau khi import, mở các nút **Execute Workflow** và kiểm tra chúng trỏ đúng workflow con.

Để thử webhook, dùng **Listen for test event** và gọi **Test URL** trên giao diện n8n. Khi cần bật lịch hoặc dùng URL `/webhook/`, bật riêng workflow cha tương ứng. Ví dụ sau dành cho webhook chạy lại ETL của n8n 1.76.1 trong Compose.

```powershell
docker compose exec -T n8n n8n update:workflow --id=etl-rerun-webhook --active=true
docker compose restart n8n
```

Hai workflow có lịch là `etl-hourly` và `etl-after-close`. Cả ba workflow gửi email được gọi từ workflow cha.

Workflow đọc biến môi trường của n8n (đặt trong `docker-compose.yml`, không ghi cứng): `ETL_RUNNER_URL`, `BACKEND_URL`, `SERVICE_KEY`.

| Workflow (id) | Kích hoạt | Việc làm | Cách chạy |
|---------------|-----------|----------|----------|
| `etl-hourly` | Mỗi giờ + nút chạy thủ công | Gọi bộ chạy ETL job `rss` và ghi sự kiện lỗi vào `app.etl_runs` khi nguồn lỗi | bật để chạy theo lịch |
| `etl-after-close` | 15h30 thứ Hai–thứ Sáu + nút chạy thủ công | Job `after_close` cập nhật giá, khối ngoại, tự doanh, VN-Index, quốc tế và tin, rồi chạy `dbt run`, `dbt test` và kiểm tra chất lượng. Workflow đọc trạng thái mỗi 60 giây và ghi nhật ký khi lỗi. | bật để chạy theo lịch |
| `etl-rerun-webhook` | `POST /webhook/etl-run` body `{"job": "..."}` | Chạy lại thủ công một job. Khi lỗi, ghi nhật ký và trả 502. | bật để dùng URL `/webhook/` |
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

## Cấu hình SMTP thử nghiệm

1. Trong `.env` của môi trường thử, đặt `SMTP_FROM_EMAIL` thành địa chỉ gửi được máy chủ thử cho phép, `APP_PUBLIC_URL` thành URL của website và `ETL_ALERT_EMAIL_TO` thành địa chỉ quản trị viên thử. Chạy `docker compose up -d n8n` để nạp lại biến.
2. Tạo credential **SMTP** trong n8n. Nhập máy chủ, cổng, chế độ mã hóa và thông tin đăng nhập theo máy chủ thử mà container n8n truy cập được. Lưu credential trong n8n. [Tài liệu credential SMTP](https://docs.n8n.io/integrations/builtin/credentials/send-email/)
3. Sau khi import, chọn credential đó ở các nút **Gửi email đảo chiều dòng tiền**, **Gửi email tin tiêu cực**, **Gửi email bản tin** và **Gửi email lỗi ETL**. Bật từng nút khi chạy thử với hộp thư nhận thử. Nếu import lại workflow, kiểm tra lại credential và trạng thái từng nút.

## Chạy thử ba luồng

Luồng cảnh báo và bản tin cần backend thử có API điều kiện, bản tin và danh sách người nhận thử. Nếu dùng backend giả lập, trỏ `BACKEND_URL` của n8n sang backend thử bằng tệp Compose override của môi trường đó. Các yêu cầu HTTP nội bộ gửi `X-Service-Key` từ `SERVICE_KEY`.

### Cảnh báo theo phiên và bản tin thứ Sáu

1. Trong n8n thử nghiệm, tạo workflow tạm gồm **Webhook** (POST, path `tv5-mail-check`, phản hồi ngay) → **Edit Fields** (chế độ JSON, dùng biểu thức `{{ $json.body }}`) → **Execute Workflow** (chọn workflow con cần thử theo ID). Chọn **Listen for test event** trước mỗi lần gọi. [Tài liệu webhook n8n](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.webhook/#webhook-urls)
2. Gửi ngày thứ Sáu tương ứng với dữ liệu thử. Thay cổng nếu `N8N_PORT` khác mặc định.

   ```powershell
   $payload = @{ started_at = '2026-11-27T15:30:00+07:00' } | ConvertTo-Json -Compress
   Invoke-RestMethod -Method Post -Uri 'http://localhost:5678/webhook-test/tv5-mail-check' -ContentType 'application/json' -Body $payload
   ```

3. Với `alert-triggers-after-close`, chuẩn bị `GET /api/internal/alerts/triggers` trả `{date, items}` có một mục `flow_reversal` và một mục `negative_news`. Mỗi mục có `alert_type`, `entity_type`, `entity_code`, `reason` và `facts`. Kiểm tra `POST /api/internal/alerts/dispatch` nhận đúng loại và mã. Dùng phản hồi `{count: 1, recipients: [{user_id, email, full_name}]}` với người nhận thử, sau đó thử lại với `{count: 0, recipients: []}` và xác nhận hộp thư thử không có thư mới cho mục đó.
4. Với `weekly-digest-after-close`, chuẩn bị một mục `weekly_digest` trong `items`. Kiểm tra `GET /api/internal/digest` nhận cùng mã và loại đối tượng mà `dispatch` nhận. Kiểm tra bản tin có nội dung, mô hình cơ sở, liên kết website và lưu ý đầu tư. Nếu thiếu mô hình cơ sở, phần kết quả tương ứng được ẩn.
5. Lần gọi trực tiếp ở trên kiểm tra workflow con. Để kiểm tra lịch, xem **Executions** của `etl-after-close` trên các lần chạy thử. Sau ETL thứ Sáu thành công, cả hai workflow con được gọi. Ngày làm việc khác chỉ gọi cảnh báo theo phiên. Khi ETL lỗi, kiểm tra luồng báo lỗi bên dưới.

### Báo lỗi ETL

1. Mở `etl-rerun-webhook`, chọn **Listen for test event**, rồi gửi JSON `{"job":"tv5-test-invalid-job"}` bằng POST tới Test URL `/webhook-test/etl-run`.
2. Xác nhận webhook trả **HTTP 502** và `app.etl_runs` có sự kiện `failed` với `trigger_type = 'n8n'`. Trong **Executions**, mở lần chạy con `etl-failure-notification` và đối chiếu `event_id` với ID sự kiện đã ghi.
3. Trong hộp thư thử, kiểm tra email có tên job, giai đoạn khởi động và liên kết `/admin`. Với lỗi thực thi của `after_close`, kiểm tra thêm `run_id` là mã lần chạy ban đầu và `event_id` là mã sự kiện lỗi.

Ghi kết quả của mỗi ca kèm ID lần chạy n8n, mã sự kiện ETL nếu có và số thư trong hộp thư thử.

## Kiểm thử

### Kết quả ETL lõi trước khi bổ sung ba workflow email

- Khi chạy job `after_close` qua webhook, giá và khối ngoại mới (23/11 → 25/11) vào `raw` rồi `dw`. Cả bốn bước đều thành công (`daily` 40 giây, `dbt_run` 84 giây, `dbt_test` 17 giây, `quality` 8 giây).
- Khi gọi job không tồn tại, n8n ghi một dòng `failed` (trigger `n8n`) vào `app.etl_runs` và trả 502.

### Kiểm thử ba workflow email

- Từ thư mục `nhom01-65httt/`, chạy `python -m pytest tests/unit/test_n8n_workflows_runner.py` để kiểm tra cấu trúc ba workflow gửi email, cấu hình HTTP nội bộ và đối chiếu toàn bộ JSON sinh lại trong thư mục tạm với các tệp đã lưu.
- Từ thư mục `nhom01-65httt/`, chạy `node --test tests/unit/test_n8n_alert_dispatch.cjs` để kiểm tra payload, truy vấn bản tin, nhánh người nhận và nội dung email với dữ liệu giả lập.
- Vòng nghiệm thu TV5 đã nạp 7 workflow vào n8n cục bộ. Webhook chạy lại với job thử không hợp lệ trả HTTP 502. Hai execution của lần thử có ID 1 và 2; webhook đã được tắt lại.
- Ngày 30/11/2026, webhook thử trả HTTP 200 và gọi cả ba workflow con trên n8n 1.76.1 với API giả lập. SMTP cục bộ nhận đúng 4 thư (đảo chiều, tin tiêu cực, bản tin tuần và lỗi ETL), còn điều kiện có danh sách người nhận rỗng gửi 0 thư. Khi có hai API nội bộ TV2, lặp lại trên stack tích hợp. Xem [nhật ký kiểm thử](../../docs/loi_kiem_thu.md).

## Thêm workflow mới (TV5)

Thêm hàm sinh vào `build_workflows.py` (mẫu: `alert_sample`), đăng ký trong `main()`, thêm id vào bảng trên và test `test_co_du_workflow`. Hoặc dựng trong giao diện n8n, xuất JSON vào thư mục `workflows/`.
