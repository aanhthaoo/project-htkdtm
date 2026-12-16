"""Vietcap iQ: giao dịch khối ngoại theo mã, nguồn dự phòng cho các phiên VNDirect trả thiếu.

VNDirect (nguồn chính) có 18 phiên từ 2023 khối ngoại bằng 0 hoặc chỉ vài chục mã, lấy lại vẫn vậy.
Vietcap iQ có số của các phiên này, tách khớp lệnh và thỏa thuận; tổng (Total) cùng định nghĩa với
VNDirect (gồm thỏa thuận). Đối chiếu 12/2026: 4 mã x 6 phiên trùng khớp VNDirect đến 0,1 tỷ đồng, kể cả
VIC 25/11/2026 có 4.594,6 tỷ thỏa thuận. CafeF đã được thử và loại vì chỉ có khớp lệnh.

Chỉ lấy quanh phiên thiếu (±WINDOW_DAYS ngày) để vừa bù, vừa có phiên trùng với VNDirect để đối chiếu
(etl/quality_checks.py). Mã được gọi: mã có giao dịch khối ngoại (theo VNDirect) trong
±SYMBOL_WINDOW_DAYS ngày quanh phiên thiếu. Giá trị bằng đồng, khối lượng bằng cổ phiếu.
"""

import logging
from datetime import date, datetime, timedelta

from ingestion import db
from ingestion.client import Client

log = logging.getLogger(__name__)

URL = (
    "https://iq.vietcap.com.vn/api/iq-insight-service/v1/company/{symbol}/price-history"
    "?timeFrame=ONE_DAY&fromDate={start:%Y%m%d}&toDate={end:%Y%m%d}&page=0&size=50"
)
SOURCE = "vietcap"
TASK = "foreign"
TABLE = "raw.vietcap_foreigns"
WINDOW_DAYS = 5
SYMBOL_WINDOW_DAYS = 15
COLUMNS = [
    "symbol", "trade_date", "buy_val", "sell_val", "buy_vol", "sell_vol",
    "buy_val_deal", "sell_val_deal", "total_room", "current_room",
]  # fmt: skip
FIELDS = [
    "foreignBuyValueTotal", "foreignSellValueTotal", "foreignBuyVolumeTotal", "foreignSellVolumeTotal",
    "foreignBuyValueDeal", "foreignSellValueDeal", "foreignTotalRoom", "foreignCurrentRoom",
]  # fmt: skip

# Phiên có giao dịch giá nhưng VNDirect có ít hơn ngưỡng mã khối ngoại hoạt động
GAP_DAYS_SQL = """
WITH p AS (
    SELECT trade_date FROM raw.vnd_stock_prices GROUP BY 1 HAVING count(*) FILTER (WHERE nm_value > 0) > 0
),
f AS (
    SELECT trade_date, count(*) FILTER (WHERE buy_val + sell_val > 0) AS n
    FROM raw.vnd_foreigns GROUP BY 1
)
SELECT p.trade_date FROM p LEFT JOIN f USING (trade_date)
WHERE coalesce(f.n, 0) < %s
  AND p.trade_date < (SELECT max(trade_date) FROM raw.vnd_stock_prices)  -- phiên mới nhất có thể chỉ đang trễ
ORDER BY 1
"""
SYMBOLS_SQL = """
SELECT DISTINCT code FROM raw.vnd_foreigns
WHERE trade_date BETWEEN %s AND %s AND buy_val + sell_val > 0
ORDER BY 1
"""


def parse_row(symbol: str, item: dict) -> tuple:
    day = datetime.strptime(item["tradingDate"][:10], "%Y-%m-%d").date()
    return (symbol, day, *(item.get(f) for f in FIELDS))


def active_on(rows: list[tuple], day: date) -> int:
    """Số mã có mua + bán > 0 trong `day` (dòng theo thứ tự COLUMNS)."""
    return sum(1 for r in rows if r[1] == day and (r[2] or 0) + (r[3] or 0) > 0)


def gap_days(conn, min_active: int) -> list[date]:
    return [r[0] for r in conn.execute(GAP_DAYS_SQL, (min_active,)).fetchall()]


def load_gap_days(
    conn, client: Client, days: list[date] | None = None, force: bool = False
) -> dict[date, int]:
    """Lấy khối ngoại Vietcap quanh từng phiên thiếu. Trả {phiên: số mã hoạt động theo Vietcap}.

    Phiên đã lấy xong (nhật ký raw.ingestion_run) được bỏ qua trừ khi `force`.
    """
    from ingestion.quality import thresholds

    min_active = thresholds()["latest_day"]["min_stocks_with_foreign_activity"]
    days = days if days is not None else gap_days(conn, min_active)
    result: dict[date, int] = {}
    for day in days:
        key = day.isoformat()
        if not force and db.is_done(conn, SOURCE, TASK, key):
            continue
        db.mark_run(conn, SOURCE, TASK, key, "running")
        span = timedelta(days=SYMBOL_WINDOW_DAYS)
        symbols = [r[0] for r in conn.execute(SYMBOLS_SQL, (day - span, day + span)).fetchall()]
        start, end = day - timedelta(days=WINDOW_DAYS), day + timedelta(days=WINDOW_DAYS)
        rows: list[tuple] = []
        for i, symbol in enumerate(symbols, 1):
            payload = client.get_json(URL.format(symbol=symbol, start=start, end=end))
            items = (payload.get("data") or {}).get("content") or []
            rows.extend(parse_row(symbol, it) for it in items)
            if i % 100 == 0:
                log.info("vietcap foreign %s: %d/%d mã", key, i, len(symbols))
        n = db.copy_upsert(conn, TABLE, COLUMNS, rows, ["symbol", "trade_date"])
        active = active_on(rows, day)
        ok = active >= min_active
        db.mark_run(
            conn, SOURCE, TASK, key, "done" if ok else "failed", rows_loaded=n,
            error=None if ok else f"Vietcap cũng thiếu: {active} mã hoạt động < {min_active}",
        )  # fmt: skip
        result[day] = active
        log.info(
            "vietcap foreign %s: %d mã gọi, %d dòng, %d mã hoạt động trong phiên (%s)",
            key, len(symbols), n, active, "đủ" if ok else "VẪN THIẾU",
        )  # fmt: skip
    return result
