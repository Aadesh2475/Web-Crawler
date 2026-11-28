import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

try:
    from dotenv import load_dotenv
    load_dotenv(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), '.env'))
    
    from storage.db import DatabaseManager
    import yaml

    with open("config.yaml", "r") as f:
        config = yaml.safe_load(f)

    db = DatabaseManager(config)
    
    with db.SessionFactory() as session:
        from storage.db import Article
        arts = session.query(Article).limit(5).all()
        for a in arts:
            meta = a.meta or {}
            ents = meta.get("entities", {})
            ent_count = sum(len(v) for v in ents.values()) if isinstance(ents, dict) else 0
            print(f"Article {a.id}: {ent_count} entities")
        
except Exception as e:
    print(f"Error: {e}")
