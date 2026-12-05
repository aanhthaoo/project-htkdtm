"""Kiểm thử đơn vị: đổi điểm cảm xúc trung bình của ngành thành nhãn (không cần Docker)."""

import pytest

from app.routers.tv3.market_sectors import (
    SENTIMENT_NEGATIVE,
    SENTIMENT_POSITIVE,
    sentiment_label,
)


@pytest.mark.parametrize(
    ("score", "label"),
    [
        (None, None),
        (0.0, "neutral"),
        (0.05, "neutral"),
        (-0.05, "neutral"),
        (SENTIMENT_POSITIVE, "positive"),
        (0.8, "positive"),
        (SENTIMENT_NEGATIVE, "negative"),
        (-0.8, "negative"),
    ],
)
def test_sentiment_label(score, label):
    assert sentiment_label(score) == label


def test_thresholds_are_symmetric():
    assert SENTIMENT_NEGATIVE == -SENTIMENT_POSITIVE
