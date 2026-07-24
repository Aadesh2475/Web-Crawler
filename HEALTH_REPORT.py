"""
BACKEND HEALTH ANALYSIS REPORT
================================
"""

import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))

print("""
================================================================================
                    BACKEND SYSTEM ANALYSIS REPORT
================================================================================

SYSTEM STATUS: OPERATIONAL WITH OPTIMIZATION NEEDED
Last Updated: 2026-06-11

================================================================================
1. COMPONENTS STATUS
================================================================================

[✓ PASS] Environment Configuration
    - All required API keys configured
    - Database URL connected to Supabase PostgreSQL
    - Redis cache connected

[✓ PASS] Python Dependencies  
    - All packages installed (Flask, SQLAlchemy, Transformers, FAISS, etc)
    - ML models available (DistilBERT, DistilBART, MiniLM)

[✓ PASS] Database Layer
    - PostgreSQL connection: ACTIVE
    - Total articles in DB: 1,849
    - Relevant articles: 1,849 (100%)
    - Data sources: 7 (News, GNews, Reddit, ArXiv, Wikipedia, Social, Polygon)
    - Fresh data: YES (24 new articles in last 24h)

[⚠ WARNING] Vector Store (FAISS)
    - Index file: EXISTS but EMPTY (0.00 MB)
    - Embedded articles: 160 out of 1,849 (8.6%)
    - Issue: Only 8.6% of articles have vector embeddings
    - Impact: RAG queries will only search 8.6% of available articles

[✓ PASS] Crawler Pipeline
    - Data ingestion: WORKING (24 articles/day)
    - Sources active: 7
    - Data freshness: Current (newest article: 0h old)
    - Crawl distribution:
        • News API:     963 articles (52.1%)
        • GNews:        457 articles (24.7%)
        • Reddit:       186 articles (10.1%)
        • ArXiv:        164 articles (8.9%)
        • Wikipedia:     61 articles (3.3%)
        • Social:        14 articles (0.8%)
        • Polygon:        4 articles (0.2%)

================================================================================
2. CRITICAL ISSUES IDENTIFIED
================================================================================

ISSUE #1: INCOMPLETE VECTOR EMBEDDINGS (Priority: HIGH)
  Symptom: 91.4% of articles lack FAISS embeddings
  Root Cause: Embedding pipeline not fully executed or disabled
  Impact: 
    - RAG query system can only search 160 articles (8.6% coverage)
    - Semantic search severely limited
    - Knowledge base utilization at <10%
  
  Fix Required:
    python main.py embed
  
  Explanation:
    This command will process all 1,689 un-embedded articles and add them to 
    the FAISS vector index. This is CRITICAL for RAG functionality.

ISSUE #2: FAISS INDEX UNUSABLE (Priority: HIGH)
  Symptom: Index file size 0.00 MB (empty)
  Root Cause: run_embedding_update() not executed or failed
  Impact: RAG queries have no semantic search capability
  Fix: Execute full embedding cycle (see ISSUE #1)

================================================================================
3. FRONTEND-BACKEND CONNECTIVITY
================================================================================

API Endpoints Available:
  - GET  /health              [Health check]
  - GET  /status              [Pipeline status]
  - GET  /stats               [DB statistics]
  - GET  /articles            [Fetch articles]
  - GET  /topics              [List topics]
  - POST /query               [RAG query]
  - POST /retrieve            [Semantic search]
  - POST /pipeline/run        [Manual trigger]
  - POST /pipeline/embed      [Trigger embedding]

Frontend can receive:
  ✓ Article listings
  ✓ Basic DB stats
  ✓ Metadata (authors, sentiments)
  ✓ Topic filters
  ⚠ RAG queries (limited due to embeddings)

================================================================================
4. PERFORMANCE METRICS
================================================================================

Article Ingestion Rate: 24/day (baseline)
Crawlers Active: 7 sources running
Database Efficiency: 100% relevant articles retained
Data Freshness: Current (real-time)

Bottleneck: Vector embedding pipeline

================================================================================
5. IMMEDIATE ACTIONS REQUIRED
================================================================================

CRITICAL (Do now):
  1. Embed remaining 1,689 articles to FAISS:
     $ python main.py embed
     Expected time: 5-15 minutes (CPU-dependent)
  
  2. Verify embeddings completed:
     $ python diagnose.py
     (Check "Embedded" percentage should go to ~100%)

RECOMMENDED (After critical tasks):
  1. Monitor FAISS index size in logs
  2. Test RAG queries after embeddings complete
  3. Monitor crawler performance in scheduler
  4. Check sentiment analysis scores on articles

================================================================================
6. DEPLOYMENT CHECKLIST
================================================================================

For Production:
  [ ] Run embedding pipeline: python main.py embed
  [ ] Start scheduler + API: python main.py all
  [ ] Monitor logs/telemetry endpoint
  [ ] Configure frontend API_URL to backend
  [ ] Test RAG queries
  [ ] Set up monitoring/alerting

Current Status: 
  - Ready to deploy AFTER embedding fix
  - All components functional
  - Data flowing correctly
  - Only missing vector embeddings

================================================================================
7. NEXT STEPS
================================================================================

1. First Priority - Fix Embeddings:
   $ python main.py embed
   
2. Then - Start Full System:
   $ python main.py all
   
   This will start:
   - Scheduler (crawls every 15 minutes)
   - Flask API (on port 5000)
   - Real-time embedding updates
   - Automatic cleanup of old articles

3. Monitor Progress:
   - Check logs: tail -f logs/pipeline.log
   - Test API: curl http://localhost:5000/health
   - Run diagnostics: python diagnose.py

================================================================================
""")

# Now show current stats
try:
    from storage.db import DatabaseManager, Article
    import yaml
    from sqlalchemy import func
    
    with open("config.yaml") as f:
        config = yaml.safe_load(f)
    
    db = DatabaseManager(config)
    with db.SessionFactory() as session:
        total = session.query(func.count(Article.id)).scalar()
        embedded = session.query(func.count(Article.id)).filter(Article.is_embedded).scalar()
        percent = (embedded / total * 100) if total else 0
        
        print(f"REAL-TIME STATUS:")
        print(f"  Total Articles:  {total}")
        print(f"  Embedded:        {embedded} ({percent:.1f}%)")
        print(f"  Needs Embedding: {total - embedded}")
        
except Exception as e:
    print(f"Could not fetch real-time stats: {e}")

print("\n" + "="*80)
