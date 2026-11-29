# Số liệu nhập tay (số thật, có nguồn)

Ba tệp ở đây là số liệu thật do TV4 nhập; `../templates/` chỉ giữ tệp mẫu (có dòng "Mẫu minh họa") để test và hướng dẫn.

Kiểm tra từng tệp (không ghi cơ sở dữ liệu), chạy từ thư mục `src/`:

```bash
python -m ingestion.cli load-csv macro ingestion/manual_data/macro_monthly.csv --dry-run
python -m ingestion.cli load-csv etf ingestion/manual_data/etf_flows_monthly.csv --dry-run
python -m ingestion.cli load-csv individual ingestion/manual_data/individual_investors_weekly.csv --dry-run
```

Bỏ `--dry-run` để nạp thật. Quy tắc kiểm tra và cột bắt buộc: `../README.md`.
