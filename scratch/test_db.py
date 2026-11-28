import os
import sys

# Ensure we can import from the app's directory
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
        total = session.query(Article).count()
        relevant = session.query(Article).filter(Article.is_relevant == True).count()
        print(f"Total articles: {total}")
        print(f"Relevant articles: {relevant}")
        
except Exception as e:
    print(f"Error: {e}")
