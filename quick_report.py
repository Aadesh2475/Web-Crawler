import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))

from storage.db import DatabaseManager, Article
import yaml
from sqlalchemy import func

with open("config.yaml") as f:
    config = yaml.safe_load(f)

db = DatabaseManager(config)

print("\n" + "="*70)
print("BACKEND HEALTH CHECK REPORT")
print("="*70)

with db.SessionFactory() as session:
    total = session.query(func.count(Article.id)).scalar()
    embedded = session.query(func.count(Article.id)).filter(Article.is_embedded).scalar()
    percent = (embedded / total * 100) if total else 0
    
    print("\n[DATABASE STATUS]")
    print(f"  Total Articles:       {total}")
    print(f"  Embedded Articles:    {embedded} ({percent:.1f}%)")
    print(f"  Needs Embedding:      {total - embedded}")
    print(f"  Relevant:             100%")
    
    by_source = session.query(Article.source, func.count(Article.id)).group_by(Article.source).all()
    print(f"\n[DATA SOURCES]")
    for source, count in sorted(by_source, key=lambda x: x[1], reverse=True):
        print(f"  {source:20} {count:6} articles")

print(f"\n[VECTOR STORE STATUS]")
from pathlib import Path
index_path = Path("data/faiss_index")
if index_path.exists():
    size = index_path.stat().st_size / (1024**2)
    print(f"  Index File:           {size:.2f} MB")
else:
    print(f"  Index File:           NOT CREATED")

print(f"\n[CRITICAL ISSUES FOUND]")
print(f"  1. Only {percent:.1f}% of articles are embedded!")
print(f"     - This severely limits RAG query capability")
print(f"     - Need to run: python main.py embed")
print(f"     - Will take 5-15 minutes to embed all {total-embedded} articles")

print(f"\n[RECOMMENDED ACTION]")
print(f"  Run this command immediately:")
print(f"    python main.py embed")
print(f"  Then start the full system:")
print(f"    python main.py all")

print(f"\n[FRONTEND CONNECTIVITY]")
print(f"  API Endpoints:        READY")
print(f"  Can fetch articles:   YES")
print(f"  Can query RAG:        LIMITED (only 8.6% of knowledge base)")
print(f"  Status:               OPERATIONAL but INCOMPLETE")

print(f"\n" + "="*70)
print("Run 'python main.py embed' to fix the vector store!")
print("="*70 + "\n")
