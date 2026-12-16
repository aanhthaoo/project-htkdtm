"""Nội dung bản tin cuối tuần cho n8n (workflow `weekly-digest-after-close` của TV5).

Không viết SQL mới: tái dùng các hàm của endpoint đã chạy thật (dự báo, độ chính xác, khuyến nghị,
dòng tiền ngành, tin nổi bật). Định dạng khớp `src/n8n/weekly_digest_email.js`:
`top_sectors`, `forecast`, `recommendations` là danh sách câu; `forecast_baseline`,
`recommendations_baseline` là một câu đối chiếu mô hình cơ sở (R7); `highlights` là danh sách
`{title, source, url}` (chỉ tiêu đề, nguồn, liên kết gốc, R11).
"""

from __future__ import annotations

from datetime import date
from typing import Annotated, Literal

from fastapi import APIRouter, Query
from pydantic import BaseModel

from app.core.deps import ServiceCall
from app.core.errors import ApiError
from app.routers.tv2.stocks_watch import stock_detail
from app.routers.tv3.market_sectors import sectors_flow
from app.routers.tv4.predictions import predictions, predictions_accuracy, recommendations
from app.routers.tv5.news_macro import news_highlights
from app.schemas.common import DISCLAIMER

router = APIRouter(tags=["TV2: Cảnh báo"])

ACTION_VI = {"increase": "tăng tỷ trọng", "decrease": "giảm tỷ trọng", "hold": "giữ tỷ trọng"}
CONFIDENCE_VI = {"high": "cao", "medium": "trung bình", "low": "thấp"}
# Nhận định trung thực đã công bố (docs/ml_ket_qua.md mục 5, kế hoạch mục 4.2)
RECOMMENDATION_BASELINE = (
    "khuyến nghị theo quy tắc cố định đã công bố, ngưỡng đặt trước; trong backtest khớp chiều dòng tiền "
    "khối ngoại tuần sau nhưng không chuyển thành lợi suất ngành vượt chiến lược mua đều sau phí"
)
TOP_N = 3


class DigestHighlight(BaseModel):
    title: str
    source: str
    url: str


class Digest(BaseModel):
    entity_type: str
    entity_code: str
    entity_name: str | None = None
    sector_code: str | None = None
    week_start: date | None = None
    top_sectors: list[str]
    forecast: list[str]
    forecast_baseline: str | None = None
    recommendations: list[str]
    recommendations_baseline: str | None = None
    highlights: list[DigestHighlight]
    disclaimer: str = DISCLAIMER


def _pct(x: float) -> str:
    return f"{x * 100:.1f}%".replace(".", ",")


def _bn(x: float) -> str:
    return f"{x:+,.1f}".replace(",", "_").replace(".", ",").replace("_", ".") + " tỷ đồng"


def _first_for(items: list, sector_code: str | None) -> list:
    """Đưa ngành của đối tượng lên đầu (nếu có), giữ thứ tự còn lại."""
    if not sector_code:
        return items
    return [x for x in items if x.icb_l2_code == sector_code] + [
        x for x in items if x.icb_l2_code != sector_code
    ]


def _resolve(entity_type: str, entity_code: str, flow) -> tuple[str | None, str | None]:
    """Trả (tên đối tượng, mã ngành ICB cấp 2). Mã cổ phiếu kiểm tra với dw.dim_stock (404 nếu không có);
    mã ngành kiểm tra với danh sách ngành có dòng tiền."""
    if entity_type == "STOCK":
        s = stock_detail(entity_code, user=None)
        return s.name_vi or s.symbol, s.icb_l2_code
    names = {s.icb_l2_code: s.name_vi for s in flow.sectors}
    if entity_code not in names:
        raise ApiError(404, "not_found", f"Không có ngành {entity_code}")
    return names[entity_code], entity_code


def _flow():
    return sectors_flow(
        user=None, date_from=None, date_to=None, granularity="week", investor_type="FOREIGN"
    )


def _top_sectors(flow) -> tuple[list[str], date | None]:
    if not flow.periods:
        return [], None
    last = len(flow.periods) - 1
    week = flow.periods[last]
    values = [(s, s.net_bn[last]) for s in flow.sectors if s.net_bn[last] is not None]
    inflow = sorted([v for v in values if v[1] > 0], key=lambda v: -v[1])[:TOP_N]
    outflow = sorted([v for v in values if v[1] < 0], key=lambda v: v[1])[:TOP_N]
    lines = [f"{s.name_vi}: khối ngoại mua ròng {_bn(v)} (tuần {week})" for s, v in inflow]
    lines += [f"{s.name_vi}: khối ngoại bán ròng {_bn(v)} (tuần {week})" for s, v in outflow]
    return lines, week


def _forecast(sector_code: str | None) -> tuple[list[str], str | None]:
    try:
        p = predictions(user=None, week=None, horizon=1)
    except ApiError:
        return [], None
    items = sorted(p.items, key=lambda x: x.rank)
    edges = list({x.icb_l2_code: x for x in items[:TOP_N] + items[-TOP_N:]}.values())
    chosen = _first_for(edges, sector_code)
    if sector_code and not any(x.icb_l2_code == sector_code for x in chosen):
        chosen = [x for x in items if x.icb_l2_code == sector_code] + chosen
    lines = [
        f"{x.name_vi}: dự báo {'mua ròng' if x.predicted_class == 'INFLOW' else 'bán ròng'} "
        f"(xác suất mua ròng {_pct(x.prob_inflow)}, {_bn(x.predicted_net_bn)}) tuần {p.target_week_start}"
        for x in chosen
    ]
    baseline = None
    try:
        a = predictions_accuracy(user=None, weeks=12)
        baseline = (
            f"độ chính xác chiều dòng tiền của mô hình {_pct(a.overall_accuracy)} so với mô hình cơ sở "
            f"\"tuần sau giống tuần này\" {_pct(a.overall_baseline_accuracy)} trên các tuần đã kiểm chứng; "
            "chưa vượt mô hình cơ sở có ý nghĩa thống kê"
        )
    except ApiError:
        pass
    return lines, baseline


def _recommendations(sector_code: str | None) -> list[str]:
    try:
        r = recommendations(user=None, week=None)
    except ApiError:
        return []
    active = [x for x in r.items if x.action != "hold"]
    active.sort(key=lambda x: -abs(x.score))
    chosen = active[: TOP_N * 2]
    if sector_code:
        own = [x for x in r.items if x.icb_l2_code == sector_code]
        chosen = own + [x for x in chosen if x.icb_l2_code != sector_code]
    return [
        f"{x.name_vi}: {ACTION_VI[x.action]} (độ chắc chắn {CONFIDENCE_VI[x.confidence]}), "
        f"tuần {r.week}. {x.reason}"
        for x in chosen
    ]


@router.get("/api/internal/digest", response_model=Digest, include_in_schema=False)
def weekly_digest(
    entity_code: Annotated[str, Query(min_length=1, max_length=20)],
    entity_type: Annotated[Literal["STOCK", "SECTOR"], Query()] = "SECTOR",
    _: None = ServiceCall,
):
    """Nội bộ (n8n, khóa dịch vụ): nội dung bản tin cuối tuần cho một đối tượng đã có người đăng ký."""
    code = entity_code.strip().upper()
    flow = _flow()
    name, sector_code = _resolve(entity_type, code, flow)
    top, week = _top_sectors(flow)
    forecast, forecast_baseline = _forecast(sector_code)
    recs = _recommendations(sector_code)
    news = news_highlights(user=None).items
    return Digest(
        entity_type=entity_type,
        entity_code=code,
        entity_name=name,
        sector_code=sector_code,
        week_start=week,
        top_sectors=top,
        forecast=forecast,
        forecast_baseline=forecast_baseline,
        recommendations=recs,
        recommendations_baseline=RECOMMENDATION_BASELINE if recs else None,
        highlights=[DigestHighlight(title=n.title, source=n.source, url=n.url) for n in news],
    )
