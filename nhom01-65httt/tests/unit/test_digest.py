"""Unit test GET /api/internal/digest (bản tin cuối tuần cho n8n), giả lập các hàm nguồn, không cần cơ sở dữ liệu."""

import re
from datetime import date
from pathlib import Path
from types import SimpleNamespace

import pytest

from app.core.errors import ApiError
from app.routers.tv2 import digest as mod

ROOT = Path(__file__).resolve().parents[2]


def _flow():
    sectors = [
        SimpleNamespace(icb_l2_code="8300", name_vi="Ngân hàng", net_bn=[10.0, 120.5]),
        SimpleNamespace(icb_l2_code="9500", name_vi="Công nghệ", net_bn=[5.0, -80.25]),
        SimpleNamespace(icb_l2_code="3500", name_vi="Thực phẩm", net_bn=[1.0, None]),
    ]
    return SimpleNamespace(periods=[date(2026, 11, 16), date(2026, 11, 23)], sectors=sectors)


def _pred(code, name, cls, prob, net, rank):
    return SimpleNamespace(
        icb_l2_code=code, name_vi=name, predicted_class=cls, prob_inflow=prob, predicted_net_bn=net, rank=rank
    )


@pytest.fixture
def fake(monkeypatch):
    monkeypatch.setattr(mod, "sectors_flow", lambda **kw: _flow())
    monkeypatch.setattr(
        mod,
        "predictions",
        lambda **kw: SimpleNamespace(
            target_week_start=date(2026, 11, 30),
            items=[
                _pred("8300", "Ngân hàng", "INFLOW", 0.62, 95.0, 1),
                _pred("9500", "Công nghệ", "OUTFLOW", 0.31, -40.0, 2),
            ],
        ),
    )
    monkeypatch.setattr(
        mod,
        "predictions_accuracy",
        lambda **kw: SimpleNamespace(overall_accuracy=0.634, overall_baseline_accuracy=0.626),
    )
    monkeypatch.setattr(
        mod,
        "recommendations",
        lambda **kw: SimpleNamespace(
            week=date(2026, 11, 30),
            items=[
                SimpleNamespace(icb_l2_code="9500", name_vi="Công nghệ", action="decrease", confidence="medium", score=-2.0, reason="Dự báo bán ròng."),
                SimpleNamespace(icb_l2_code="8300", name_vi="Ngân hàng", action="hold", confidence="low", score=0.1, reason="Chưa đủ tín hiệu."),
            ],
        ),
    )
    monkeypatch.setattr(
        mod,
        "news_highlights",
        lambda **kw: SimpleNamespace(items=[SimpleNamespace(title="Tin A", source="cafef", url="https://x/a")]),
    )
    monkeypatch.setattr(
        mod,
        "stock_detail",
        lambda symbol, user: SimpleNamespace(symbol=symbol, name_vi="Vietcombank", icb_l2_code="8300"),
    )


def test_tra_du_cac_khoa_ma_email_n8n_doc(fake):
    d = mod.weekly_digest(entity_code="8300", entity_type="SECTOR")
    js = (ROOT / "src" / "n8n" / "weekly_digest_email.js").read_text(encoding="utf-8")
    for key in set(re.findall(r"digest\.(\w+)", js)):
        assert hasattr(d, key), key
    assert d.entity_name == "Ngân hàng" and d.week_start == date(2026, 11, 23)
    assert d.top_sectors[0].startswith("Ngân hàng: khối ngoại mua ròng +120,5 tỷ đồng")
    assert any("bán ròng -80,2" in x for x in d.top_sectors)


def test_dua_nganh_dang_ky_len_dau_va_co_mo_hinh_co_so(fake):
    d = mod.weekly_digest(entity_code="9500", entity_type="SECTOR")
    assert d.forecast[0].startswith("Công nghệ: dự báo bán ròng")
    assert "63,4%" in d.forecast_baseline and "62,6%" in d.forecast_baseline
    assert "mô hình cơ sở" in d.forecast_baseline
    assert d.recommendations[0].startswith("Công nghệ: giảm tỷ trọng")
    assert d.recommendations_baseline
    # thuật ngữ API, không khuyên mua/bán (R7)
    assert not any(re.search(r"nên (mua|bán)", x) for x in d.recommendations)
    assert d.highlights[0].title == "Tin A" and d.highlights[0].url == "https://x/a"


def test_ma_co_phieu_lay_nganh_cua_ma(fake):
    d = mod.weekly_digest(entity_code="vcb", entity_type="STOCK")
    assert d.entity_code == "VCB" and d.sector_code == "8300" and d.entity_name == "Vietcombank"
    assert d.forecast[0].startswith("Ngân hàng")


def test_nganh_khong_ton_tai_tra_404(fake):
    with pytest.raises(ApiError) as e:
        mod.weekly_digest(entity_code="0000", entity_type="SECTOR")
    assert e.value.status_code == 404


def test_khong_co_du_bao_van_tra_ban_tin(fake, monkeypatch):
    def raise_404(**kw):
        raise ApiError(404, "not_found", "Chưa có mô hình dự báo")

    monkeypatch.setattr(mod, "predictions", raise_404)
    monkeypatch.setattr(mod, "predictions_accuracy", raise_404)
    d = mod.weekly_digest(entity_code="8300", entity_type="SECTOR")
    assert d.forecast == [] and d.forecast_baseline is None
