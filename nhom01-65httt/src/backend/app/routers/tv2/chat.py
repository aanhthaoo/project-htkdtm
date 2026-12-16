"""Chatbot TV2: định tuyến truy vấn có danh sách cố định, không sinh SQL."""

from __future__ import annotations

import logging
import os
import re
import time
from datetime import date, timedelta
from typing import Any

import httpx
from fastapi import APIRouter
from pydantic import BaseModel, Field
from sqlalchemy import text

from app.core.deps import InvestorUser
from app.db import get_engine
from app.schemas.common import DISCLAIMER

logger = logging.getLogger(__name__)

router = APIRouter(tags=["TV2: Chatbot"])


class ChatSource(BaseModel):
    title: str
    url: str | None = None


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)


class ChatResponse(BaseModel):
    stub: bool = False
    answer: str
    sources: list[ChatSource]
    disclaimer: str = DISCLAIMER


_RATE: dict[int, list[float]] = {}


def _env_int(name: str, default: int) -> int:
    """Đọc số nguyên dương từ biến môi trường; rỗng hoặc sai thì dùng mặc định (compose có thể truyền chuỗi rỗng)."""
    try:
        value = int(os.environ.get(name, "").strip())
    except ValueError:
        return default
    return value if value > 0 else default


_LLM_CALLS: list[float] = []


def _llm_allowed() -> bool:
    """Giới hạn tổng số lần gọi LLM mỗi phút của cả hệ thống, để không chạm hạn mức của nhà cung cấp (429)."""
    now = time.monotonic()
    _LLM_CALLS[:] = [x for x in _LLM_CALLS if now - x < 60]
    if len(_LLM_CALLS) >= _env_int("CHAT_LLM_RATE_LIMIT_PER_MINUTE", 12):
        return False
    _LLM_CALLS.append(now)
    return True


def _rate_allowed(user_id: int) -> bool:
    now = time.monotonic()
    limit = _env_int("CHAT_RATE_LIMIT_PER_MINUTE", 20)
    window = [x for x in _RATE.get(user_id, []) if now - x < 60]
    if len(window) >= limit:
        _RATE[user_id] = window
        return False
    window.append(now)
    _RATE[user_id] = window
    return True


# Mã cổ phiếu trùng với từ thường gặp khi gõ không dấu (tin, top, usd...). Chỉ nhận các mã này khi người dùng viết HOA.
AMBIGUOUS_SYMBOLS = {"CAN", "CEO", "DAT", "GAS", "HOM", "LAI", "NHA", "TIN", "TOP", "TOT", "USD", "VIP"}


def _symbol_candidates(message: str) -> list[str]:
    """Các token có thể là mã cổ phiếu (chưa kiểm tra với kho). Không đổi cả câu sang chữ hoa."""
    found: list[str] = []
    for tok in re.findall(r"\b[A-Za-z]{2,6}[0-9]?\b", message):
        up = tok.upper()
        if tok != up and up in AMBIGUOUS_SYMBOLS:
            continue
        if up not in found:
            found.append(up)
    return found


def _valid_symbols(message: str) -> list[str]:
    candidates = _symbol_candidates(message)
    if not candidates:
        return []
    with get_engine().connect() as conn:
        rows = conn.execute(
            text("SELECT symbol FROM dw.dim_stock WHERE security_type = 'STOCK' AND symbol = ANY(:syms)"),
            {"syms": candidates},
        ).all()
    valid = {r.symbol for r in rows}
    return [c for c in candidates if c in valid]


def _stock_symbol(message: str) -> str | None:
    syms = _valid_symbols(message)
    return syms[0] if syms else None


def _two_stock_symbols(message: str) -> tuple[str, str] | None:
    syms = _valid_symbols(message)
    return (syms[0], syms[1]) if len(syms) >= 2 else None


INVESTOR_VI = {"FOREIGN": "khối ngoại", "PROP": "tự doanh", "OTHER_DOMESTIC": "trong nước khác"}

# Từ khóa nhận diện ngành ICB cấp 2 trong câu hỏi (mã ICB -> các cách gọi). Bỏ các từ quá chung như "chứng khoán", "công nghiệp".
SECTOR_ALIASES: dict[str, tuple[str, ...]] = {
    "0500": ("dầu khí", "dầu mỏ", "xăng dầu"),
    "1300": ("hóa chất", "hoá chất", "phân bón"),
    "1700": ("tài nguyên cơ bản", "tài nguyên", "thép", "kim loại", "khai khoáng"),
    "2300": ("xây dựng", "vật liệu", "xi măng"),
    "2700": ("hàng và dịch vụ công nghiệp", "dịch vụ công nghiệp", "logistics", "vận tải"),
    "3300": ("ô tô", "phụ tùng"),
    "3500": ("thực phẩm", "đồ uống", "thủy sản", "thuỷ sản"),
    "3700": ("hàng cá nhân", "gia dụng", "dệt may"),
    "4500": ("y tế", "dược"),
    "5300": ("bán lẻ",),
    "5500": ("truyền thông",),
    "5700": ("du lịch", "giải trí"),
    "6500": ("viễn thông",),
    "7500": ("điện nước", "điện, nước", "khí đốt"),
    "8300": ("ngân hàng",),
    "8500": ("bảo hiểm",),
    "8600": ("bất động sản", "địa ốc"),
    "8700": ("dịch vụ tài chính", "công ty chứng khoán"),
    "9500": ("công nghệ thông tin", "công nghệ", "phần mềm"),
}


SECTOR_NAMES = {
    "0500": "Dầu khí", "1300": "Hóa chất", "1700": "Tài nguyên cơ bản", "2300": "Xây dựng và vật liệu",
    "2700": "Hàng và dịch vụ công nghiệp", "3300": "Ô tô và phụ tùng", "3500": "Thực phẩm và đồ uống",
    "3700": "Hàng cá nhân và gia dụng", "4500": "Y tế", "5300": "Bán lẻ", "5500": "Truyền thông",
    "5700": "Du lịch và giải trí", "6500": "Viễn thông", "7500": "Điện, nước và khí đốt", "8300": "Ngân hàng",
    "8500": "Bảo hiểm", "8600": "Bất động sản", "8700": "Dịch vụ tài chính", "9500": "Công nghệ thông tin",
}


def _match_sector(message: str) -> str | None:
    """Mã ICB cấp 2 của ngành được nhắc trong câu (khớp từ nguyên vẹn, ưu tiên cách gọi dài nhất)."""
    m = message.lower()
    best: tuple[int, str] | None = None
    for code, aliases in SECTOR_ALIASES.items():
        for alias in aliases:
            if re.search(rf"(?<!\w){re.escape(alias)}(?!\w)", m) and (best is None or len(alias) > best[0]):
                best = (len(alias), code)
    return best[1] if best else None


# ---- Đọc con số trong câu hỏi: khoảng thời gian ("5 phiên", "2 tuần", "tuần trước") và số lượng ("top 10") ----
MAX_SESSIONS = 250
MAX_DAYS = 365
DEFAULT_DAYS = 30


def _parse_window(message: str) -> tuple[str, int] | None:
    """Khoảng thời gian người dùng yêu cầu: ("sessions", n) | ("days", n) | ("week", độ lệch tuần). None = mặc định."""
    m = message.lower()
    mt = re.search(r"(?<!\d)(\d{1,6})\s*(phiên|ngày|tuần|tháng|quý)(?!\w)", m)
    if mt:
        n, unit = int(mt.group(1)), mt.group(2)
        if n < 1:
            return None
        if unit == "phiên":
            return "sessions", min(n, MAX_SESSIONS)
        factor = {"ngày": 1, "tuần": 7, "tháng": 30, "quý": 90}[unit]
        return "days", min(n * factor, MAX_DAYS)
    if re.search(r"tuần\s+(trước|rồi|vừa rồi)", m):
        return "week", 1
    if re.search(r"tuần\s+(này|nay)", m):
        return "week", 0
    if re.search(r"tuần\s+qua", m):
        return "days", 7
    if re.search(r"(tháng|quý)\s+(qua|này|vừa rồi)", m):
        return "days", 90 if "quý" in m else 30
    if re.search(r"hôm nay|phiên\s+(gần nhất|vừa rồi|cuối|mới nhất)", m):
        return "sessions", 1
    return None


def _parse_count(message: str, default: int, maximum: int, nouns: str) -> int:
    """Số lượng kết quả ("top 10", "10 mã", "3 tin") bị chặn trong [1, maximum]."""
    m = message.lower()
    mt = re.search(r"top\s*(\d{1,3})(?!\d)", m) or re.search(rf"(?<!\d)(\d{{1,3}})\s*(?:{nouns})(?!\w)", m)
    if not mt:
        return default
    return max(1, min(int(mt.group(1)), maximum))


def _flow_bounds(conn, message: str) -> tuple[date, date, str] | None:
    """(từ ngày, đến ngày, mô tả) của cửa sổ dòng tiền theo câu hỏi; mặc định 30 ngày lịch gần nhất."""
    end = conn.execute(text("SELECT max(trade_date) FROM dw.ds_stock_flow_daily")).scalar()
    if end is None:
        return None
    kind, n = _parse_window(message) or ("days", DEFAULT_DAYS)
    if kind == "sessions":
        start = conn.execute(
            text("SELECT min(d) FROM (SELECT DISTINCT trade_date d FROM dw.ds_stock_flow_daily ORDER BY d DESC LIMIT :n) t"),
            {"n": n},
        ).scalar()
        return start, end, f"{n} phiên gần nhất ({start} đến {end})"
    if kind == "week":
        monday = end - timedelta(days=end.weekday() + 7 * n)
        stop = min(monday + timedelta(days=6), end)
        note = f", mới có dữ liệu đến {end}" if stop == end and end.weekday() < 4 else ""
        return monday, stop, f"tuần bắt đầu {monday}{note}"
    start = end - timedelta(days=n - 1)
    return start, end, f"{n} ngày gần nhất ({start} đến {end})"


def _stock_price(symbol: str) -> tuple[str, list[ChatSource], str]:
    with get_engine().connect() as conn:
        row = conn.execute(text("""
            SELECT d.name_vi, p.close_vnd, p.pct_change, p.trade_date
            FROM (SELECT d.symbol, d.name_vi, d.stock_key
                  FROM dw.dim_stock d WHERE d.security_type='STOCK' AND d.symbol=:s) d
            JOIN LATERAL (
                SELECT close_price AS close_vnd, pct_change, trade_date
                FROM dw.fact_daily_price p WHERE p.stock_key=d.stock_key AND p.has_trading
                ORDER BY trade_date DESC LIMIT 1
            ) p ON true
        """), {"s": symbol}).first()
    if not row:
        return f"Không tìm thấy dữ liệu cho mã {symbol} trong kho.", [], "stock_price"
    answer = f"{row.name_vi or symbol} chốt phiên gần nhất ngày {row.trade_date}: {float(row.close_vnd):,.0f} đồng, thay đổi {float(row.pct_change or 0):+.2f}%"
    return answer, [ChatSource(title="dw.fact_daily_price; dw.dim_stock")], "stock_price"


def _stock_flow(symbol: str, message: str = "") -> tuple[str, list[ChatSource], str]:
    with get_engine().connect() as conn:
        bounds = _flow_bounds(conn, message)
        rows = []
        if bounds:
            rows = conn.execute(text("""
                SELECT investor_type, sum(net_value_bn) AS net_bn
                FROM dw.ds_stock_flow_daily
                WHERE symbol=:s AND trade_date BETWEEN :a AND :b
                GROUP BY investor_type ORDER BY investor_type
            """), {"s": symbol, "a": bounds[0], "b": bounds[1]}).all()
    if not rows:
        return f"Không có dữ liệu dòng tiền của {symbol} trong khoảng {bounds[2] if bounds else 'yêu cầu'}.", [], "stock_flow"
    parts = [f"{INVESTOR_VI.get(r.investor_type, r.investor_type)}: {float(r.net_bn):+,.1f} tỷ đồng" for r in rows]
    return f"Dòng tiền ròng {symbol} tích lũy {bounds[2]}: " + "; ".join(parts), [ChatSource(title="dw.ds_stock_flow_daily")], "stock_flow"


def _top_net(sell: bool = False, message: str = "") -> tuple[str, list[ChatSource], str]:
    order = "ASC" if sell else "DESC"  # hằng số cố định, không lấy từ người dùng
    cmp = "<" if sell else ">"
    limit = _parse_count(message, 5, 20, "mã|cổ phiếu|cp")
    with get_engine().connect() as conn:
        bounds = _flow_bounds(conn, message) if _parse_window(message) else None
        if bounds is None:  # mặc định: phiên gần nhất
            start = end = conn.execute(text("SELECT max(trade_date) FROM dw.ds_stock_flow_daily")).scalar()
            label = f"phiên {end}"
        else:
            start, end, label = bounds
        rows = conn.execute(text(f"""
            SELECT symbol, sum(net_value_bn) AS net_bn
            FROM dw.ds_stock_flow_daily
            WHERE investor_type='FOREIGN' AND trade_date BETWEEN :a AND :b
            GROUP BY symbol HAVING sum(net_value_bn) {cmp} 0
            ORDER BY net_bn {order} LIMIT :n
        """), {"a": start, "b": end, "n": limit}).all()
    kind = "bán" if sell else "mua"
    if not rows:
        return f"Chưa có dữ liệu top mã khối ngoại {kind} ròng ({label}).", [], "top_net"
    answer = f"Top {len(rows)} mã khối ngoại {kind} ròng {label}: " + ", ".join(
        f"{r.symbol} ({float(r.net_bn):+,.1f} tỷ)" for r in rows
    )
    return answer, [ChatSource(title="dw.ds_stock_flow_daily")], "top_net"


def _sector_flow(message: str) -> tuple[str, list[ChatSource], str]:
    """Dòng tiền ròng THỰC TẾ của khối ngoại theo ngành (không phải dự báo)."""
    code = _match_sector(message)
    kind, n = _parse_window(message) or ("week", 0)
    # Dữ liệu theo tuần: quy mọi cách hỏi về độ lệch tuần (offset) hoặc số tuần gần nhất (n_weeks)
    offset = n if kind == "week" else 0
    n_weeks = 4 if kind == "week" else max(1, -(-n // 7) if kind == "days" else -(-n // 5))
    n_weeks = min(n_weeks, 26)
    with get_engine().connect() as conn:
        if code:
            rows = conn.execute(text("""
                SELECT week_start_date, icb_l2_name_vi, net_value_bn, n_days
                FROM dw.ds_sector_flow_weekly
                WHERE investor_type='FOREIGN' AND icb_l2_code=:c
                ORDER BY week_start_date DESC OFFSET :o LIMIT :n
            """), {"c": code, "o": offset if kind == "week" else 0, "n": 1 if kind == "week" and n == 1 else n_weeks}).all()
        else:
            rows = conn.execute(text("""
                WITH weeks AS (
                    SELECT DISTINCT week_start_date FROM dw.ds_sector_flow_weekly WHERE investor_type='FOREIGN'
                    ORDER BY week_start_date DESC OFFSET :o LIMIT :n
                )
                SELECT min(f.week_start_date) AS first_week, max(f.week_start_date) AS week_start_date,
                       f.icb_l2_name_vi, sum(f.net_value_bn) AS net_value_bn, sum(f.n_days) AS n_days,
                       count(DISTINCT f.week_start_date) AS n_weeks
                FROM dw.ds_sector_flow_weekly f JOIN weeks w USING (week_start_date)
                WHERE f.investor_type='FOREIGN'
                GROUP BY f.icb_l2_name_vi ORDER BY net_value_bn DESC
            """), {"o": offset, "n": 1 if kind == "week" else n_weeks}).all()
    source = [ChatSource(title="dw.ds_sector_flow_weekly")]
    if not rows:
        return "Chưa có dữ liệu dòng tiền khối ngoại theo ngành cho khoảng thời gian này.", [], "sector_flow"
    if code:
        parts = [f"tuần {r.week_start_date} ({int(r.n_days)} phiên): {float(r.net_value_bn):+,.1f} tỷ" for r in rows]
        return f"Khối ngoại ròng ngành {rows[0].icb_l2_name_vi}, {'tuần được hỏi' if kind == 'week' and n == 1 else 'các tuần gần nhất'}: " + "; ".join(parts), source, "sector_flow"
    first, last = rows[0].first_week, rows[0].week_start_date
    weeks_n = int(rows[0].n_weeks)
    days = max(int(r.n_days) for r in rows) if weeks_n == 1 else None
    if weeks_n == 1:
        head = f"Khối ngoại, tuần bắt đầu {last} ({'mới có ' if days and days < 5 else 'có '}{days} phiên): "
    else:
        head = f"Khối ngoại, {weeks_n} tuần gần nhất (từ tuần {first} đến tuần {last}): "
    buy = [r for r in rows if round(float(r.net_value_bn), 1) > 0][:5]  # +0.0 không tính là mua ròng
    sell = [r for r in reversed(rows) if round(float(r.net_value_bn), 1) < 0][:3]
    fmt = lambda r: f"{r.icb_l2_name_vi} ({float(r.net_value_bn):+,.1f} tỷ)"  # noqa: E731
    answer = head + "mua ròng nhiều nhất: " + (", ".join(fmt(r) for r in buy) or "không có ngành nào")
    answer += "; bán ròng nhiều nhất: " + (", ".join(fmt(r) for r in sell) or "không có ngành nào") + "."
    return answer, source, "sector_flow"


FORECAST_LATEST_SQL = "SELECT model_key FROM dw.dim_model WHERE task='forecast' ORDER BY trained_at DESC LIMIT 1"


FORECAST_ROWS_SQL = f"""
    WITH m AS ({FORECAST_LATEST_SQL})
    SELECT p.target_week_start_date_key AS k, s.icb_l2_code, s.icb_l2_name_vi, p.predicted_class, p.prob_inflow,
           p.predicted_net_value_bn, p.actual_net_value_bn, p.actual_class, p.made_at
    FROM dw.fact_prediction p JOIN m USING (model_key) JOIN dw.dim_sector s USING (sector_key)
    WHERE p.horizon_weeks = 1
    ORDER BY p.target_week_start_date_key
"""


def _key_to_date(k: int) -> date:
    return date(k // 10000, k // 100 % 100, k % 100)


def _date_to_key(d: date) -> int:
    return d.year * 10000 + d.month * 100 + d.day


def _way(cls: str | None) -> str:
    return "mua ròng" if cls == "INFLOW" else "bán ròng"


def _parse_forecast_week(message: str) -> tuple[str, date | None] | None:
    """Tuần dự báo người dùng hỏi: ("date", thứ Hai của tuần) | ("prev", None) | ("bad", None) nếu ngày không hợp lệ."""
    iso = re.search(r"(?<!\d)(\d{4})-(\d{1,2})-(\d{1,2})(?!\d)", message)
    vn = re.search(r"(?<!\d)(\d{1,2})/(\d{1,2})/(\d{4})(?!\d)", message)
    try:
        if iso:
            d = date(int(iso.group(1)), int(iso.group(2)), int(iso.group(3)))
        elif vn:
            d = date(int(vn.group(3)), int(vn.group(2)), int(vn.group(1)))
        else:
            d = None
    except ValueError:
        return "bad", None
    if d is not None:
        return "date", d - timedelta(days=d.weekday())
    if re.search(r"tuần\s+(trước|rồi|vừa rồi)", message.lower()):
        return "prev", None
    return None


def _load_forecast_data() -> tuple[list[Any], date | None, dict[date, int]]:
    with get_engine().connect() as conn:
        rows = conn.execute(text(FORECAST_ROWS_SQL)).all()
        latest = conn.execute(text("SELECT max(trade_date) FROM dw.ds_stock_flow_daily")).scalar()
        sessions: dict[date, int] = {}
        if latest:
            sessions = {
                r.wk: int(r.n)
                for r in conn.execute(
                    text("""
                        SELECT date_trunc('week', trade_date)::date AS wk, count(DISTINCT trade_date) AS n
                        FROM dw.ds_stock_flow_daily WHERE trade_date >= :d GROUP BY 1
                    """),
                    {"d": latest - timedelta(days=60)},
                ).all()
            }
    return rows, latest, sessions


def _forecast_answer(
    rows: list[Any], code: str | None, want: tuple[str, date | None] | None, latest: date | None, sessions: dict[date, int]
) -> tuple[str, bool]:
    """Trả (câu trả lời, có_dữ_liệu). Hàm thuần: không truy cập cơ sở dữ liệu."""
    if not rows:
        return "Chưa có dự báo tuần tới.", False
    by_week: dict[int, list[Any]] = {}
    for r in rows:
        by_week.setdefault(int(r.k), []).append(r)
    weeks = sorted(by_week)
    if want and want[0] == "bad":
        return "Không đọc được ngày trong câu hỏi. Hãy ghi dạng 2026-12-14 hoặc 14/12/2026.", False
    if want and want[0] == "date" and want[1] is not None:
        wk = _date_to_key(want[1])
        if wk not in by_week:
            return (
                f"Không có dự báo cho tuần bắt đầu {want[1]}. "
                f"Các tuần có dự báo: từ {_key_to_date(weeks[0])} đến {_key_to_date(weeks[-1])}.",
                False,
            )
    elif want and want[0] == "prev":
        wk = weeks[-2] if len(weeks) >= 2 else weeks[-1]
    else:
        wk = weeks[-1]
    wd = _key_to_date(wk)
    prev_key = _date_to_key(wd - timedelta(days=7))

    def complete(k: int) -> bool:
        # Tuần coi là đã kết thúc khi dữ liệu đã tới thứ Sáu của tuần đó
        return latest is not None and _key_to_date(k) + timedelta(days=4) <= latest

    n_sess = sessions.get(wd)
    partial_note = ""
    if not complete(wk):
        have = f"mới có {n_sess} phiên" if n_sess else "chưa đủ phiên"
        partial_note = f"Tuần này chưa kết thúc ({have}, dữ liệu đến {latest})."

    cur_rows = by_week[wk]
    if not code:
        n = len(cur_rows)
        inflow = sum(1 for r in cur_rows if r.predicted_class == "INFLOW")
        top = ", ".join(
            f"{r.icb_l2_name_vi} ({float(r.predicted_net_value_bn):+,.1f} tỷ)"
            for r in sorted(cur_rows, key=lambda r: -float(r.predicted_net_value_bn))[:3]
        )
        prev_rows = [r for r in by_week.get(prev_key, []) if r.actual_class]
        base_in = sum(1 for r in prev_rows if r.actual_class == "INFLOW")
        text_out = f"Dự báo tuần bắt đầu {wd}: nghiêng mua ròng ở {inflow}/{n} ngành; giá trị ròng dự báo cao nhất: {top}."
        if prev_rows:
            text_out += f" Mô hình cơ sở (lặp lại chiều của tuần trước) cho mua ròng ở {base_in}/{len(prev_rows)} ngành."
        if partial_note:
            text_out += " " + partial_note
        text_out += ' Hỏi theo ngành (ví dụ "dự báo ngành ngân hàng") để xem so sánh với mô hình cơ sở và thành tích.'
        return text_out, True

    cur = next((r for r in cur_rows if r.icb_l2_code == code), None)
    if cur is None:
        return f"Chưa có dự báo cho ngành này ở tuần bắt đầu {wd}.", False
    ranked = sorted(cur_rows, key=lambda r: -float(r.predicted_net_value_bn))
    rank = next(i for i, r in enumerate(ranked, start=1) if r.icb_l2_code == code)
    p, v = float(cur.prob_inflow), float(cur.predicted_net_value_bn)
    made = cur.made_at.date() if hasattr(cur.made_at, "date") else cur.made_at
    parts = [
        f"Dự báo của mô hình cho tuần bắt đầu {wd} (lập ngày {made}): khối ngoại {_way(cur.predicted_class)} ở ngành "
        f"{cur.icb_l2_name_vi}, xác suất mua ròng {p:.0%}, giá trị ròng dự báo {v:+,.1f} tỷ, xếp hạng {rank}/{len(cur_rows)} "
        "theo giá trị dự báo."
    ]
    dist = abs(p - 0.5) * 100
    if dist < 10:
        parts.append(f"Độ tin cậy thấp: xác suất chỉ cách ngưỡng ngẫu nhiên 50% khoảng {dist:.0f} điểm phần trăm.")
    elif dist < 25:
        parts.append(f"Độ tin cậy trung bình (xác suất cách ngưỡng 50% khoảng {dist:.0f} điểm phần trăm).")
    else:
        parts.append(f"Độ tin cậy tương đối cao (xác suất cách ngưỡng 50% khoảng {dist:.0f} điểm phần trăm).")
    if (cur.predicted_class == "INFLOW") != (v > 0):
        parts.append(
            f"Lưu ý: nhãn dự báo là {_way(cur.predicted_class)} nhưng giá trị ròng dự báo lại {'dương' if v > 0 else 'âm'} "
            f"({v:+,.1f} tỷ); hai đầu ra của mô hình ngược chiều nên cần thận trọng."
        )

    sec = sorted((r for rs in by_week.values() for r in rs if r.icb_l2_code == code), key=lambda r: int(r.k))
    sec_by_key = {int(r.k): r for r in sec}
    prev = sec_by_key.get(prev_key)
    if prev is not None and prev.actual_class:
        same = prev.actual_class == cur.predicted_class
        parts.append(
            f"Mô hình cơ sở \"tuần sau giống tuần này\": tuần {wd - timedelta(days=7)} thực tế {_way(prev.actual_class)} "
            f"({float(prev.actual_net_value_bn):+,.1f} tỷ) nên cơ sở dự báo {_way(prev.actual_class)}. "
            + ("Mô hình cho cùng kết luận với cơ sở nên chưa thêm thông tin." if same else "Mô hình khác cơ sở (đổi chiều so với tuần trước).")
        )
    else:
        parts.append("Chưa có dữ liệu tuần trước để lập mô hình cơ sở.")

    if cur.actual_class:
        act = float(cur.actual_net_value_bn)
        if complete(wk):
            hit = "đúng" if cur.actual_class == cur.predicted_class else "sai"
            parts.append(f"Thực tế của tuần đó: {act:+,.1f} tỷ ({_way(cur.actual_class)}), dự báo {hit}.")
        else:
            parts.append(f"{partial_note} Thực tế tạm thời {act:+,.1f} tỷ, chưa thể kết luận dự báo đúng hay sai.")
    elif partial_note:
        parts.append(partial_note)

    done = [r for r in sec if r.actual_class and complete(int(r.k))]
    if done:
        hits = sum(1 for r in done if r.predicted_class == r.actual_class)
        pairs = [(sec_by_key.get(_date_to_key(_key_to_date(int(r.k)) - timedelta(days=7))), r) for r in done]
        pairs = [(a, b) for a, b in pairs if a is not None and a.actual_class]
        base_txt = f" và mô hình cơ sở đúng {sum(1 for a, b in pairs if a.actual_class == b.actual_class) / len(pairs):.0%}" if pairs else ""
        parts.append(f"Thành tích của ngành này: mô hình đúng {hits / len(done):.0%}{base_txt} trên {len(done)} tuần đã kết thúc.")
        recent = [r for r in done if int(r.k) < wk][-3:]
        if recent:
            parts.append(
                "Các tuần gần nhất trước đó (dự báo → thực tế): "
                + "; ".join(
                    f"{_key_to_date(int(r.k))}: {_way(r.predicted_class)} → {_way(r.actual_class)} ({float(r.actual_net_value_bn):+,.0f} tỷ), "
                    f"{'đúng' if r.predicted_class == r.actual_class else 'sai'}"
                    for r in reversed(recent)
                )
                + "."
            )
    return " ".join(parts), True


def _prediction(message: str = "") -> tuple[str, list[ChatSource], str]:
    code = _match_sector(message)
    rows, latest, sessions = _load_forecast_data()
    answer, has_data = _forecast_answer(rows, code, _parse_forecast_week(message), latest, sessions)
    return answer, ([ChatSource(title="dw.fact_prediction; dw.dim_sector")] if has_data else []), "prediction"


def _accuracy() -> tuple[str, list[ChatSource], str]:
    # Cùng cách tính với /api/predictions/accuracy: chỉ mô hình dự báo mới nhất, kèm mô hình cơ sở.
    with get_engine().connect() as conn:
        row = conn.execute(text(f"""
            WITH m AS ({FORECAST_LATEST_SQL}),
                 r AS (SELECT p.predicted_class = p.actual_class AS hit, p.actual_class,
                              lag(p.actual_class) OVER (PARTITION BY p.sector_key ORDER BY p.target_week_start_date_key) AS prev
                       FROM dw.fact_prediction p JOIN m USING (model_key)
                       WHERE p.horizon_weeks=1 AND p.actual_class IS NOT NULL)
            SELECT avg(hit::int) AS acc, avg((prev = actual_class)::int) AS base, count(*) AS n FROM r
        """)).first()
    if not row or row.acc is None:
        return "Chưa có đủ dữ liệu độ chính xác đã kiểm chứng.", [], "accuracy"
    acc = float(row.acc)
    if row.base is None:
        return f"Độ chính xác chiều dòng tiền của mô hình: {acc:.1%}.", [ChatSource(title="dw.fact_prediction")], "accuracy"
    base = float(row.base)
    return (
        f"Độ chính xác chiều dòng tiền ({int(row.n):,} dự báo đã kiểm chứng): mô hình {acc:.1%}, "
        f"mô hình cơ sở \"tuần sau giống tuần này\" {base:.1%} (chênh {100 * (acc - base):+.1f} điểm phần trăm). "
        "Kết quả không chứng minh lợi suất vượt trội và không phải khuyến nghị đầu tư.",
        [ChatSource(title="dw.fact_prediction")],
        "accuracy",
    )


CONFIDENCE_VI = {"low": "thấp", "medium": "trung bình", "high": "cao"}


def _recommendation(message: str = "") -> tuple[str, list[ChatSource], str]:
    code = _match_sector(message)
    with get_engine().connect() as conn:
        rows = conn.execute(text("""
            WITH latest_model AS (
                SELECT model_key FROM dw.dim_model
                WHERE task = 'recommendation'
                ORDER BY trained_at DESC LIMIT 1
            ),
            latest_week AS (
                SELECT max(r.week_start_date_key) AS k
                FROM dw.fact_recommendation r
                JOIN latest_model m ON m.model_key = r.model_key
            )
            SELECT r.week_start_date_key AS k, s.icb_l2_code, s.icb_l2_name_vi, r.action, r.confidence, r.reason
            FROM dw.fact_recommendation r
            JOIN latest_model m ON m.model_key = r.model_key
            JOIN latest_week w ON w.k = r.week_start_date_key
            JOIN dw.dim_sector s USING (sector_key)
            ORDER BY r.score DESC, s.icb_l2_code
        """)).all()
    if code:
        rows = [r for r in rows if r.icb_l2_code == code]
    else:
        rows = rows[:5]
    if not rows:
        return "Chưa có khuyến nghị ngành mới nhất.", [], "recommendation"
    action_vi = {
        "increase": "tăng tỷ trọng",
        "decrease": "giảm tỷ trọng",
        "hold": "giữ tỷ trọng",
    }
    k = int(rows[0].k)
    week_str = date(k // 10000, k // 100 % 100, k % 100).isoformat()
    parts = [
        f"{r.icb_l2_name_vi}: {action_vi.get(r.action, r.action)} (mức {CONFIDENCE_VI.get(r.confidence, r.confidence)}, {str(r.reason).rstrip('. ')})"
        for r in rows
    ]
    scope = "" if code else " (top ngành theo điểm quy tắc)"
    answer = f"Khuyến nghị tuần {week_str}{scope}: " + "; ".join(parts) + ". Đây là tín hiệu theo quy tắc, không phải lời khuyên đầu tư."
    return answer, [ChatSource(title="dw.fact_recommendation; dw.dim_sector")], "recommendation"


def _news(symbol: str | None, sector: str | None = None, message: str = "") -> tuple[str, list[ChatSource], str]:
    params: dict[str, Any] = {"n": _parse_count(message, 5, 10, "tin|bài|bản tin")}
    if not symbol and sector:
        params["sector"] = sector
        # Ưu tiên bài có tên ngành ngay trong tiêu đề (in_title): bài chỉ nhắc ngành ở thân bài thường lạc đề.
        sql = """
            SELECT a.title, a.publisher, a.session_date, a.url
            FROM dw.dim_article a
            JOIN dw.bridge_article_entity b
              ON b.article_key = a.article_key AND b.entity_type = 'SECTOR' AND b.icb_l2_code = :sector
            WHERE a.is_market_related AND NOT a.is_duplicate AND a.session_date IS NOT NULL
            ORDER BY b.in_title DESC, a.session_date DESC, b.n_mentions DESC, a.article_key
            LIMIT :n
        """
    elif symbol:
        params["symbol"] = symbol
        sql = """
            SELECT a.title, a.publisher, a.session_date, a.url
            FROM dw.dim_article a
            WHERE a.is_market_related AND NOT a.is_duplicate AND a.session_date IS NOT NULL
              AND EXISTS (
                  SELECT 1 FROM dw.bridge_article_entity b
                  JOIN dw.dim_stock d USING (stock_key)
                  WHERE b.article_key = a.article_key AND b.entity_type = 'STOCK' AND d.symbol = :symbol
              )
            ORDER BY a.session_date DESC, a.published_at DESC NULLS LAST, a.article_key
            LIMIT :n
        """
    else:
        sql = """
            SELECT a.title, a.publisher, a.session_date, a.url
            FROM dw.dim_article a
            WHERE a.is_market_related AND NOT a.is_duplicate AND a.session_date IS NOT NULL
            ORDER BY a.session_date DESC, a.published_at DESC NULLS LAST, a.article_key
            LIMIT :n
        """
    with get_engine().connect() as conn:
        rows = conn.execute(text(sql), params).all()
    if not rows:
        return "Chưa có tin tức phù hợp.", [], "news"
    titles = "; ".join(f"{r.title} ({r.publisher}, {r.session_date})" for r in rows)
    sources = [ChatSource(title=f"{r.title} ({r.publisher})", url=r.url) for r in rows]
    if symbol:
        scope = f" về {symbol}"
    else:
        scope = f" về ngành {SECTOR_NAMES[sector]}" if sector in SECTOR_NAMES else ""
    return f"Tin mới nhất{scope}: " + titles, sources, "news"


def _cluster(symbol: str) -> tuple[str, list[ChatSource], str]:
    with get_engine().connect() as conn:
        row = conn.execute(text("SELECT cluster_label FROM dw.dim_stock WHERE symbol=:s"), {"s": symbol}).first()
    if not row:
        return f"Không tìm thấy mã {symbol}.", [], "cluster"
    return f"Nhãn cụm hiện tại của {symbol} là {row.cluster_label or 'chưa có'}; cụm mô tả hành vi dòng tiền, không phải tín hiệu giao dịch.", [ChatSource(title="dw.dim_stock.cluster_label")], "cluster"


def _market() -> tuple[str, list[ChatSource], str]:
    with get_engine().connect() as conn:
        row = conn.execute(text("""
            SELECT trade_date, vnindex_close, foreign_net_bn
            FROM dw.mv_market_daily_kpi
            WHERE trade_date=(SELECT max(trade_date) FROM dw.mv_market_daily_kpi)
        """)).first()
    if not row:
        return "Chưa có KPI thị trường mới nhất.", [], "market"
    return f"Phiên gần nhất {row.trade_date}: VN-Index {float(row.vnindex_close):,.2f}; khối ngoại ròng {float(row.foreign_net_bn or 0):+,.1f} tỷ đồng.", [ChatSource(title="dw.mv_market_daily_kpi")], "market"


def _compare_stocks(sym1: str, sym2: str, message: str = "") -> tuple[str, list[ChatSource], str]:
    with get_engine().connect() as conn:
        bounds = _flow_bounds(conn, message)
        rows = []
        if bounds:
            rows = conn.execute(
                text("""
                    SELECT symbol, investor_type, sum(net_value_bn) AS net_bn
                    FROM dw.ds_stock_flow_daily
                    WHERE symbol IN (:s1, :s2) AND trade_date BETWEEN :a AND :b
                    GROUP BY symbol, investor_type
                    ORDER BY symbol, investor_type
                """),
                {"s1": sym1, "s2": sym2, "a": bounds[0], "b": bounds[1]},
            ).all()
    if not rows:
        return f"Không có dữ liệu dòng tiền để so sánh {sym1} và {sym2} trong khoảng {bounds[2] if bounds else 'yêu cầu'}.", [], "compare_stocks"
    grouped: dict[str, list[str]] = {sym1: [], sym2: []}
    for r in rows:
        grouped.setdefault(r.symbol, []).append(f"{INVESTOR_VI.get(r.investor_type, r.investor_type)}: {float(r.net_bn):+,.1f} tỷ")
    parts = [f"{sym}: {', '.join(vals) if vals else 'chưa có dữ liệu'}" for sym, vals in grouped.items()]
    return (
        f"So sánh dòng tiền ròng {sym1} và {sym2}, {bounds[2]}: " + " | ".join(parts),
        [ChatSource(title="dw.ds_stock_flow_daily")],
        "compare_stocks",
    )


def _sector_sentiment(message: str) -> tuple[str, list[ChatSource], str]:
    code = _match_sector(message)
    kind, n = _parse_window(message) or ("days", 7)
    days = {"days": n, "sessions": -(-n * 7 // 5), "week": 7 * (n + 1)}[kind]
    days = max(1, min(days, MAX_DAYS))
    with get_engine().connect() as conn:
        rows = conn.execute(text("""
            SELECT s.icb_l2_name_vi,
                   avg(f.sentiment_score) AS avg_score,
                   count(*) AS article_count
            FROM dw.fact_news_sentiment f
            JOIN dw.dim_sector s ON s.icb_l2_code = f.entity_code AND s.sector_code = s.icb_l2_code || '_NA'
            WHERE f.entity_type = 'SECTOR'
              AND to_date(f.session_date_key::text, 'YYYYMMDD') >= (
                  SELECT max(to_date(session_date_key::text, 'YYYYMMDD')) FROM dw.fact_news_sentiment
              ) - CAST(:days AS integer) + 1
              AND (CAST(:code AS text) IS NULL OR s.icb_l2_code = :code)
            GROUP BY s.icb_l2_name_vi
            ORDER BY article_count DESC, avg_score DESC
            LIMIT 5
        """), {"code": code, "days": days}).all()
    if not rows:
        return f"Chưa có dữ liệu cảm xúc tin tức theo ngành trong {days} ngày gần nhất.", [], "sector_sentiment"
    parts = [
        f"{r.icb_l2_name_vi}: điểm TB {float(r.avg_score):+.2f} ({int(r.article_count)} bài)"
        for r in rows
    ]
    return (
        f"Cảm xúc tin tức theo ngành trong {days} ngày gần nhất (chỉ có ý nghĩa cùng phiên): " + "; ".join(parts),
        [ChatSource(title="dw.fact_news_sentiment; dw.dim_sector")],
        "sector_sentiment",
    )


def _usdvnd() -> tuple[str, list[ChatSource], str]:
    with get_engine().connect() as conn:
        row = conn.execute(text("""
            SELECT trade_date, value, pct_change_prev
            FROM dw.ds_macro_daily
            WHERE indicator_code = 'USDVND'
            ORDER BY trade_date DESC
            LIMIT 1
        """)).first()
    if not row:
        return "Chưa có dữ liệu tỷ giá USD/VND.", [], "usdvnd"
    chg = f"{float(row.pct_change_prev):+.2f}%" if row.pct_change_prev is not None else "—"
    return (
        f"Tỷ giá USD/VND phiên {row.trade_date}: {float(row.value):,.2f} (thay đổi {chg}).",
        [ChatSource(title="dw.ds_macro_daily")],
        "usdvnd",
    )


SIGNAL_EXPLANATIONS = {
    "forecast_inflow": "forecast_inflow: mô hình dự báo dòng tiền khối ngoại tuần tới nghiêng về mua ròng.",
    "forecast_outflow": "forecast_outflow: mô hình dự báo dòng tiền khối ngoại tuần tới nghiêng về bán ròng.",
    "reversal_up": "reversal_up: tín hiệu đảo chiều từ bán ròng sang mua ròng theo quy tắc khuyến nghị.",
    "reversal_down": "reversal_down: tín hiệu đảo chiều từ mua ròng sang bán ròng theo quy tắc khuyến nghị.",
    "sentiment_up": "sentiment_up: cảm xúc tin tức ngành tuần qua nghiêng tích cực.",
    "sentiment_down": "sentiment_down: cảm xúc tin tức ngành tuần qua nghiêng tiêu cực.",
    "positive_news_outflow": "positive_news_outflow (lệch pha): tin tức tích cực nhưng dòng tiền thực tế đang rút ra.",
    "negative_news_inflow": "negative_news_inflow (lệch pha): tin tức tiêu cực nhưng khối ngoại vẫn đang mua ròng.",
}


def _explain_signal(message: str) -> tuple[str, list[ChatSource], str]:
    m = message.lower()
    for code, desc in SIGNAL_EXPLANATIONS.items():
        if code in m:
            return (
                desc + " Lưu ý: tín hiệu dùng theo dõi dòng tiền, không phải khuyến nghị mua/bán.",
                [ChatSource(title="docs/ml_ket_qua.md (mục 5)")],
                "explain_signal",
            )
    if "lệch pha" in m or "mismatch" in m:
        return (
            "Lệch pha (mismatch) xảy ra khi cảm xúc tin tức ngược chiều dòng tiền (positive_news_outflow hoặc negative_news_inflow), cần theo dõi thận trọng.",
            [ChatSource(title="docs/ml_ket_qua.md (mục 5)")],
            "explain_signal",
        )
    if "đảo chiều" in m or "reversal" in m:
        return (
            "Tín hiệu đảo chiều (reversal_up / reversal_down) ghi nhận khi dự báo/dòng tiền chuyển hướng so với tuần trước đó.",
            [ChatSource(title="docs/ml_ket_qua.md (mục 5)")],
            "explain_signal",
        )
    return (
        "Các tín hiệu khuyến nghị gồm: dự báo dòng tiền (forecast_inflow/outflow), đảo chiều (reversal_up/down), "
        "cảm xúc (sentiment_up/down) và lệch pha (positive_news_outflow, negative_news_inflow). "
        "Ngưỡng được đặt cố định và không phải lời khuyên đầu tư.",
        [ChatSource(title="docs/ml_ket_qua.md (mục 5)")],
        "explain_signal",
    )


TERMS = {
    "khối ngoại": "Khối ngoại là nhóm nhà đầu tư nước ngoài. Dòng tiền ròng của khối ngoại là giá trị họ mua trừ giá trị họ bán.",
    "tự doanh": "Tự doanh là giao dịch của công ty chứng khoán cho tài khoản công ty, không phải khuyến nghị.",
    "mua ròng": "Mua ròng là giá trị mua lớn hơn giá trị bán trong kỳ; bán ròng là ngược lại.",
    "bán ròng": "Bán ròng là giá trị bán lớn hơn giá trị mua trong kỳ; mua ròng là ngược lại.",
    "tỷ trọng": "Tăng/giảm tỷ trọng là cách diễn đạt khuyến nghị; không phải lệnh mua/bán.",
    "cảm xúc": "Điểm cảm xúc là mức bài và chỉ có ý nghĩa cùng phiên; không suy ra chắc chắn giá tăng.",
    "mô hình cơ sở": "Mô hình cơ sở là cách dự báo đơn giản \"tuần sau giống tuần này\", dùng làm mốc so sánh cho mô hình.",
    "luân chuyển ngành": "Luân chuyển ngành là hiện tượng dòng tiền dịch chuyển giữa các nhóm ngành theo thời gian.",
}

DEFINITION_WORDS = ("là gì", "nghĩa là", "giải thích", "thuật ngữ", "định nghĩa", "khái niệm")
# Câu xin lời khuyên hoặc dự đoán giá cụ thể: hệ thống không trả lời (không phải tư vấn đầu tư).
ADVICE_WORDS = (
    "nên mua", "nên bán", "có nên", "mua đi", "bán đi", "ngày mai", "sẽ tăng", "sẽ giảm",
    "dự đoán giá", "tăng hay giảm", "bán hết", "mua hết", "all in", "đáng mua",
)
FLOW_WORDS = ("dòng tiền", "khối ngoại", "tự doanh", "mua ròng", "bán ròng", "hút tiền", "rút tiền", "gom", "xả")
PRICE_WORDS = ("giá", "đóng cửa", "chốt", "thị giá", "bao nhiêu", "mở cửa")


NEWS_FILLER = frozenset(
    "tin tức mới nhất gần đây thị trường chứng khoán hôm nay có gì về cho tôi xem các những thế nào ra sao nào đi bản".split()
)


def _is_generic_news_request(message: str) -> bool:
    """Câu hỏi tin chung chung ("tin mới nhất", "tin thị trường hôm nay"). Có thêm tên riêng (vd. "Hòa Phát") thì không
    phải tin chung: trả tin ngẫu nhiên không liên quan là sai, nên để LLM (nếu có) rút mã hoặc từ chối."""
    words = re.findall(r"\w+", message.lower())
    return all(w in NEWS_FILLER or w.isdigit() for w in words)


def _is_advice_request(message: str) -> bool:
    m = message.lower()
    return any(x in m for x in ADVICE_WORDS)


def _fallback(message: str) -> tuple[str, list[ChatSource], str] | None:
    m = message.lower()
    if _is_advice_request(m):
        return None
    syms = _valid_symbols(message)
    symbol = syms[0] if syms else None
    sector = _match_sector(m)
    has_flow = any(x in m for x in FLOW_WORDS)
    asks_definition = any(x in m for x in DEFINITION_WORDS)

    if len(syms) >= 2 and any(x in m for x in ("so sánh", "với", "hay", "giữa", "dòng tiền", "và")):
        return _compare_stocks(syms[0], syms[1], message)
    if any(x in m for x in ("usd/vnd", "usdvnd", "tỷ giá", "đô la")):
        return _usdvnd()
    if any(x in m for x in ("tín hiệu", "lệch pha", "mismatch", "reversal_up", "reversal_down", "positive_news_outflow", "negative_news_inflow", "đảo chiều")):
        return _explain_signal(message)
    if asks_definition or (len(m.split()) <= 3 and not symbol and not sector):
        # Chỉ trả định nghĩa khi người dùng hỏi thuật ngữ, hoặc câu rất ngắn chỉ gồm thuật ngữ đó.
        for term, answer in TERMS.items():
            if term in m:
                return answer, [ChatSource(title="Từ điển thuật ngữ hệ thống")], "term"
    if not symbol and any(x in m for x in ("cảm xúc", "tâm lý", "tích cực", "tiêu cực")) and (sector or "ngành" in m):
        return _sector_sentiment(message)

    if symbol:
        if has_flow:
            return _stock_flow(symbol, message)
        if any(x in m for x in PRICE_WORDS) or "phiên" in m:
            return _stock_price(symbol)
        if re.search(r"(?<!\w)tin(?!\w)", m):
            return _news(symbol, None, message)
        if any(x in m for x in ("cụm", "nhãn")):
            return _cluster(symbol)
        return None

    if any(x in m for x in ("độ chính xác", "chính xác", "dự báo đúng", "đúng bao nhiêu", "đúng được bao nhiêu", "tỷ lệ đúng", "mô hình cơ sở", "so với cơ sở")):
        return _accuracy()
    if "dự báo" in m or "tuần tới" in m or "tuần sau" in m:
        return _prediction(message)
    if any(x in m for x in ("khuyến nghị", "tăng tỷ trọng", "giảm tỷ trọng")):
        return _recommendation(message)
    if has_flow and ("ngành" in m or sector):
        return _sector_flow(message)
    asks_top_stocks = any(x in m for x in ("mã nào", "cổ phiếu nào", "mã cổ phiếu", "mua ròng nhất", "bán ròng nhất")) or bool(
        re.search(r"top\s*\d*\s*(mã|cổ phiếu|cp)(?!\w)|(?<!\d)\d{1,3}\s*(mã|cổ phiếu)\s+(khối|có|được|bị)", m)
    )
    if has_flow and asks_top_stocks:
        return _top_net(sell=any(x in m for x in ("bán ròng", "xả", "bán nhiều")) and "mua ròng" not in m, message=message)
    if any(x in m for x in ("vn-index", "vnindex", "phiên gần nhất", "thị trường")):
        return _market()
    if (re.search(r"(?<!\w)tin(?!\w)", m) or "tin tức" in m) and (sector or _is_generic_news_request(m)):
        return _news(None, sector, message)
    return None


def _clean_llm_symbol(value: Any) -> str:
    """Mã do LLM trả về: chỉ nhận chuỗi chữ-số 2 đến 10 ký tự (đã tham số hóa khi truy vấn, đây là lớp chặn thêm)."""
    sym = value.strip().upper() if isinstance(value, str) else ""
    return sym if re.fullmatch(r"[A-Z0-9]{2,10}", sym) else ""


def _parse_llm_json(content: str) -> Any:
    """LLM hay bọc JSON trong ```json ... ```: bóc lớp bọc trước khi đọc."""
    import json

    body = content.strip()
    fence = re.match(r"^```(?:json)?\s*(.*?)\s*```$", body, re.S)
    return json.loads(fence.group(1) if fence else body)


def _llm_route(message: str) -> tuple[str, dict[str, Any]] | None:
    api_key = os.environ.get("CHAT_LLM_API_KEY")
    endpoint = os.environ.get("CHAT_LLM_URL")
    model = os.environ.get("CHAT_LLM_MODEL") or "gpt-4o-mini"
    if not api_key or not endpoint or not _llm_allowed():
        return None
    query_names = [
        "stock_price", "stock_flow", "compare_stocks", "top_net", "sector_flow",
        "sector_sentiment", "prediction", "recommendation", "explain_signal",
        "news", "cluster", "market", "usdvnd", "accuracy", "term",
    ]
    prompt = (
        "Chỉ trả JSON hợp lệ với query và params. Không sinh SQL. "
        f"query thuộc: {query_names}. params có thể chứa symbol. Câu hỏi: {message[:1000]}"
    )
    try:
        r = httpx.post(endpoint, headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}, json={"model": model, "messages": [{"role": "user", "content": prompt}], "temperature": 0}, timeout=8)
        r.raise_for_status()
        content = r.json()["choices"][0]["message"]["content"]
        data = _parse_llm_json(content)
        if not isinstance(data, dict) or data.get("query") not in query_names:
            return None
        params = data.get("params")
        return data["query"], params if isinstance(params, dict) else {}
    except Exception:
        return None


def _run_llm_query(query_name: str, params: dict[str, Any], message: str) -> tuple[str, list[ChatSource], str] | None:
    """Thực thi truy vấn có sẵn mà LLM đã chọn. Mọi tham số lấy từ câu hỏi hoặc đã lọc; LLM không sinh SQL."""
    symbol = _clean_llm_symbol(params.get("symbol")) or _stock_symbol(message) or ""
    if query_name == "stock_price" and symbol:
        return _stock_price(symbol)
    if query_name == "stock_flow" and symbol:
        return _stock_flow(symbol, message)
    if query_name == "compare_stocks":
        pair = _two_stock_symbols(message)
        return _compare_stocks(pair[0], pair[1], message) if pair else None
    if query_name == "top_net":
        m_low = message.lower()
        sell = any(x in m_low for x in ("bán ròng", "xả", "bán nhiều")) and "mua ròng" not in m_low
        return _top_net(sell=sell, message=message)
    if query_name == "sector_flow":
        return _sector_flow(message)
    if query_name == "sector_sentiment":
        return _sector_sentiment(message)
    if query_name == "prediction":
        return _prediction(message)
    if query_name == "recommendation":
        return _recommendation(message)
    if query_name == "explain_signal":
        return _explain_signal(message)
    if query_name == "accuracy":
        return _accuracy()
    if query_name == "news":
        return _news(symbol or None, _match_sector(message), message)
    if query_name == "cluster" and symbol:
        return _cluster(symbol)
    if query_name == "market":
        return _market()
    if query_name == "usdvnd":
        return _usdvnd()
    if query_name == "term":
        answer = next((v for k, v in TERMS.items() if k in message.lower()), "Thuật ngữ không thuộc từ điển cố định.")
        return answer, [ChatSource(title="Từ điển thuật ngữ hệ thống")], "term"
    return None


@router.post("/api/chat", response_model=ChatResponse)
def chat(body: ChatRequest, user: InvestorUser):
    # Thứ tự trả lời: (1) bộ định tuyến từ khóa; (2) chỉ khi (1) không trả lời được hoặc trả về "không có dữ liệu"
    # thì mới hỏi LLM chọn truy vấn khác. Câu xin lời khuyên không bao giờ được chuyển cho LLM.
    # (Không dùng docstring: nó sẽ lọt vào docs/openapi.json và làm đổi hợp đồng API.)
    start = time.monotonic()
    if not _rate_allowed(user.id):
        return ChatResponse(answer="Bạn đã hỏi quá giới hạn trong một phút. Vui lòng thử lại sau.", sources=[], stub=False)

    advice = _is_advice_request(body.message)
    try:
        routed = _fallback(body.message)
    except Exception:
        logger.exception("chat: bộ định tuyến từ khóa lỗi")
        routed = None
    answer: str | None = None
    sources: list[ChatSource] = []
    query_name: str | None = None
    if routed:
        answer, sources, query_name = routed

    # Lý do được phép gọi LLM: (a) không định tuyến được; (b) có định tuyến nhưng kết quả rỗng (không có nguồn dữ liệu)
    reason = "không định tuyến được" if routed is None else ("kết quả rỗng" if not routed[1] else None)
    if reason and not advice:
        llm = _llm_route(body.message)
        if llm:
            llm_name, params = llm
            try:
                llm_result = _run_llm_query(llm_name, params, body.message)
            except Exception:
                logger.exception("chat: truy vấn do LLM chọn bị lỗi")
                llm_result = None
            # Chỉ nhận kết quả LLM khi nó thật sự tốt hơn: có nguồn dữ liệu, hoặc fallback không có gì để trả
            if llm_result and (llm_result[1] or routed is None):
                answer, sources, query_name = llm_result
                logger.info("chat: dùng LLM (%s) -> %s", reason, query_name)

    refused = answer is None
    if refused and advice:
        answer = (
            "Tôi không đưa ra lời khuyên mua/bán hay dự đoán giá cụ thể. "
            "Tôi có thể tra số liệu dòng tiền, dự báo ngành kèm mô hình cơ sở, khuyến nghị theo quy tắc và tin tức. "
            "Lưu ý: đây không phải khuyến nghị đầu tư."
        )
        sources = []
        query_name = None
    elif refused:
        answer = (
            "Xin lỗi, câu hỏi ngoài danh sách truy vấn đã chốt hoặc chưa đủ tham số. "
            "Tôi có thể tra giá, dòng tiền, tin, cụm, dự báo, khuyến nghị, độ chính xác, tỷ giá USD/VND và VN-Index. "
            "Lưu ý: đây không phải khuyến nghị đầu tư."
        )
        sources = []
        query_name = None

    with get_engine().begin() as conn:
        conn.execute(text("""
            INSERT INTO app.chat_log(user_id, question, query_name, response_ms, refused)
            VALUES (:u, :q, :qn, :ms, :r)
        """), {"u": user.id, "q": body.message, "qn": query_name, "ms": int((time.monotonic()-start)*1000), "r": refused})

    return ChatResponse(answer=answer, sources=sources, stub=False)
