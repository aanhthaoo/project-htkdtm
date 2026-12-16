"""Đặc tả Superset (src/superset/spec.py) phải khớp tài liệu cho TV3 và các model dbt."""

import importlib.util
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
spec_file = ROOT / "src" / "superset" / "spec.py"
_spec = importlib.util.spec_from_file_location("superset_spec", spec_file)
spec = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(spec)

DOC = (ROOT / "docs" / "superset_dataset_metric.md").read_text(encoding="utf-8")
MODELS = ROOT / "src" / "dbt_dw" / "models" / "superset"


def test_moi_dataset_co_model_dbt_va_duoc_ghi_trong_tai_lieu():
    for ds in spec.DATASETS:
        assert (MODELS / f"{ds.table}.sql").exists(), ds.table
        assert f"### {ds.table}:" in DOC, f"Tài liệu thiếu dataset {ds.table}"


def test_moi_metric_duoc_ghi_trong_tai_lieu_va_khong_trung_ten_trong_dataset():
    for ds in spec.DATASETS:
        names = [m.name for m in ds.metrics]
        assert len(names) == len(set(names)), ds.table
        section = DOC.split(f"### {ds.table}:")[1].split("\n### ")[0]
        for name in names:
            assert f"`{name}`" in section, f"{ds.table}.{name} chưa có trong tài liệu"


def test_cot_thoi_gian_va_bieu_do_thu_hop_le():
    for ds in spec.DATASETS:
        sql = (MODELS / f"{ds.table}.sql").read_text(encoding="utf-8")
        assert re.search(
            rf"\b{ds.main_dttm_col}\b", sql
        ), f"{ds.table} thiếu cột {ds.main_dttm_col}"
        assert ds.test_chart and ds.test_chart[0].startswith("[Thử]")


def test_bieu_do_dung_bang_ma_hop_le_va_dashboard_vi_mo_du_tu_ma():
    tables = {d.table for d in spec.DATASETS}
    names = [c.name for c in spec.CHARTS]
    assert len(names) == len(set(names))
    for c in spec.CHARTS:
        assert c.table in tables, c.name
        metrics = {m.name for m in spec.BY_TABLE[c.table].metrics}
        assert set(c.params.get("metrics", [])) <= metrics, c.name
        if c.viz == "table" and c.params.get("query_mode") == "raw":
            sql = (MODELS / f"{c.table}.sql").read_text(encoding="utf-8")
            for col in c.params["all_columns"]:
                assert re.search(rf"\b{col}\b", sql), f"{c.name}: thiếu cột {col}"
    macro = next(d for d in spec.DASHBOARDS if d.slug == "macro")
    # dashboard Vĩ mô dựng hoàn toàn bằng mã (không phụ thuộc zip)
    assert set(macro.chart_names) <= set(names)
    slugs = [d.slug for d in spec.DASHBOARDS]
    assert {
        "overview",
        "sector-rotation",
        "investors",
        "flow-sentiment",
        "forecast",
        "macro",
    } <= set(slugs)


def test_zip_dashboard_dung_uuid_ket_noi_co_dinh():
    """Zip chỉ nạp được khi uuid kết nối trong zip trùng uuid mà provision.py tạo."""
    import zipfile

    zips = sorted((ROOT / "src" / "superset" / "dashboards").glob("*.zip"))
    assert zips
    for z in zips:
        with zipfile.ZipFile(z) as f:
            dbs = [n for n in f.namelist() if "/databases/" in n]
            assert dbs, z.name
            for n in dbs:
                text = f.read(n).decode("utf-8")
                assert f"uuid: {spec.DATABASE_UUID}" in text, f"{z.name}: {n} lệch uuid kết nối"


def test_bo_loc_dung_chung_chi_ap_cho_bieu_do_co_cot():
    # biểu đồ 1, 2 dùng dataset 10 (có sàn, ngành, thời gian); biểu đồ 3 dùng dataset 20 (chỉ có ngành, không thời gian)
    cfg = spec.shared_filter_config(
        {1: 10, 2: 10, 3: 20},
        {10: {"exchange", "icb_l2_name_vi", "trade_date"}, 20: {"icb_l2_name_vi"}},
        {10: True, 20: False},
    )
    by_name = {f["name"]: f for f in cfg}
    assert set(by_name) == {
        "Thời gian",
        "Sàn",
        "Ngành",
    }  # không có cột nhóm NĐT, vốn hóa: bỏ bộ lọc
    assert by_name["Sàn"]["chartsInScope"] == [1, 2] and by_name["Sàn"]["scope"]["excluded"] == [3]
    assert by_name["Sàn"]["targets"] == [{"datasetId": 10, "column": {"name": "exchange"}}]
    assert (
        by_name["Ngành"]["chartsInScope"] == [1, 2, 3]
        and by_name["Ngành"]["scope"]["excluded"] == []
    )
    assert by_name["Thời gian"]["chartsInScope"] == [1, 2]


def test_bo_loc_dung_chung_khop_tai_lieu():
    doc = (ROOT / "docs" / "superset_dataset_metric.md").read_text(encoding="utf-8")
    for _fid, _name, _ftype, column in spec.SHARED_FILTERS:
        if column:
            assert f"`{column}`" in doc, column
