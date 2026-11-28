"""Opaque cursor helpers for stable feed pagination."""

import base64
import json
import math
from datetime import datetime, timedelta
from typing import Any, Dict

from utils.feed_ranking import article_rank_score


def encode_cursor(payload: Dict[str, Any]) -> str:
    serialized = json.dumps(payload, sort_keys=True, separators=(",", ":")).encode("utf-8")
    return base64.urlsafe_b64encode(serialized).decode("ascii").rstrip("=")


def decode_cursor(token: str, query_fingerprint: str) -> Dict[str, Any]:
    if not token or len(token) > 2048:
        raise ValueError("Invalid feed cursor.")

    try:
        padded = token + "=" * (-len(token) % 4)
        payload = json.loads(base64.urlsafe_b64decode(padded.encode("ascii")))
        if not isinstance(payload, dict) or payload.get("v") != 1:
            raise ValueError
        if payload.get("query") != query_fingerprint:
            raise ValueError

        as_of = datetime.fromisoformat(payload["as_of"])
        created_at = datetime.fromisoformat(payload["created_at"])
        article_id = int(payload["id"])
        if article_id < 1:
            raise ValueError
        if as_of.tzinfo is not None or created_at.tzinfo is not None:
            raise ValueError

        payload["as_of"] = as_of
        payload["created_at"] = created_at
        payload["id"] = article_id
        if "sort_at" in payload:
            payload["sort_at"] = datetime.fromisoformat(payload["sort_at"])
            if payload["sort_at"].tzinfo is not None:
                raise ValueError
        if "rank_score" in payload:
            payload["rank_score"] = float(payload["rank_score"])
            if not math.isfinite(payload["rank_score"]) or not 0 <= payload["rank_score"] <= 1:
                raise ValueError
        if "priority" in payload:
            payload["priority"] = int(payload["priority"])
            if payload["priority"] not in (0, 1):
                raise ValueError
        return payload
    except (KeyError, TypeError, UnicodeDecodeError, json.JSONDecodeError, ValueError) as exc:
        raise ValueError("Invalid feed cursor for these filters.") from exc


def cursor_for_article(
    article: Any,
    sort_by: str,
    as_of: datetime,
    query_fingerprint: str,
    rank_score: float | None = None,
) -> str:
    payload: Dict[str, Any] = {
        "v": 1,
        "query": query_fingerprint,
        "as_of": as_of.isoformat(),
        "created_at": article.created_at.isoformat(),
        "id": article.id,
    }

    if sort_by == "latest":
        payload["sort_at"] = (article.published_at or article.created_at).isoformat()
    else:
        score = rank_score
        if score is None:
            score = getattr(article, "_feed_rank_score", None)
        if score is None:
            score = article_rank_score(article, as_of)
        payload["rank_score"] = float(score)
        payload["sort_at"] = (article.published_at or article.created_at).isoformat()

    return encode_cursor(payload)
