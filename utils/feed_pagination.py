"""Opaque cursor helpers for stable feed pagination."""

import base64
import json
from datetime import datetime
from typing import Any, Dict

from utils.feed_ranking import RANK_SCORE_SCALE, article_rank_key, article_rank_score


def encode_cursor(payload: Dict[str, Any]) -> str:
    serialized = json.dumps(payload, sort_keys=True, separators=(",", ":")).encode("utf-8")
    return base64.urlsafe_b64encode(serialized).decode("ascii").rstrip("=")


def decode_cursor(token: str, query_fingerprint: str) -> Dict[str, Any]:
    if not token or len(token) > 2048:
        raise ValueError("Invalid feed cursor.")

    try:
        padded = token + "=" * (-len(token) % 4)
        payload = json.loads(base64.urlsafe_b64decode(padded.encode("ascii")))
        if not isinstance(payload, dict) or payload.get("v") != 2:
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
        if "rank_key" in payload:
            rank_key = payload["rank_key"]
            if (
                isinstance(rank_key, bool)
                or not isinstance(rank_key, int)
                or not 0 <= rank_key <= RANK_SCORE_SCALE
            ):
                raise ValueError
            payload["rank_key"] = rank_key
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
    rank_key: int | None = None,
) -> str:
    payload: Dict[str, Any] = {
        "v": 2,
        "query": query_fingerprint,
        "as_of": as_of.isoformat(),
        "created_at": article.created_at.isoformat(),
        "id": article.id,
    }

    if sort_by == "latest":
        payload["sort_at"] = (article.published_at or article.created_at).isoformat()
    else:
        key = rank_key
        if key is None:
            key = getattr(article, "_feed_rank_key", None)
        if key is None:
            key = article_rank_key(article_rank_score(article, as_of))
        payload["rank_key"] = int(key)
        payload["sort_at"] = (article.published_at or article.created_at).isoformat()

    return encode_cursor(payload)
