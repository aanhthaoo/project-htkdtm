"""Kiểm tra phân trang HTTP của Tin tức cho khách và nhà đầu tư."""

from datetime import date
from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.core.deps import CurrentUser, get_optional_user
from app.routers.tv5 import news_macro


@pytest.fixture
def news_client(monkeypatch):
    articles = [
        SimpleNamespace(
            title=f"Tin {index}",
            publisher="Nguồn thử",
            published_at=None,
            session_date=date(2024, 11, 5),
            sentiment_label=None,
            sentiment_score=None,
            url=f"https://example.com/news/{index}",
        )
        for index in range(1, 14)
    ]

    def execute(query, params):
        if "count(*)" in str(query):
            return SimpleNamespace(scalar_one=lambda: len(articles))
        assert "LIMIT :n OFFSET :o" in str(query)
        start = params["o"]
        return SimpleNamespace(all=lambda: articles[start : start + params["n"]])

    engine = MagicMock()
    engine.connect.return_value.__enter__.return_value.execute.side_effect = execute
    monkeypatch.setattr(news_macro, "get_engine", lambda: engine)
    app = FastAPI()
    app.include_router(news_macro.router)
    with TestClient(app) as client:
        yield client


@pytest.mark.parametrize(("requested_size", "expected_size"), [(50, 5), (2, 2)])
def test_guest_can_only_read_first_page(news_client, requested_size, expected_size):
    response = news_client.get("/api/news", params={"page": 3, "page_size": requested_size})

    assert response.status_code == 200
    body = response.json()
    assert (body["page"], body["page_size"], body["total"]) == (1, expected_size, 13)
    assert [item["title"] for item in body["items"]] == [
        f"Tin {index}" for index in range(1, expected_size + 1)
    ]


@pytest.mark.parametrize(("page", "expected_indices"), [(2, range(7, 13)), (3, range(13, 14))])
def test_investor_can_read_later_pages(news_client, page, expected_indices):
    news_client.app.dependency_overrides[get_optional_user] = lambda: CurrentUser(
        1, "investor@example.com", "Investor", "investor"
    )
    response = news_client.get("/api/news", params={"page": page, "page_size": 6})

    assert response.status_code == 200
    body = response.json()
    assert (body["page"], body["page_size"], body["total"]) == (page, 6, 13)
    assert [item["title"] for item in body["items"]] == [
        f"Tin {index}" for index in expected_indices
    ]
