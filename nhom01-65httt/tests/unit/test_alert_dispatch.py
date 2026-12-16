"""Unit test chống gửi trùng của POST /api/internal/alerts/dispatch (ghi app.alert_log)."""

from datetime import date
from types import SimpleNamespace
from unittest.mock import MagicMock

from app.routers import core_admin_etl as mod


def _engine(subscribers, inserted_ids):
    """subscribers: các dòng người đăng ký; inserted_ids: kết quả RETURNING lần lượt (None = đã có trong log)."""
    conn = MagicMock()
    select_res = MagicMock()
    select_res.all.return_value = subscribers
    insert_results = []
    for value in inserted_ids:
        res = MagicMock()
        res.first.return_value = None if value is None else SimpleNamespace(id=value)
        insert_results.append(res)
    conn.execute.side_effect = [select_res, *insert_results]
    engine = MagicMock()
    engine.begin.return_value.__enter__.return_value = conn
    return engine, conn


def _sub(uid):
    row = SimpleNamespace(user_id=uid, email=f"u{uid}@example.com", full_name=f"U{uid}")
    row._mapping = {"user_id": uid, "email": row.email, "full_name": row.full_name}
    return row


def test_bo_qua_nguoi_da_nhan_trong_ngay(monkeypatch):
    engine, conn = _engine([_sub(1), _sub(2)], [10, None])
    monkeypatch.setattr(mod, "get_engine", lambda: engine)
    body = mod.AlertDispatchRequest(
        alert_type="flow_reversal", entity_type="SECTOR", entity_code="8300", business_date=date(2026, 12, 11)
    )

    r = mod.alerts_dispatch(body)

    assert [x.user_id for x in r.recipients] == [1]
    assert r.count == 1 and r.skipped == 1 and r.business_date == date(2026, 12, 11)
    insert_sql = str(conn.execute.call_args_list[1][0][0])
    assert "app.alert_log" in insert_sql and "ON CONFLICT" in insert_sql
    assert conn.execute.call_args_list[1][0][1]["d"] == date(2026, 12, 11)


def test_mac_dinh_ngay_hom_nay_gio_viet_nam(monkeypatch):
    engine, conn = _engine([_sub(3)], [11])
    monkeypatch.setattr(mod, "get_engine", lambda: engine)
    body = mod.AlertDispatchRequest(alert_type="weekly_digest", entity_type="STOCK", entity_code="VNM")

    r = mod.alerts_dispatch(body)

    assert r.count == 1 and r.skipped == 0
    from datetime import datetime

    assert r.business_date == datetime.now(mod.VN_TZ).date()
