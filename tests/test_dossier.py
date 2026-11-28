import tempfile
import unittest
from pathlib import Path

import numpy as np

from processing.dossier import DossierEngine
from storage.vector_store import VectorStore


class FakeArticle:
    id = 303
    source = "dossier"
    raw_content = "The uploaded report documents a supply shortage."
    meta = {"filename": "report.txt", "chunk_index": 0}

    def to_dict(self):
        return {
            "id": self.id,
            "source": self.source,
            "raw_content": self.raw_content,
            "meta": self.meta,
            "title": "report.txt [Part 1/1]",
            "url": "dossier://report/0",
        }


class FakeDatabase:
    def get_embedded_article_ids_by_source(self, source):
        return [303] if source == "dossier" else []

    def get_articles_by_ids(self, ids):
        return [FakeArticle()] if 303 in ids else []

    def mark_as_embedded(self, ids):
        pass


class FakeEmbedder:
    def embed(self, _question):
        return np.array([1.0, 0.0], dtype=np.float32)

    def embed_batch(self, texts):
        return np.tile(np.array([[0.0, 1.0]], dtype=np.float32), (len(texts), 1))


class DossierRetrievalTests(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        config = {
            "storage": {
                "faiss": {
                    "index_path": str(Path(self.temp_dir.name) / "index"),
                    "embedding_dim": 2,
                }
            }
        }
        self.vector_store = VectorStore(config)
        embeddings = np.array(
            [[1.0, 0.0], [0.99, 0.01], [0.0, 1.0]],
            dtype=np.float32,
        )
        self.vector_store.add(embeddings, [101, 202, 303])

    def tearDown(self):
        self.temp_dir.cleanup()

    def test_search_only_returns_allowed_dossier_ids(self):
        hits = self.vector_store.search(
            np.array([1.0, 0.0], dtype=np.float32),
            top_k=15,
            allowed_ids=[303],
        )

        self.assertEqual([article_id for article_id, _ in hits], [303])

    def test_index_loads_without_separate_mapping_file(self):
        second_store = VectorStore({
            "storage": {
                "faiss": {
                    "index_path": str(Path(self.temp_dir.name) / "index"),
                    "embedding_dim": 2,
                }
            }
        })

        self.assertEqual(second_store.total, 3)
        self.assertEqual(second_store.missing_ids([101, 303]), [])

    def test_query_rebuilds_missing_dossier_vectors_from_database(self):
        empty_store = VectorStore({
            "storage": {
                "faiss": {
                    "index_path": str(Path(self.temp_dir.name) / "empty-index"),
                    "embedding_dim": 2,
                }
            }
        })
        engine = DossierEngine(FakeDatabase())
        generated = {}

        def generate_local_answer(question, context):
            generated["context"] = context
            return "The report identifies a supply shortage."

        result = engine.query_dossiers(
            "What risk does the report identify?",
            FakeEmbedder(),
            empty_store,
            generate_local_answer,
        )

        self.assertEqual(empty_store.total, 1)
        self.assertEqual(result["answer"], "The report identifies a supply shortage.")
        self.assertIn("supply shortage", generated["context"])

    def test_dossier_query_uses_filtered_chunks(self):
        engine = DossierEngine(FakeDatabase())
        generated = {}

        def generate_local_answer(question, context):
            generated["question"] = question
            generated["context"] = context
            return "The report identifies a supply shortage."

        result = engine.query_dossiers(
            "What risk does the report identify?",
            FakeEmbedder(),
            self.vector_store,
            generate_local_answer,
        )

        self.assertEqual(result["answer"], "The report identifies a supply shortage.")
        self.assertEqual([source["source"] for source in result["sources"]], ["report.txt"])
        self.assertIn("supply shortage", generated["context"])
        self.assertIn("What risk does the report identify?", generated["question"])


class LocalAnswerGenerationTests(unittest.TestCase):
    def test_local_generator_receives_question_and_retrieved_context(self):
        from rag.retriever import RAGRetriever

        retriever = RAGRetriever({}, object(), object(), object())
        calls = {}

        def local_generator(prompt, **options):
            calls["prompt"] = prompt
            calls["options"] = options
            return [{"generated_text": "The local model found a supply shortage."}]

        retriever._get_generator = lambda: local_generator
        answer = retriever.generate_local_answer(
            "What is the risk?",
            "Evidence: The report records a supply shortage.",
        )

        self.assertEqual(answer, "The local model found a supply shortage.")
        self.assertIn("What is the risk?", calls["prompt"])
        self.assertIn("Evidence: The report records a supply shortage.", calls["prompt"])
        self.assertEqual(calls["options"]["do_sample"], False)

    def test_idle_timeout_releases_generator_after_answer(self):
        from rag.retriever import RAGRetriever

        retriever = RAGRetriever({}, object(), object(), object())
        retriever.generator_idle_seconds = 0
        generator = lambda _prompt, **_options: [{"generated_text": "Local answer."}]

        def get_generator():
            retriever._generator = generator
            return generator

        retriever._get_generator = get_generator

        self.assertEqual(
            retriever.generate_local_answer("Question?", "Evidence."),
            "Local answer.",
        )
        self.assertIsNone(retriever._generator)


if __name__ == "__main__":
    unittest.main()
