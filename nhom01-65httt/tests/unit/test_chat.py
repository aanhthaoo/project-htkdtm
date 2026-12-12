"""Unit test cho chatbot TV2 (định tuyến dự phòng và các hàm truy vấn cố định)."""

from datetime import date
from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest

from app.routers.tv2 import chat as chat_mod


def _mock_engine(rows=None, first_row=None):
    conn = MagicMock()
    res = MagicMock()
    res.all.return_value = rows if rows is not None else []
    res.first.return_value = first_row
    conn.execute.return_value = res
    engine = MagicMock()
    engine.connect.return_value.__enter__.return_value = conn
    engine.begin.return_value.__enter__.return_value = conn
    return engine, conn


def test_compare_stocks(monkeypatch):
    rows = [
        SimpleNamespace(symbol="VNM", investor_type="FOREIGN", net_bn=125.5),
        SimpleNamespace(symbol="FPT", investor_type="FOREIGN", net_bn=-40.2),
    ]
    engine, _ = _mock_engine(rows=rows)
    monkeypatch.setattr(chat_mod, "get_engine", lambda: engine)

    answer, sources, qname = chat_mod._compare_stocks("VNM", "FPT")
    assert qname == "compare_stocks"
    assert "VNM" in answer and "FPT" in answer
    assert "+125.5" in answer and "-40.2" in answer
    assert sources[0].title == "dw.ds_stock_flow_daily"


def test_sector_sentiment(monkeypatch):
    rows = [
        SimpleNamespace(icb_l2_name_vi="Ngân hàng", avg_score=0.25, article_count=12),
    ]
    engine, _ = _mock_engine(rows=rows)
    monkeypatch.setattr(chat_mod, "get_engine", lambda: engine)

    answer, sources, qname = chat_mod._sector_sentiment("cảm xúc ngành ngân hàng")
    assert qname == "sector_sentiment"
    assert "Ngân hàng" in answer and "+0.25" in answer and "12 bài" in answer
    assert "cùng phiên" in answer
    assert "dw.fact_news_sentiment" in sources[0].title


def test_usdvnd(monkeypatch):
    row = SimpleNamespace(trade_date=date(2026, 11, 27), value=25400.0, pct_change_prev=0.12)
    engine, _ = _mock_engine(first_row=row)
    monkeypatch.setattr(chat_mod, "get_engine", lambda: engine)

    answer, sources, qname = chat_mod._usdvnd()
    assert qname == "usdvnd"
    assert "25,400.00" in answer and "+0.12%" in answer
    assert sources[0].title == "dw.ds_macro_daily"


@pytest.mark.parametrize(
    ("msg", "expected_fragment"),
    [
        ("Giải thích tín hiệu reversal_up", "reversal_up"),
        ("Tín hiệu lệch pha nghĩa là gì?", "Lệch pha"),
        ("Các tín hiệu khuyến nghị gồm gì?", "forecast_inflow"),
    ],
)
def test_explain_signal(msg, expected_fragment):
    answer, sources, qname = chat_mod._explain_signal(msg)
    assert qname == "explain_signal"
    assert expected_fragment in answer
    assert "ml_ket_qua.md" in sources[0].title


def test_recommendation_query(monkeypatch):
    rows = [
        SimpleNamespace(
            k=20261123,
            icb_l2_name_vi="Ngân hàng",
            action="increase",
            confidence="high",
            reason="Khối ngoại mua ròng mạnh",
        )
    ]
    engine, _ = _mock_engine(rows=rows)
    monkeypatch.setattr(chat_mod, "get_engine", lambda: engine)

    answer, sources, qname = chat_mod._recommendation()
    assert qname == "recommendation"
    assert "tăng tỷ trọng" in answer
    assert "nên mua" not in answer.lower()
    assert "dw.fact_recommendation" in sources[0].title


def test_news_query(monkeypatch):
    rows = [
        SimpleNamespace(
            title="FPT ký hợp đồng mới",
            publisher="VnExpress",
            session_date=date(2026, 11, 27),
            url="https://example.com/fpt",
        )
    ]
    engine, conn = _mock_engine(rows=rows)
    monkeypatch.setattr(chat_mod, "get_engine", lambda: engine)

    answer, sources, qname = chat_mod._news("FPT")
    assert qname == "news"
    assert "FPT ký hợp đồng mới" in answer
    assert sources[0].url == "https://example.com/fpt"
    sql_text = str(conn.execute.call_args[0][0])
    assert "bridge_article_entity" in sql_text
    assert "fact_news_stock" not in sql_text


def test_fallback_routing(monkeypatch):
    engine, _ = _mock_engine(
        rows=[
            SimpleNamespace(symbol="VNM", investor_type="FOREIGN", net_bn=10.0),
            SimpleNamespace(symbol="FPT", investor_type="FOREIGN", net_bn=-5.0),
        ],
        first_row=SimpleNamespace(trade_date=date(2026, 11, 27), value=25400.0, pct_change_prev=0.0),
    )
    monkeypatch.setattr(chat_mod, "get_engine", lambda: engine)

    assert chat_mod._stock_symbol("tin VNM") == "VNM"
    assert chat_mod._fallback("So sánh VNM và FPT")[2] == "compare_stocks"
    assert chat_mod._fallback("Tỷ giá USD/VND hôm nay")[2] == "usdvnd"
    assert chat_mod._fallback("Giải thích tín hiệu lệch pha")[2] == "explain_signal"
    assert chat_mod._fallback("Hôm nay ăn gì?") is None


def test_chat_fallback_exception_and_refusal(monkeypatch):
    engine, _ = _mock_engine()
    monkeypatch.setattr(chat_mod, "get_engine", lambda: engine)
    monkeypatch.setattr(chat_mod, "_fallback", lambda _m: (_ for _ in ()).throw(RuntimeError("db err")))
    monkeypatch.setattr(chat_mod, "_llm_route", lambda _m: None)

    resp = chat_mod.chat(
        chat_mod.ChatRequest(message="Hôm nay ăn gì?"),
        SimpleNamespace(id=999),
    )
    assert resp.stub is False
    assert "không phải khuyến nghị đầu tư" in resp.answer.lower()



def test_stock_price_dung_don_vi_dong(monkeypatch):
    # Kho lưu giá bằng đồng (stg_price_daily đã nhân 1.000); câu trả lời không được nhân thêm
    row = SimpleNamespace(name_vi="Vinamilk", close_vnd=54000.0, pct_change=2.86, trade_date=date(2026, 11, 30))
    engine, conn = _mock_engine(first_row=row)
    monkeypatch.setattr(chat_mod, "get_engine", lambda: engine)

    answer, sources, qname = chat_mod._stock_price("VNM")
    assert qname == "stock_price"
    assert "54,000 đồng" in answer and "54,000,000" not in answer
    sql = str(conn.execute.call_args[0][0])
    assert "*1000" not in sql.replace(" ", "")
