"""Backend Diagnostics - Simple Version"""
import os, sys, json
from datetime import datetime, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

def sep(title=""):
    print("\n" + "="*70)
    if title:
        print(f"  {title}")

def check_env():
    sep("1. ENVIRONMENT CONFIG")
    from dotenv import load_dotenv
    load_dotenv()
    
    required = ['NEWS_API_KEY', 'GEMINI_API_KEY', 'REDIS_URL']
    missing = [v for v in required if not os.getenv(v)]

    db_ok = bool(os.getenv('DATABASE_URL') or os.getenv('DB_HOST'))
    if not db_ok:
        missing.append('DATABASE_URL or DB_HOST')

    for var in required:
        status = "OK" if os.getenv(var) else "MISSING"
        print(f"  {var:30} {status}")
    if db_ok:
        print(f"  {'DATABASE_URL / DB_HOST':30} OK")
    else:
        print(f"  {'DATABASE_URL / DB_HOST':30} MISSING")

    print(f"\n  Status: {'PASS' if not missing else 'FAIL'}")
    return not missing

def check_deps():
    sep("2. DEPENDENCIES")
    packages = ['flask', 'sqlalchemy', 'transformers', 'faiss', 'requests']
    missing = []
    
    for pkg in packages:
        try:
            __import__(pkg.replace('-', '_'))
            print(f"  {pkg:30} OK")
        except:
            print(f"  {pkg:30} MISSING")
            missing.append(pkg)
    
    print(f"\n  Status: {'PASS' if not missing else 'FAIL'}")
    return not missing

def check_db():
    sep("3. DATABASE")
    try:
        from storage.db import DatabaseManager
        import yaml
        from sqlalchemy import text
        
        with open("config.yaml", "r") as f:
            config = yaml.safe_load(f)
        
        db = DatabaseManager(config)
        
        # Test connection
        with db.engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        
        # Get stats
        with db.SessionFactory() as session:
            from storage.db import Article
            from sqlalchemy import func
            
            total = session.query(func.count(Article.id)).scalar()
            embedded = session.query(func.count(Article.id)).filter(Article.is_embedded == True).scalar()
            relevant = session.query(func.count(Article.id)).filter(Article.is_relevant == True).scalar()
            
            latest = session.query(Article).order_by(Article.created_at.desc()).first()
            age = "N/A"
            if latest:
                delta = datetime.utcnow() - latest.created_at
                age = f"{delta.days}d {delta.seconds//3600}h ago"
            
            print(f"  PostgreSQL:          CONNECTED")
            print(f"  Total articles:      {total}")
            print(f"  Embedded:            {embedded} ({embedded*100//total if total else 0}%)")
            print(f"  Relevant:            {relevant}")
            print(f"  Latest article:      {age}")
            print(f"\n  Status: PASS")
            return True
    except Exception as e:
        print(f"  ERROR: {str(e)}")
        print(f"  Status: FAIL")
        return False

def check_vector():
    sep("4. VECTOR STORE")
    try:
        import yaml
        with open("config.yaml", "r") as f:
            config = yaml.safe_load(f)
        
        index_path = Path(config['storage']['faiss']['index_path'])
        if index_path.exists():
            size = index_path.stat().st_size / (1024**2)
            print(f"  FAISS Index:         {size:.2f} MB")
            print(f"  Path:                {index_path}")
            print(f"  Status: PASS")
            return True
        else:
            print(f"  Status: WARNING (Index not yet created)")
            return False
    except Exception as e:
        print(f"  ERROR: {str(e)}")
        return False

def check_crawlers():
    sep("5. CRAWLER STATS")
    try:
        from storage.db import DatabaseManager, Article
        import yaml
        from sqlalchemy import func
        
        with open("config.yaml", "r") as f:
            config = yaml.safe_load(f)
        
        db = DatabaseManager(config)
        
        with db.SessionFactory() as session:
            cutoff_24h = datetime.utcnow() - timedelta(hours=24)
            new_24h = session.query(func.count(Article.id)).filter(
                Article.created_at >= cutoff_24h
            ).scalar()
            
            by_source = session.query(
                Article.source, func.count(Article.id)
            ).group_by(Article.source).all()
            
            print(f"  Articles (last 24h): {new_24h}")
            print(f"\n  By Source:")
            for source, count in sorted(by_source, key=lambda x: x[1], reverse=True):
                print(f"    {source:25} {count:6} articles")
            
            print(f"\n  Status: PASS")
            return True
    except Exception as e:
        print(f"  ERROR: {str(e)}")
        return False

def main():
    print("\n" + "="*70)
    print("  BACKEND DIAGNOSTICS")
    print("  " + datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S UTC"))
    print("="*70)
    
    checks = [
        ("Environment", check_env),
        ("Dependencies", check_deps),
        ("Database", check_db),
        ("Vector Store", check_vector),
        ("Crawlers", check_crawlers),
    ]
    
    results = {}
    for name, fn in checks:
        try:
            results[name] = fn()
        except Exception as e:
            print(f"  EXCEPTION: {str(e)}")
            results[name] = False
    
    sep("SUMMARY")
    passed = sum(1 for v in results.values() if v)
    print(f"  Passed: {passed}/{len(results)}")
    
    for name, status in results.items():
        sym = "PASS" if status else "FAIL"
        print(f"  {name:30} {sym}")
    
    if passed == len(results):
        print(f"\n  System is HEALTHY!")
    else:
        print(f"\n  Some checks failed. Review above.")
    print("="*70)

if __name__ == "__main__":
    main()
