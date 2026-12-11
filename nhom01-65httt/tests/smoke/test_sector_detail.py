"""Kiểm thử GET /api/sectors/{icb_l2_code} (TV3) trên cơ sở dữ liệu thật.

Chạy:  pytest -m smoke tests/smoke/test_sector_detail.py
Phủ: số liệu khớp SQL gốc trên dw (dòng tiền theo tuần, top mã, nhãn cảm xúc), mã ngành lạ trả 404,
phân quyền (chưa đăng nhập bị chặn), giới hạn tham số.
"""

import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text

from app.db import get_engine
from app.main import app
from app.routers.tv3.market_sectors import (
    SQL_SECTOR_SENTIMENT,
    SQL_SECTOR_TOP_STOCKS,
    SQL_SECTOR_WEEKS,
    sentiment_label,
)

pytestmark = pytest.mark.smoke

PASSWORD = "Mat-khau-thu-nghiem-1"


@pytest.fixture(scope="module")
def client():
    try:
        get_engine().connect().close()
    except Exception:  # noqa: BLE001
        pytest.skip("Không kết nối được PostgreSQL")
    with TestClient(app) as c:
        n = (
            get_engine()
            .connect()
            .execute(text("SELECT count(*) FROM dw.ds_sector_flow_weekly"))
            .scalar_one()
        )
        if not n:
            pytest.skip("dw chưa có dữ liệu ngành")
        yield c
    with get_engine().begin() as conn:
        conn.execute(text("DELETE FROM app.users WHERE email LIKE 'test-%@example.com'"))


@pytest.fixture(scope="module")
def headers(client):
    email = f"test-{uuid.uuid4().hex[:10]}@example.com"
    r = client.post(
        "/api/auth/register", json={"email": email, "password": PASSWORD, "full_name": "Người Thử"}
    )
    assert r.status_code == 201, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture(scope="module")
def sector_code():
    """Ngành có nhiều tuần dữ liệu khối ngoại nhất, để test luôn có số liệu."""
    with get_engine().connect() as conn:
        return conn.execute(
            text(
                "SELECT icb_l2_code FROM dw.ds_sector_flow_weekly WHERE investor_type = 'FOREIGN' "
                "GROUP BY icb_l2_code ORDER BY count(*) DESC, icb_l2_code LIMIT 1"
            )
        ).scalar_one()


def test_sector_detail_is_real_data(client, headers, sector_code):
    r = client.get(f"/api/sectors/{sector_code}", headers=headers)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["stub"] is False
    assert body["icb_l2_code"] == sector_code
    assert body["name_vi"]
    assert body["disclaimer"]
    assert len(body["net_bn_by_week"]) >= 26


def test_net_by_week_matches_sql(client, headers, sector_code):
    body = client.get(f"/api/sectors/{sector_code}", headers=headers).json()
    with get_engine().connect() as conn:
        rows = conn.execute(
            text(SQL_SECTOR_WEEKS), {"c": sector_code, "it": "FOREIGN", "n": 26}
        ).all()
    expected = [
        {
            "week_start_date": r.week_start_date.isoformat(),
            "net_bn": round(r.net_value_bn, 2) if r.net_value_bn is not None else None,
        }
        for r in reversed(rows)
    ]
    assert body["net_bn_by_week"] == expected
    weeks = [w["week_start_date"] for w in body["net_bn_by_week"]]
    assert weeks == sorted(weeks), "tuần phải xếp cũ trước mới sau"


def test_top_stocks_match_sql(client, headers, sector_code):
    body = client.get(f"/api/sectors/{sector_code}", headers=headers).json()
    d1 = body["net_bn_by_week"][-4]["week_start_date"]
    with get_engine().connect() as conn:
        rows = conn.execute(
            text(SQL_SECTOR_TOP_STOCKS), {"c": sector_code, "it": "FOREIGN", "d1": d1, "lim": 5}
        ).all()
        n_symbols = conn.execute(
            text("SELECT count(DISTINCT symbol) FROM dw.ds_stock_flow_daily WHERE icb_l2_code = :c"),
            {"c": sector_code},
        ).scalar_one()
    assert body["top_stocks"] == [{"symbol": r.symbol, "net_bn": round(r.net, 2)} for r in rows]
    assert len(body["top_stocks"]) == min(5, len(rows))
    assert len(body["top_stocks"]) <= n_symbols
    sizes = [abs(s["net_bn"]) for s in body["top_stocks"]]
    assert sizes == sorted(sizes, reverse=True), "top mã xếp theo độ lớn giảm dần"


def test_sentiment_label_matches_sql(client, headers, sector_code):
    body = client.get(f"/api/sectors/{sector_code}", headers=headers).json()
    with get_engine().connect() as conn:
        row = conn.execute(text(SQL_SECTOR_SENTIMENT), {"c": sector_code}).first()
    assert body["sentiment_label"] == sentiment_label(row.score if row else None)
    assert body["sentiment_label"] in (None, "positive", "neutral", "negative")


def test_other_investor_type_and_weeks(client, headers, sector_code):
    r = client.get(
        f"/api/sectors/{sector_code}", params={"investor_type": "PROP", "weeks": 8}, headers=headers
    )
    assert r.status_code == 200, r.text
    assert len(r.json()["net_bn_by_week"]) <= 8


@pytest.mark.parametrize("params", [{"weeks": 3}, {"weeks": 105}, {"investor_type": "ABC"}])
def test_invalid_params_rejected(client, headers, sector_code, params):
    r = client.get(f"/api/sectors/{sector_code}", params=params, headers=headers)
    assert r.status_code == 422


def test_unknown_sector_returns_404(client, headers):
    r = client.get("/api/sectors/XYZ", headers=headers)
    assert r.status_code == 404


def test_requires_login(client, sector_code):
    r = client.get(f"/api/sectors/{sector_code}")
    assert r.status_code == 401
