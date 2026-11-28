"""Shared feed-ranking score for non-chronological article feeds."""

import math
from datetime import datetime
from typing import Any


WEIGHTS = {
    "relevance": 0.35,
    "importance": 0.25,
    "credibility": 0.15,
    "attention": 0.10,
    "freshness": 0.15,
}
FRESHNESS_HOURS = 72.0
RANK_SCORE_SCALE = 1_000_000_000_000


def _bounded_score(value: Any, default: float = 0.5) -> float:
    try:
        return min(1.0, max(0.0, float(value)))
    except (TypeError, ValueError):
        return default


def article_rank_score(article: Any, as_of: datetime) -> float:
    published_at = getattr(article, "published_at", None)
    created_at = getattr(article, "created_at", None) or as_of
    effective_at = published_at or created_at
    age_hours = max(0.0, (as_of - effective_at).total_seconds() / 3600.0)
    freshness = math.exp(-age_hours / FRESHNESS_HOURS)

    return (
        WEIGHTS["relevance"] * _bounded_score(getattr(article, "relevance_score", None))
        + WEIGHTS["importance"] * _bounded_score(getattr(article, "importance_score", None))
        + WEIGHTS["credibility"] * _bounded_score(getattr(article, "truth_score", None))
        + WEIGHTS["attention"] * _bounded_score(getattr(article, "attention_score", None))
        + WEIGHTS["freshness"] * freshness
    )


def article_rank_expression(article_model: Any, as_of: datetime) -> Any:
    from sqlalchemy import func

    effective_at = func.coalesce(article_model.published_at, article_model.created_at)
    age_hours = func.greatest(
        0.0,
        func.extract("epoch", as_of - effective_at) / 3600.0,
    )
    freshness = func.exp(-age_hours / FRESHNESS_HOURS)

    def bounded(column: Any) -> Any:
        return func.greatest(0.0, func.least(1.0, func.coalesce(column, 0.5)))

    return (
        WEIGHTS["relevance"] * bounded(article_model.relevance_score)
        + WEIGHTS["importance"] * bounded(article_model.importance_score)
        + WEIGHTS["credibility"] * bounded(article_model.truth_score)
        + WEIGHTS["attention"] * bounded(article_model.attention_score)
        + WEIGHTS["freshness"] * freshness
    )


def article_rank_key_expression(article_model: Any, as_of: datetime) -> Any:
    from sqlalchemy import BigInteger, cast, func

    return cast(
        func.round(article_rank_expression(article_model, as_of) * RANK_SCORE_SCALE),
        BigInteger,
    )


def article_rank_key(score: float) -> int:
    bounded_score = _bounded_score(score)
    return int(math.floor(bounded_score * RANK_SCORE_SCALE + 0.5))
