"""
Highly optimized backfill script to enrich existing articles with NER entities from their titles.
Processes recent articles first to instantly populate the dashboard metrics.
"""

import os
import sys
from pathlib import Path
from datetime import datetime, timedelta
from dotenv import load_dotenv

# Environment & path setup
load_dotenv()
sys.path.insert(0, str(Path(__file__).parent))

from storage.db import DatabaseManager, Article
from filtering.content_filter import ContentFilter
from sqlalchemy.orm.attributes import flag_modified
from utils.logger import get_logger

logger = get_logger("backfill")

def main():
    print("Initializing Database Manager...", flush=True)
    db = DatabaseManager({})
    cf = ContentFilter({})

    print("Fetching relevant articles from Supabase...", flush=True)
    with db.SessionFactory() as session:
        # Fetch articles sorted by creation time DESC so recent ones are updated first
        articles = session.query(Article).filter(Article.is_relevant == True).order_by(Article.created_at.desc()).all()
        total = len(articles)
        print(f"Found {total} relevant articles in database.", flush=True)

        updated_count = 0
        for i, art in enumerate(articles, 1):
            title = art.title or ""
            meta = art.meta or {}
            
            # Enrich if entities are missing or empty
            if "entities" not in meta or not meta["entities"]:
                # Parse title for ultra-fast high-quality entity extraction
                entities = cf._extract_entities(title)
                meta["entities"] = entities
                
                if "bias" not in meta:
                    meta["bias"] = "Center / Unbiased"
                
                art.meta = meta
                # Explicitly flag JSON column as modified for SQLAlchemy
                flag_modified(art, "meta")
                session.add(art)
                updated_count += 1
                
            if i % 50 == 0:
                session.commit()
                print(f"Processed {i}/{total} articles... (updated {updated_count} so far)", flush=True)

        session.commit()
        print(f"\n[SUCCESS] Backfill complete! Processed {total} articles, enriched {updated_count} articles with entities.", flush=True)

if __name__ == "__main__":
    main()
