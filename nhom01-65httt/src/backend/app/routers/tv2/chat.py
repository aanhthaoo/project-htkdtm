"""Chatbot TV2: định tuyến truy vấn có danh sách cố định, không sinh SQL."""

from __future__ import annotations

import os
import re
import time
from datetime import date
from typing import Any

import httpx
from fastapi import APIRouter
from pydantic import BaseModel, Field
from sqlalchemy import text

from app.core.deps import InvestorUser
from app.db import get_engine
from app.schemas.common import DISCLAIMER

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


def _rate_allowed(user_id: int) -> bool:
    now = time.monotonic()
    limit = int(os.environ.get("CHAT_RATE_LIMIT_PER_MINUTE", "20"))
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


def _stock_flow(symbol: str) -> tuple[str, list[ChatSource], str]:
    with get_engine().connect() as conn:
        rows = conn.execute(text("""
            SELECT investor_type, sum(net_value_bn) AS net_bn
            FROM dw.ds_stock_flow_daily
            WHERE symbol=:s AND trade_date >= (SELECT max(trade_date) FROM dw.ds_stock_flow_daily)-29
            GROUP BY investor_type ORDER BY investor_type
        """), {"s": symbol}).all()
    if not rows:
        return f"Không có dữ liệu dòng tiền 30 ngày gần nhất của {symbol}.", [], "stock_flow"
    parts = [f"{INVESTOR_VI.get(r.investor_type, r.investor_type)}: {float(r.net_bn):+,.1f} tỷ đồng" for r in rows]
    return f"Dòng tiền ròng {symbol} tích lũy 30 ngày gần nhất: " + "; ".join(parts), [ChatSource(title="dw.ds_stock_flow_daily")], "stock_flow"


def _top_net(sell: bool = False) -> tuple[str, list[ChatSource], str]:
    order = "ASC" if sell else "DESC"  # hằng số cố định, không lấy từ người dùng
    with get_engine().connect() as conn:
        rows = conn.execute(text(f"""
            WITH latest AS (SELECT max(trade_date) AS d FROM dw.ds_stock_flow_daily)
            SELECT symbol, sum(net_value_bn) AS net_bn, max(latest.d) AS d
            FROM dw.ds_stock_flow_daily, latest
            WHERE investor_type='FOREIGN' AND trade_date=latest.d
            GROUP BY symbol ORDER BY net_bn {order} LIMIT 5
        """)).all()
    if not rows:
        return "Chưa có dữ liệu top mã khối ngoại.", [], "top_net"
    kind = "bán" if sell else "mua"
    answer = f"Top mã khối ngoại {kind} ròng phiên {rows[0].d}: " + ", ".join(
        f"{r.symbol} ({float(r.net_bn):+,.1f} tỷ)" for r in rows
    )
    return answer, [ChatSource(title="dw.ds_stock_flow_daily")], "top_net"


def _sector_flow(message: str) -> tuple[str, list[ChatSource], str]:
    """Dòng tiền ròng THỰC TẾ của khối ngoại theo ngành (không phải dự báo)."""
    code = _match_sector(message)
    with get_engine().connect() as conn:
        if code:
            rows = conn.execute(text("""
                SELECT week_start_date, icb_l2_name_vi, net_value_bn, n_days
                FROM dw.ds_sector_flow_weekly
                WHERE investor_type='FOREIGN' AND icb_l2_code=:c
                ORDER BY week_start_date DESC LIMIT 4
            """), {"c": code}).all()
        else:
            rows = conn.execute(text("""
                SELECT week_start_date, icb_l2_name_vi, net_value_bn, n_days
                FROM dw.ds_sector_flow_weekly
                WHERE investor_type='FOREIGN'
                  AND week_start_date=(SELECT max(week_start_date) FROM dw.ds_sector_flow_weekly WHERE investor_type='FOREIGN')
                ORDER BY net_value_bn DESC
            """)).all()
    source = [ChatSource(title="dw.ds_sector_flow_weekly")]
    if not rows:
        return "Chưa có dữ liệu dòng tiền khối ngoại theo ngành.", [], "sector_flow"
    if code:
        parts = [f"tuần {r.week_start_date} ({int(r.n_days)} phiên): {float(r.net_value_bn):+,.1f} tỷ" for r in rows]
        return f"Khối ngoại ròng ngành {rows[0].icb_l2_name_vi}, các tuần gần nhất: " + "; ".join(parts), source, "sector_flow"
    week, days = rows[0].week_start_date, int(rows[0].n_days)
    buy = [r for r in rows if float(r.net_value_bn) > 0][:5]
    sell = [r for r in reversed(rows) if float(r.net_value_bn) < 0][:3]
    fmt = lambda r: f"{r.icb_l2_name_vi} ({float(r.net_value_bn):+,.1f} tỷ)"  # noqa: E731
    answer = f"Khối ngoại, tuần bắt đầu {week} (mới có {days} phiên): "
    answer += "mua ròng nhiều nhất: " + (", ".join(fmt(r) for r in buy) or "không có ngành nào")
    answer += "; bán ròng nhiều nhất: " + (", ".join(fmt(r) for r in sell) or "không có ngành nào") + "."
    return answer, source, "sector_flow"


FORECAST_LATEST_SQL = "SELECT model_key FROM dw.dim_model WHERE task='forecast' ORDER BY trained_at DESC LIMIT 1"


def _prediction(message: str = "") -> tuple[str, list[ChatSource], str]:
    code = _match_sector(message)
    with get_engine().connect() as conn:
        rows = conn.execute(text(f"""
            WITH m AS ({FORECAST_LATEST_SQL}),
                 w AS (SELECT max(p.target_week_start_date_key) AS k
                       FROM dw.fact_prediction p JOIN m USING (model_key) WHERE p.horizon_weeks=1)
            SELECT w.k, s.icb_l2_code, s.icb_l2_name_vi, p.predicted_class, p.prob_inflow, p.predicted_net_value_bn
            FROM dw.fact_prediction p
            JOIN m USING (model_key) JOIN w ON w.k = p.target_week_start_date_key
            JOIN dw.dim_sector s USING (sector_key)
            WHERE p.horizon_weeks=1
            ORDER BY p.predicted_net_value_bn DESC
        """)).all()
    if not rows:
        return "Chưa có dự báo tuần tới.", [], "prediction"
    k = int(rows[0].k)
    target = date(k // 10000, k // 100 % 100, k % 100).isoformat()
    note = "Dự báo cần đọc cạnh mô hình cơ sở \"tuần sau giống tuần này\" (xem trang Dự báo); không phải khuyến nghị đầu tư."
    source = [ChatSource(title="dw.fact_prediction; dw.dim_sector")]
    if code:
        for rank, r in enumerate(rows, start=1):
            if r.icb_l2_code == code:
                way = "mua ròng" if r.predicted_class == "INFLOW" else "bán ròng"
                return (
                    f"Tuần mục tiêu {target}: khối ngoại được dự báo {way} ở ngành {r.icb_l2_name_vi} "
                    f"(xác suất mua ròng {float(r.prob_inflow):.0%}, giá trị ròng dự báo {float(r.predicted_net_value_bn):+,.1f} tỷ, "
                    f"xếp hạng {rank}/{len(rows)}). " + note,
                    source,
                    "prediction",
                )
        return f"Chưa có dự báo cho ngành này ở tuần {target}.", [], "prediction"
    inflow = sum(1 for r in rows if r.predicted_class == "INFLOW")
    top = ", ".join(f"{r.icb_l2_name_vi} ({float(r.predicted_net_value_bn):+,.1f} tỷ)" for r in rows[:3])
    return (
        f"Tuần mục tiêu {target}: dự báo nghiêng mua ròng ở {inflow}/{len(rows)} ngành; "
        f"giá trị ròng dự báo cao nhất: {top}. " + note,
        source,
        "prediction",
    )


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


def _news(symbol: str | None, sector: str | None = None) -> tuple[str, list[ChatSource], str]:
    params: dict[str, Any] = {"n": 5}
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
    scope = f" về ngành {SECTOR_NAMES[sector]}" if not symbol and sector in SECTOR_NAMES else ""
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


def _compare_stocks(sym1: str, sym2: str) -> tuple[str, list[ChatSource], str]:
    with get_engine().connect() as conn:
        rows = conn.execute(
            text("""
                SELECT symbol, investor_type, sum(net_value_bn) AS net_bn
                FROM dw.ds_stock_flow_daily
                WHERE symbol IN (:s1, :s2)
                  AND trade_date >= (SELECT max(trade_date) FROM dw.ds_stock_flow_daily) - 29
                GROUP BY symbol, investor_type
                ORDER BY symbol, investor_type
            """),
            {"s1": sym1, "s2": sym2},
        ).all()
    if not rows:
        return f"Không có dữ liệu dòng tiền 30 ngày để so sánh {sym1} và {sym2}.", [], "compare_stocks"
    grouped: dict[str, list[str]] = {sym1: [], sym2: []}
    for r in rows:
        grouped.setdefault(r.symbol, []).append(f"{INVESTOR_VI.get(r.investor_type, r.investor_type)}: {float(r.net_bn):+,.1f} tỷ")
    parts = [f"{sym}: {', '.join(vals) if vals else 'chưa có dữ liệu'}" for sym, vals in grouped.items()]
    return (
        f"So sánh dòng tiền ròng 30 ngày gần nhất ({sym1} vs {sym2}): " + " | ".join(parts),
        [ChatSource(title="dw.ds_stock_flow_daily")],
        "compare_stocks",
    )


def _sector_sentiment(message: str) -> tuple[str, list[ChatSource], str]:
    code = _match_sector(message)
    with get_engine().connect() as conn:
        rows = conn.execute(text("""
            SELECT s.icb_l2_name_vi,
                   avg(f.sentiment_score) AS avg_score,
                   count(*) AS article_count
            FROM dw.fact_news_sentiment f
            JOIN dw.dim_sector s ON s.icb_l2_code = f.entity_code AND s.sector_code = s.icb_l2_code || '_NA'
            WHERE f.entity_type = 'SECTOR'
              AND f.session_date_key >= (
                  SELECT max(session_date_key) - 7 FROM dw.fact_news_sentiment
              )
              AND (CAST(:code AS text) IS NULL OR s.icb_l2_code = :code)
            GROUP BY s.icb_l2_name_vi
            ORDER BY article_count DESC, avg_score DESC
            LIMIT 5
        """), {"code": code}).all()
    if not rows:
        return "Chưa có dữ liệu cảm xúc tin tức theo ngành gần đây.", [], "sector_sentiment"
    parts = [
        f"{r.icb_l2_name_vi}: điểm TB {float(r.avg_score):+.2f} ({int(r.article_count)} bài)"
        for r in rows
    ]
    return (
        "Cảm xúc tin tức theo ngành gần đây (chỉ có ý nghĩa cùng phiên): " + "; ".join(parts),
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
        return _compare_stocks(syms[0], syms[1])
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
            return _stock_flow(symbol)
        if any(x in m for x in PRICE_WORDS) or "phiên" in m:
            return _stock_price(symbol)
        if re.search(r"(?<!\w)tin(?!\w)", m):
            return _news(symbol)
        if any(x in m for x in ("cụm", "nhãn")):
            return _cluster(symbol)
        return None

    if any(x in m for x in ("độ chính xác", "mô hình cơ sở", "so với cơ sở")):
        return _accuracy()
    if "dự báo" in m or "tuần tới" in m or "tuần sau" in m:
        return _prediction(message)
    if any(x in m for x in ("khuyến nghị", "tăng tỷ trọng", "giảm tỷ trọng")):
        return _recommendation(message)
    if has_flow and ("ngành" in m or sector):
        return _sector_flow(message)
    if has_flow and any(x in m for x in ("top mã", "top cổ phiếu", "mã nào", "cổ phiếu nào", "mã cổ phiếu", "mua ròng nhất", "bán ròng nhất")):
        return _top_net(sell=any(x in m for x in ("bán ròng", "xả", "bán nhiều")) and "mua ròng" not in m)
    if any(x in m for x in ("vn-index", "vnindex", "phiên gần nhất", "thị trường")):
        return _market()
    if re.search(r"(?<!\w)tin(?!\w)", m) or "tin tức" in m:
        return _news(None, sector)
    return None


def _llm_route(message: str) -> tuple[str, dict[str, Any]] | None:
    api_key = os.environ.get("CHAT_LLM_API_KEY")
    endpoint = os.environ.get("CHAT_LLM_URL")
    model = os.environ.get("CHAT_LLM_MODEL", "gpt-4o-mini")
    if not api_key or not endpoint:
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
        import json
        data = json.loads(content)
        if data.get("query") not in query_names:
            return None
        return data["query"], data.get("params") or {}
    except Exception:
        return None


@router.post("/api/chat", response_model=ChatResponse)
def chat(body: ChatRequest, user: InvestorUser):
    start = time.monotonic()
    if not _rate_allowed(user.id):
        return ChatResponse(answer="Bạn đã hỏi quá giới hạn trong một phút. Vui lòng thử lại sau.", sources=[], stub=False)

    advice = _is_advice_request(body.message)
    try:
        routed = _fallback(body.message)
    except Exception:
        routed = None
    query_name = routed[2] if routed else None
    answer = None
    sources: list[ChatSource] = []

    if routed:
        answer, sources, query_name = routed
    elif not advice:
        llm = _llm_route(body.message)
        if llm:
            query_name, params = llm
            symbol = str(params.get("symbol", "")).upper()
            try:
                if query_name == "stock_price" and symbol:
                    answer, sources, query_name = _stock_price(symbol)
                elif query_name == "stock_flow" and symbol:
                    answer, sources, query_name = _stock_flow(symbol)
                elif query_name == "compare_stocks":
                    pair = _two_stock_symbols(body.message)
                    if pair:
                        answer, sources, query_name = _compare_stocks(pair[0], pair[1])
                elif query_name == "top_net":
                    answer, sources, query_name = _top_net()
                elif query_name == "sector_flow":
                    answer, sources, query_name = _sector_flow(body.message)
                elif query_name == "sector_sentiment":
                    answer, sources, query_name = _sector_sentiment(body.message)
                elif query_name == "prediction":
                    answer, sources, query_name = _prediction(body.message)
                elif query_name == "recommendation":
                    answer, sources, query_name = _recommendation(body.message)
                elif query_name == "explain_signal":
                    answer, sources, query_name = _explain_signal(body.message)
                elif query_name == "accuracy":
                    answer, sources, query_name = _accuracy()
                elif query_name == "news":
                    answer, sources, query_name = _news(symbol or None, _match_sector(body.message))
                elif query_name == "cluster" and symbol:
                    answer, sources, query_name = _cluster(symbol)
                elif query_name == "market":
                    answer, sources, query_name = _market()
                elif query_name == "usdvnd":
                    answer, sources, query_name = _usdvnd()
                elif query_name == "term":
                    answer = next((v for k, v in TERMS.items() if k in body.message.lower()), "Thuật ngữ không thuộc từ điển cố định.")
                    sources = [ChatSource(title="Từ điển thuật ngữ hệ thống")]
            except Exception:
                answer = None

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
