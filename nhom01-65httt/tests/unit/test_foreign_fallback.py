"""Khối ngoại: không để phiên VNDirect thiếu ghi đè phiên đủ, và nguồn dự phòng Vietcap iQ."""

from datetime import date
from pathlib import Path

from ingestion.sources import vietcap_foreign, vndirect

ROOT = Path(__file__).resolve().parents[2]


def foreign_row(code: str, day: str, buy: float, sell: float) -> tuple:
    cols = vndirect.columns(vndirect.SPECS["foreign"])
    values = dict.fromkeys(cols)
    values.update(code=code, trade_date=day, type="STOCK", buy_val=buy, sell_val=sell)
    return tuple(values[c] for c in cols)


def test_vi_tri_cot_mua_ban_dung_voi_columns():
    cols = vndirect.columns(vndirect.SPECS["foreign"])
    assert cols[1] == "trade_date" and cols[4] == "buy_val" and cols[5] == "sell_val"


def test_phien_toan_so_0_la_phien_yeu():
    rows = [foreign_row(f"M{i}", "2026-11-23", 0, 0) for i in range(5)]
    rows += [foreign_row(f"M{i}", "2026-11-25", 1e9, 0) for i in range(5)]
    assert vndirect.weak_foreign_days(rows, min_active=3) == ["2026-11-23"]


class FakeConn:
    def __init__(self, complete_days: list[str]):
        self.complete_days = complete_days
        self.params = None

    def execute(self, sql, params):
        self.params = params
        weak = params[0]
        return type("R", (), {"fetchall": lambda _s: [(d,) for d in self.complete_days if d in weak]})()


def test_khong_ghi_de_phien_da_du_bang_phien_so_0():
    rows = [foreign_row(f"M{i}", "2026-11-23", 0, 0) for i in range(5)]
    rows += [foreign_row(f"M{i}", "2026-11-25", 1e9, 0) for i in range(5)]
    kept, protected = vndirect.protect_complete_days(FakeConn(["2026-11-23"]), rows, 3)
    assert protected == ["2026-11-23"]
    assert {r[1] for r in kept} == {"2026-11-25"}


def test_phien_yeu_chua_co_trong_raw_van_duoc_nap():
    """Phiên mới (VNDirect cập nhật trễ) chưa có bản đủ thì vẫn nạp, để lần sau ghi đè bằng số đủ."""
    rows = [foreign_row(f"M{i}", "2026-12-12", 0, 0) for i in range(5)]
    kept, protected = vndirect.protect_complete_days(FakeConn([]), rows, 3)
    assert protected == [] and kept == rows


def test_vietcap_parse_row_lay_tong_gom_thoa_thuan():
    """Phải lấy Total (khớp lệnh + thỏa thuận) để cùng định nghĩa với VNDirect, không lấy Matched."""
    api = {
        "tradingDate": "2026-11-25T00:00:00",
        "foreignBuyValueMatched": 96e9, "foreignBuyValueDeal": 2297.3e9, "foreignBuyValueTotal": 2393.3e9,
        "foreignSellValueMatched": 96.2e9, "foreignSellValueDeal": 2297.3e9, "foreignSellValueTotal": 2393.5e9,
        "foreignBuyVolumeTotal": 1e6, "foreignSellVolumeTotal": 2e6,
        "foreignTotalRoom": 3.7e9, "foreignCurrentRoom": 3.5e9,
    }  # fmt: skip
    parsed = vietcap_foreign.parse_row("VIC", api)
    row = dict(zip(vietcap_foreign.COLUMNS, parsed, strict=True))
    assert row["trade_date"] == date(2026, 11, 25)
    assert row["buy_val"] == 2393.3e9 and row["sell_val"] == 2393.5e9  # đồng, gồm thỏa thuận
    assert row["buy_val_deal"] == 2297.3e9
    assert vietcap_foreign.active_on([parsed], date(2026, 11, 25)) == 1


def test_stg_chon_mot_nguon_moi_phien():
    """stg_flow_daily không trộn hai nguồn trong một phiên: mỗi nhánh lọc theo foreign_source."""
    sql = (ROOT / "src/dbt_dw/models/staging/stg_flow_daily.sql").read_text(encoding="utf-8")
    assert "q.foreign_source = 'vndirect'" in sql and "q.foreign_source = 'vietcap'" in sql
    quality = (ROOT / "src/dbt_dw/models/staging/stg_day_quality.sql").read_text(encoding="utf-8")
    assert quality.index("then 'vndirect'") < quality.index("then 'vietcap'")  # VNDirect ưu tiên
