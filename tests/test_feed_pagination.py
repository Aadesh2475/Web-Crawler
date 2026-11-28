import unittest
from datetime import datetime, timedelta
from types import SimpleNamespace

from utils.feed_pagination import cursor_for_article, decode_cursor
from utils.feed_ranking import article_rank_score, article_rank_key


class FeedCursorTests(unittest.TestCase):
    def setUp(self):
        self.as_of = datetime(2026, 11, 28, 12, 0, 0)
        self.article = SimpleNamespace(
            id=42,
            created_at=self.as_of - timedelta(hours=2),
            published_at=None,
            relevance_score=0.8,
            importance_score=0.6,
        )

    def test_default_cursor_round_trips_ordering_fields(self):
        token = cursor_for_article(self.article, "default", self.as_of, "query-a")

        cursor = decode_cursor(token, "query-a")

        self.assertEqual(cursor["id"], 42)
        self.assertEqual(
            cursor["rank_key"],
            article_rank_key(article_rank_score(self.article, self.as_of)),
        )
        self.assertEqual(cursor["created_at"], self.article.created_at)
        self.assertEqual(cursor["as_of"], self.as_of)

    def test_latest_cursor_uses_published_or_created_time(self):
        token = cursor_for_article(self.article, "latest", self.as_of, "query-a")

        cursor = decode_cursor(token, "query-a")

        self.assertEqual(cursor["sort_at"], self.article.created_at)

    def test_cursor_cannot_be_reused_with_different_filters(self):
        token = cursor_for_article(self.article, "default", self.as_of, "query-a")

        with self.assertRaises(ValueError):
            decode_cursor(token, "query-b")

    def test_malformed_cursor_is_rejected(self):
        with self.assertRaises(ValueError):
            decode_cursor("not-a-cursor", "query-a")


if __name__ == "__main__":
    unittest.main()
