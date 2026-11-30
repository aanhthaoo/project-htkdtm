# Bàn giao kiểm thử TV5 · Nguyễn Văn Quang

Vòng kiểm tra ngày 29–30/11/2026 trên nhánh Integration. Kho cục bộ có 1.839 mã, 2.487.026 dòng giá và 315.957 bài. Dữ liệu giá phủ từ 01/09/2020 đến 25/11/2026. Các số này lấy từ mục 2 của `python -m handover.check`.

| Phạm vi | Kết quả quan sát | Người tiếp nhận / điều kiện đóng |
|---|---|---|
| API tin tức, chuỗi vĩ mô và tương quan | Contract xuất từ FastAPI đã bổ sung kỳ tháng, ngày công bố và mô tả tương quan. Test so sánh bản xuất với API đạt. | TV5 bàn giao contract cho TV1 |
| Hồi quy độc lập dịch vụ | 202 pytest đạt, 121 smoke bị loại theo cấu hình mặc định. Vitest đạt 30/30; Node đạt 14/14 ca về dispatch và email. | TV5 |
| Tập kiểm định cảm xúc | `python -m ml.sentiment_check --no-db` báo 390/390 dòng trống `label_human`. Chưa thể tính accuracy, F1, Cohen’s κ hay ma trận nhầm trên nhãn người. | Quang gán mù đủ 390 bài; người thứ hai gán độc lập 100 bài đầu. TV1 nhận tệp chuẩn và kết quả đo. |
| Cảnh báo theo phiên và bản tin tuần | Trên nhánh hiện tại, OpenAPI chưa có hai GET nội bộ `/api/internal/alerts/triggers` và `/api/internal/digest`. Các ca Node kiểm tra cả đầu vào rỗng và nội dung email. | TV2 cung cấp API; TV5 chạy lại qua webhook, ghi ID execution và số thư trong hộp SMTP thử. |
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
