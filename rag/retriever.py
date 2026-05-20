"""
Retrieval-Augmented Generation (RAG) pipeline.

Flow
----
User query (str)
  │
  ▼
EmbeddingAgent.embed(query)                 → (384,) float32 vector
  │
  ▼
VectorStore.search(query_vec, top_k)        → [(article_id, score), ...]
  │
  ▼
DatabaseManager.get_articles_by_ids(ids)    → List[Article]
  │
  ▼
Build context string from summaries
  │
  ▼
Flan-T5 answer generation                   → final answer (str)
"""

from typing import Any, Dict, List, Optional, Tuple

import numpy as np

# PyTorch and Transformers may fail to load on some systems (e.g. Windows shm.dll issue)
HAS_TORCH = False
try:
    import torch
    from transformers import AutoTokenizer, AutoModelForSequenceClassification
    HAS_TORCH = True
except Exception as e:
    import logging
    logging.getLogger(__name__).warning(
        f"Failed to import PyTorch/Transformers. Cross-Encoder re-ranking is disabled: {e}"
    )

from embedding.embedder import EmbeddingAgent
from storage.db import DatabaseManager
from storage.vector_store import VectorStore
from utils.logger import get_logger
from utils.metrics import pipeline_metrics

logger = get_logger(__name__)


class VirtualChunkArticle:
    def __init__(self, original_article, chunk_text, chunk_index):
        self.id = f"{original_article.id}_{chunk_index}"
        self.url = original_article.url
        self.title = original_article.title
        self.source = original_article.source
        self.topic = original_article.topic
        self.summary = chunk_text
        self.cleaned_content = chunk_text
        self.published_at = original_article.published_at
        self.created_at = original_article.created_at
        self.keywords = original_article.keywords or []
        self.sentiment_score = original_article.sentiment_score
        self.sentiment_label = original_article.sentiment_label
        self.truth_score = original_article.truth_score
        self.importance_score = original_article.importance_score
        self.attention_score = original_article.attention_score
        self.meta = original_article.meta

    def to_dict(self):
        return {
            "id":              self.id,
            "url":             self.url,
            "title":           self.title,
            "source":          self.source,
            "topic":           self.topic,
            "summary":         self.summary,
            "published_at":    self.published_at.isoformat() if self.published_at else None,
            "created_at":      self.created_at.isoformat()   if self.created_at   else None,
            "keywords":        self.keywords,
            "sentiment_score": self.sentiment_score,
            "sentiment_label": self.sentiment_label,
            "truth_score":     self.truth_score,
            "importance_score": self.importance_score,
            "attention_score": self.attention_score,
            "meta":            self.meta if isinstance(self.meta, dict) else {},
        }


class BM25Retriever:
    """
    Lightweight, zero-dependency BM25 Retriever for ranking text articles.
    """
    def __init__(self, corpus: List[Dict[str, Any]], k1: float = 1.5, b: float = 0.75):
        self.corpus = corpus
        self.k1 = k1
        self.b = b
        self.corpus_size = len(corpus)
        self.doc_lengths = []
        self.doc_term_freqs = []
        self.vocab = set()
        self.idf = {}
        
        self._initialize()

    def _tokenize(self, text: str) -> List[str]:
        import re
        if not text:
            return []
        text = text.lower()
        return re.findall(r'\b[a-z0-9]+\b', text)

    def _initialize(self):
        nd = {}
        for doc in self.corpus:
            text = f"{doc.get('title') or ''} {doc.get('summary') or ''} {doc.get('cleaned_content') or ''}"
            tokens = self._tokenize(text)
            self.doc_lengths.append(len(tokens))
            
            freqs = {}
            for t in tokens:
                freqs[t] = freqs.get(t, 0) + 1
            self.doc_term_freqs.append(freqs)
            
            for t in freqs.keys():
                self.vocab.add(t)
                nd[t] = nd.get(t, 0) + 1
                
        self.avg_doc_len = np.mean(self.doc_lengths) if self.doc_lengths else 1.0
        
        for word, count in nd.items():
            self.idf[word] = float(np.log((self.corpus_size - count + 0.5) / (count + 0.5) + 1.0))

    def search(self, query: str, top_k: int = 20) -> List[Tuple[Dict[str, Any], float]]:
        if not self.corpus:
            return []
            
        query_tokens = self._tokenize(query)
        scores = np.zeros(self.corpus_size)
        
        for q in query_tokens:
            if q not in self.idf:
                continue
            idf_val = self.idf[q]
            for idx in range(self.corpus_size):
                tf = self.doc_term_freqs[idx].get(q, 0)
                doc_len = self.doc_lengths[idx]
                numerator = tf * (self.k1 + 1)
                denominator = tf + self.k1 * (1 - self.b + self.b * (doc_len / self.avg_doc_len))
                scores[idx] += idf_val * (numerator / denominator)
                
        top_indices = np.argsort(scores)[::-1][:top_k]
        results = []
        for idx in top_indices:
            if scores[idx] > 0.0:
                results.append((self.corpus[idx], float(scores[idx])))
        return results


class RAGRetriever:
    """
    Full RAG query pipeline with Hybrid Search (BM25 + FAISS Vector) and Cross-Encoder Re-ranking.

    Args:
        config       : Top-level pipeline config dict
        embedder     : Shared EmbeddingAgent instance
        vector_store : Shared VectorStore instance
        db           : Shared DatabaseManager instance
    """

    def __init__(
        self,
        config:       dict,
        embedder:     EmbeddingAgent,
        vector_store: VectorStore,
        db:           DatabaseManager,
    ):
        self.config       = config
        self.embedder     = embedder
        self.vector_store = vector_store
        self.db           = db

        api_cfg             = config.get("api", {})
        self.default_top_k  = int(api_cfg.get("rag_top_k", 5))

        model_cfg            = config.get("models", {})
        self.generator_model = model_cfg.get("rag_generator", "google/flan-t5-base")
        self._generator      = None   # Lazy load

        # Hybrid Search & Reranker configurations
        self.rerank_model_name = model_cfg.get("reranker", "cross-encoder/ms-marco-TinyBERT-L-2-v2")
        self._reranker         = None  # Lazy load

        hybrid_cfg = model_cfg.get("hybrid_search", {})
        self.hybrid_enabled   = hybrid_cfg.get("enabled", True)
        self.rrf_k            = int(hybrid_cfg.get("rrf_k", 60))
        self.candidate_limit  = int(hybrid_cfg.get("candidate_limit", 1000))
        self.rerank_limit     = int(hybrid_cfg.get("rerank_limit", 15))

    def _get_reranker(self):
        """Lazy-load the Cross-Encoder re-ranking model (CPU)."""
        if not HAS_TORCH:
            raise ImportError("PyTorch/Transformers is not available on this system.")

        if self._reranker is None:
            logger.info(f"Loading RAG Cross-Encoder: {self.rerank_model_name} (CPU) ...")
            tokenizer = AutoTokenizer.from_pretrained(self.rerank_model_name)
            model = AutoModelForSequenceClassification.from_pretrained(self.rerank_model_name)
            model.eval()
            model.to("cpu")
            self._reranker = (tokenizer, model)
            logger.info("RAG Cross-Encoder ready.")
        return self._reranker

    # ── Public API ────────────────────────────────────────────

    def retrieve(
        self,
        query: str,
        top_k: Optional[int] = None,
        start_date=None,
        end_date=None,
        sources: Optional[List[str]] = None,
        topics: Optional[List[str]] = None,
    ) -> List[Dict[str, Any]]:
        """
        Retrieve the *top_k* most relevant documents using Hybrid Search (BM25 + FAISS)
        and Cross-Encoder Re-ranking. Falls back to BM25-only if embeddings fail.
        """
        k = top_k or self.default_top_k

        # 1. FAISS Search
        query_vec = self.embedder.embed(query)
        
        vector_articles = []
        v_score_map = {}
        if query_vec is None:
            logger.warning("[RAG] Could not embed query (PyTorch/Transformers error) — skipping dense search, proceeding with BM25 only.")
        else:
            vector_k = max(k * 4, self.rerank_limit * 2)
            hits = self.vector_store.search(query_vec, top_k=vector_k)
            if hits:
                chunk_score_map = {chunk_id: score for chunk_id, score in hits}
                v_ids = list(set(chunk_id // 1000 for chunk_id in chunk_score_map.keys()))
                raw_vector_articles = self.db.get_articles_by_ids(v_ids)
                art_by_id = {art.id: art for art in raw_vector_articles}
                
                for chunk_id, score in hits:
                    art_id = chunk_id // 1000
                    chunk_idx = chunk_id % 1000
                    art = art_by_id.get(art_id)
                    if not art:
                        continue
                    if sources and art.source not in sources:
                        continue
                    if topics and art.topic not in topics:
                        continue
                        
                    chunks = art.meta.get("chunks") if isinstance(art.meta, dict) else None
                    if chunks and chunk_idx < len(chunks):
                        chunk_text = chunks[chunk_idx]
                    else:
                        chunk_text = art.summary or art.cleaned_content or ""
                        
                    virtual_art = VirtualChunkArticle(art, chunk_text, chunk_idx)
                    vector_articles.append(virtual_art)
                    v_score_map[virtual_art.id] = score
            
        # 2. BM25 Sparse Search
        bm25_articles = []
        b_score_map = {}
        if self.hybrid_enabled:
            recent_articles = self.db.get_recent_relevant_articles(
                limit=self.candidate_limit, sources=sources, topics=topics
            )
            if recent_articles:
                corpus = []
                for art in recent_articles:
                    chunks = art.meta.get("chunks") if isinstance(art.meta, dict) else None
                    if chunks:
                        for idx, chunk_text in enumerate(chunks):
                            virtual_art = VirtualChunkArticle(art, chunk_text, idx)
                            corpus.append({
                                "id": virtual_art.id,
                                "title": virtual_art.title,
                                "summary": virtual_art.summary,
                                "cleaned_content": virtual_art.cleaned_content,
                                "article_obj": virtual_art
                            })
                    else:
                        corpus.append({
                            "id": str(art.id),
                            "title": art.title,
                            "summary": art.summary,
                            "cleaned_content": art.cleaned_content,
                            "article_obj": art
                        })
                bm25_retriever = BM25Retriever(corpus)
                bm25_k = max(k * 4, self.rerank_limit * 2)
                bm25_hits = bm25_retriever.search(query, top_k=bm25_k)
                for item, score in bm25_hits:
                    bm25_articles.append(item["article_obj"])
                    b_score_map[item["id"]] = score
                    
        # 3. Reciprocal Rank Fusion (RRF)
        vector_ranks = {art.id: idx + 1 for idx, art in enumerate(vector_articles)}
        bm25_ranks = {art.id: idx + 1 for idx, art in enumerate(bm25_articles)}
        
        art_map = {}
        for art in vector_articles:
            art_map[art.id] = art
        for art in bm25_articles:
            art_map[art.id] = art
            
        rrf_scores = {}
        for art_id, art in art_map.items():
            v_rank = vector_ranks.get(art_id, None)
            b_rank = bm25_ranks.get(art_id, None)
            
            score = 0.0
            if v_rank is not None:
                score += 1.0 / (self.rrf_k + v_rank)
            if b_rank is not None:
                score += 1.0 / (self.rrf_k + b_rank)
            rrf_scores[art_id] = score
            
        # Sort candidates by RRF score descending
        fused_articles = [art_map[art_id] for art_id in rrf_scores]
        fused_articles.sort(key=lambda a: rrf_scores[a.id], reverse=True)
        
        # 3.5 Date Filtering
        filtered_articles = []
        for art in fused_articles:
            if start_date and art.published_at:
                if art.published_at < start_date:
                    continue
            if end_date and art.published_at:
                if art.published_at > end_date:
                    continue
            filtered_articles.append(art)
            
        # Keep top candidates for re-ranking
        candidates_to_rerank = filtered_articles[:self.rerank_limit]
        
        # 4. Cross-Encoder Re-ranking
        final_scores = {}
        if candidates_to_rerank and HAS_TORCH:
            try:
                tokenizer, ce_model = self._get_reranker()
                pairs = []
                for art in candidates_to_rerank:
                    text = f"{art.title or ''}: {art.summary or (art.cleaned_content or '')[:400]}"
                    pairs.append([query, text])
                    
                with torch.no_grad():
                    inputs = tokenizer(pairs, padding=True, truncation=True, max_length=512, return_tensors="pt")
                    logits = ce_model(**inputs).logits
                    scores = logits.squeeze(-1).tolist()
                    if not isinstance(scores, list):
                        scores = [scores]
                        
                for art, score in zip(candidates_to_rerank, scores):
                    # Sigmoid to normalize score to [0, 1] range
                    final_scores[art.id] = float(np.exp(score) / (1.0 + np.exp(score)))
                
                # Sort candidates by rerank score
                candidates_to_rerank.sort(key=lambda a: final_scores[a.id], reverse=True)
            except Exception as e:
                logger.error(f"[RAG] Re-ranking failed, falling back to RRF ordering: {e}")
                for art in candidates_to_rerank:
                    # Fallback score mapping based on RRF rank
                    final_scores[art.id] = v_score_map.get(art.id, 0.0) or (rrf_scores.get(art.id, 0.0) * 10.0)
        else:
            if candidates_to_rerank:
                logger.info("[RAG] PyTorch/Transformers not available or no candidates; using RRF rank ordering directly.")
                for art in candidates_to_rerank:
                    # Fallback score mapping based on RRF rank
                    final_scores[art.id] = v_score_map.get(art.id, 0.0) or (rrf_scores.get(art.id, 0.0) * 10.0)
                    
        # 5. Convert to dicts with similarity_score
        docs = []
        for art in candidates_to_rerank[:k]:
            doc_dict = art.to_dict()
            doc_dict["similarity_score"] = final_scores.get(art.id, 0.0)
            docs.append(doc_dict)
            
        return docs

    def query(
        self,
        question: str,
        top_k: Optional[int] = None,
        start_date=None,
        end_date=None,
        sources: Optional[List[str]] = None,
        topics: Optional[List[str]] = None,
    ) -> Dict[str, Any]:
        """
        Full RAG query: retrieve relevant docs → generate a grounded answer.

        Args:
            question : Natural-language question from the user
            top_k    : Override the default number of retrieved docs

        Returns a dict::
            {
                "answer":        str,
                "sources":       List[{title, url, source, similarity}],
                "retrieved_docs": List[article dicts],
                "query":         str,
            }
        """
        pipeline_metrics.start_timer("rag_query")

        docs = self.retrieve(
            question, top_k=top_k, start_date=start_date, end_date=end_date, sources=sources, topics=topics
        )

        if not docs:
            pipeline_metrics.stop_timer("rag_query")
            return {
                "answer": (
                    "I don't have enough information to answer this question. "
                    "The knowledge base may be empty or this topic has not been "
                    "indexed yet. Try running the ingestion pipeline first."
                ),
                "sources":        [],
                "retrieved_docs": [],
                "query":          question,
            }

        # Build context block from top summaries
        context_parts = []
        for i, doc in enumerate(docs, start=1):
            text = doc.get("summary") or (doc.get("cleaned_content") or "")[:400]
            if text:
                context_parts.append(
                    f"[{i}] {doc.get('source', 'unknown').upper()} — "
                    f"{doc.get('title', 'Untitled')}\n{text}"
                )

        context = "\n\n".join(context_parts)
        answer  = self._generate(question, context)

        elapsed = pipeline_metrics.stop_timer("rag_query")
        logger.info(
            f"[RAG] '{question[:60]}' answered in {elapsed:.2f}s "
            f"(docs={len(docs)})."
        )

        return {
            "answer": answer,
            "sources": [
                {
                    "title":      d.get("title"),
                    "url":        d.get("url"),
                    "source":     d.get("source"),
                    "similarity": round(d.get("similarity_score", 0.0), 4),
                }
                for d in docs
            ],
            "retrieved_docs": docs,
            "query": question,
        }

    # ── Answer generation ─────────────────────────────────────

    def _generate(self, question: str, context: str) -> str:
        """
        Generate a grounded answer with Flan-T5, falling back to Gemini API
        if PyTorch/local generation is not available.
        """
        prompt = (
            "Based on the information provided below, answer the question "
            "as clearly and concisely as possible.\n\n"
            f"Information:\n{context[:2_500]}\n\n"
            f"Question: {question}\n\n"
            "Answer:"
        )
        try:
            if HAS_TORCH:
                gen    = self._get_generator()
                result = gen(
                    prompt,
                    max_new_tokens = 300,
                    do_sample      = False,
                    truncation     = True,
                )
                return result[0]["generated_text"].strip()
            else:
                logger.info("[RAG] PyTorch not available, using Gemini API fallback generator ...")
                from rag.gemini_client import GeminiClient
                client = GeminiClient()
                if client.api_key:
                    sys_instruction = "You are a helpful assistant. Answer the question based on the provided context as clearly and concisely as possible."
                    ans = client.generate_content(prompt, system_instruction=sys_instruction)
                    if ans.startswith("Error:"):
                        raise ValueError(ans)
                    if ans.lower().startswith("answer:"):
                        ans = ans[7:].strip()
                    return ans
                else:
                    raise ValueError("Gemini API key is not configured.")
        except Exception as exc:
            logger.error(f"[RAG] Generation failed: {exc}")
            # Graceful degradation: summarise top context excerpt
            return (
                "Based on retrieved information:\n"
                + context[:600]
                + "\n\n(Full local generation unavailable.)"
            )

    def _get_generator(self):
        """Lazy-load Flan-T5 generation pipeline (CPU)."""
        if not HAS_TORCH:
            raise ImportError("PyTorch/Transformers is not available on this system.")

        if self._generator is None:
            logger.info(f"Loading RAG generator: {self.generator_model} (CPU) ...")
            from transformers import pipeline  # type: ignore
            self._generator = pipeline(
                "text2text-generation",
                model          = self.generator_model,
                device         = -1,         # CPU
                max_new_tokens = 300,
            )
            logger.info("RAG generator ready.")
        return self._generator
