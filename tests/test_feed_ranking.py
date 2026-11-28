import unittest
from datetime import datetime, timedelta
from types import SimpleNamespace

from utils.feed_ranking import article_rank_score


class FeedRankingTests(unittest.TestCase):
    def setUp(self):
        self.as_of = datetime(2026, 11, 28, 12, 0)

    def article(self, **overrides):
        values = {
            "created_at": self.as_of - timedelta(hours=12),
            "published_at": None,
            "relevance_score": 0.5,
            "importance_score": 0.5,
            "truth_score": 0.5,
            "attention_score": 0.5,
        }
        values.update(overrides)
        return SimpleNamespace(**values)

    def test_quality_signals_raise_rank_score(self):
        low_quality = self.article(
            relevance_score=0.2,
            importance_score=0.2,
            truth_score=0.2,
            attention_score=0.2,
        )
        high_quality = self.article(
            relevance_score=0.9,
            importance_score=0.8,
            truth_score=0.9,
            attention_score=0.7,
        )

        self.assertGreater(
            article_rank_score(high_quality, self.as_of),
            article_rank_score(low_quality, self.as_of),
        )

    def test_freshness_decays_over_time(self):
        fresh = self.article(created_at=self.as_of)
        older = self.article(created_at=self.as_of - timedelta(days=3))

        self.assertGreater(
            article_rank_score(fresh, self.as_of),
            article_rank_score(older, self.as_of),
        )

    def test_scores_are_clamped_and_missing_signals_use_neutral_defaults(self):
        article = self.article(
            relevance_score=4,
            importance_score=-2,
            truth_score=None,
            attention_score=None,
        )

        score = article_rank_score(article, self.as_of)

        self.assertGreaterEqual(score, 0)
        self.assertLessEqual(score, 1)


if __name__ == "__main__":
    unittest.main()
