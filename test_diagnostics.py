"""
Comprehensive Backend Diagnostics Script
Checks:
1. Database connectivity
2. API health
3. Data crawling efficiency
4. Frontend-Backend communication
"""

import os
import sys
import json
import time
from datetime import datetime, timedelta
from pathlib import Path

# Set UTF-8 encoding
import io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

# Add project to path
sys.path.insert(0, str(Path(__file__).parent))

def separator(title=""):
    print("\n" + "="*70)
    if title:
        print(f"  {title}")
        print("="*70)

def check_env():
    """Check environment setup"""
    separator("1. ENVIRONMENT CONFIGURATION")
    
    required_vars = [
        'DATABASE_URL', 'NEWS_API_KEY', 'GEMINI_API_KEY', 
        'REDIS_URL', 'GOOGLE_CLIENT_ID'
    ]
    
    from dotenv import load_dotenv
    load_dotenv()
    
    missing = []
    for var in required_vars:
        val = os.getenv(var)
        status = "[OK]" if val else "[MISSING]"
        if not val:
            missing.append(var)
        print(f"  {var:30} {status}")
    
    if missing:
        print(f"\n  Warning: Missing {', '.join(missing)}")
        return False
    print("\n  [OK] All environment variables configured")
    return True

def check_dependencies():
    """Check Python dependencies"""
    separator("2. PYTHON DEPENDENCIES")
    
    required_packages = [
        'flask', 'sqlalchemy', 'psycopg2', 'transformers', 
        'faiss', 'sentence_transformers', 'requests', 'yaml'
    ]
    
    missing = []
    for pkg in required_packages:
        try:
            __import__(pkg.replace('-', '_'))
            print(f"  ✓ {pkg:30} OK")
        except ImportError:
            print(f"  ✗ {pkg:30} MISSING")
            missing.append(pkg)
    
    if missing:
        print(f"\n  ⚠ Run: pip install {' '.join(missing)}")
        return False
    print("\n  ✓ All dependencies installed")
    return True

def check_database():
    """Check database connection"""
    separator("3. DATABASE CONNECTIVITY")
    
    try:
        from storage.db import DatabaseManager
        from utils.logger import get_logger
        import yaml
        
        logger = get_logger(__name__)
        
        # Load config
        with open("config.yaml", "r") as f:
            config = yaml.safe_load(f)
        
        # Try to connect
        db = DatabaseManager(config)
        engine = db.engine
        
        # Test connection
        with engine.connect() as conn:
            result = conn.execute("SELECT 1")
            print(f"  ✓ PostgreSQL Connection: SUCCESS")
            print(f"    Database: {config['storage']['postgres']['database']}")
            print(f"    Host: {config['storage']['postgres']['host']}")
            
        # Check tables
        inspector = db.inspector
        tables = inspector.get_table_names()
        print(f"\n  Tables ({len(tables)}):")
        for table in tables:
            count = db.get_table_count(table)
            print(f"    - {table:30} {count:>8} rows")
        
        # Check articles stats
        with db.SessionFactory() as session:
            from storage.db import Article
            from sqlalchemy import func
            
            total = session.query(func.count(Article.id)).scalar()
            embedded = session.query(func.count(Article.id)).filter(Article.is_embedded == True).scalar()
            relevant = session.query(func.count(Article.id)).filter(Article.is_relevant == True).scalar()
            
            print(f"\n  Article Stats:")
            print(f"    - Total articles:     {total}")
            print(f"    - Embedded:           {embedded} ({embedded/total*100:.1f}% if total > 0 else 0)")
            print(f"    - Relevant:           {relevant}")
            
            # Check data freshness
            latest = session.query(Article).order_by(Article.created_at.desc()).first()
            if latest:
                delta = datetime.utcnow() - latest.created_at
                print(f"    - Latest article:     {delta.days}d {delta.seconds//3600}h ago")
        
        print("\n  ✓ Database fully operational")
        return True
        
    except Exception as e:
        print(f"  ✗ Database Connection FAILED")
        print(f"    Error: {str(e)}")
        return False

def check_redis():
    """Check Redis cache"""
    separator("4. REDIS CACHE")
    
    try:
        from utils.redis_client import redis_client
        
        # Ping Redis
        redis_client.ping()
        print(f"  ✓ Redis Connection: SUCCESS")
        
        # Check cached keys
        keys = redis_client.keys("*")[:10]
        print(f"  Cached keys: {len(keys)}")
        for key in keys:
            ttl = redis_client.ttl(key)
            print(f"    - {key}: TTL {ttl}s")
        
        return True
        
    except Exception as e:
        print(f"  ⚠ Redis Connection: {str(e)}")
        return False

def check_vector_store():
    """Check FAISS vector index"""
    separator("5. VECTOR STORE (FAISS)")
    
    try:
        from storage.vector_store import VectorStore
        import yaml
        
        with open("config.yaml", "r") as f:
            config = yaml.safe_load(f)
        
        vs = VectorStore(config)
        
        index_path = Path(config['storage']['faiss']['index_path'])
        if index_path.exists():
            size = index_path.stat().st_size / (1024**2)  # MB
            print(f"  ✓ FAISS Index exists: {size:.2f} MB")
            print(f"    Path: {index_path}")
            
            # Get index stats
            if hasattr(vs, 'index'):
                print(f"    Vectors indexed: {vs.index.ntotal if vs.index else 0}")
        else:
            print(f"  ⚠ FAISS Index not yet created")
        
        return True
        
    except Exception as e:
        print(f"  ✗ Vector Store Error: {str(e)}")
        return False

def check_api():
    """Check API health"""
    separator("6. API HEALTH CHECK")
    
    try:
        import requests
        import time
        
        # Give it a moment in case something is starting
        base_url = "http://localhost:5000"
        
        # Try health endpoint
        try:
            resp = requests.get(f"{base_url}/health", timeout=5)
            if resp.status_code == 200:
                print(f"  ✓ API Health: {resp.status_code}")
                print(f"    Response: {resp.json().get('data', {})}")
            else:
                print(f"  ✗ API responded with: {resp.status_code}")
        except requests.exceptions.ConnectionError:
            print(f"  ⚠ API not running on {base_url}")
            print(f"    Start with: python main.py api")
            return False
        
        return True
        
    except Exception as e:
        print(f"  ⚠ API Check skipped: {str(e)}")
        return False

def check_crawlers():
    """Check crawler efficiency"""
    separator("7. CRAWLER STATS")
    
    try:
        from storage.db import DatabaseManager, Article
        import yaml
        from datetime import datetime, timedelta
        from sqlalchemy import func
        
        with open("config.yaml", "r") as f:
            config = yaml.safe_load(f)
        
        db = DatabaseManager(config)
        
        with db.SessionFactory() as session:
            # Last 24h stats
            cutoff_24h = datetime.utcnow() - timedelta(hours=24)
            new_24h = session.query(func.count(Article.id)).filter(
                Article.created_at >= cutoff_24h
            ).scalar()
            
            # By source
            by_source = session.query(
                Article.source, 
                func.count(Article.id)
            ).group_by(Article.source).all()
            
            # By topic
            by_topic = session.query(
                Article.topic,
                func.count(Article.id)
            ).group_by(Article.topic).all()
            
            print(f"  Articles added (last 24h): {new_24h}")
            
            print(f"\n  By Source:")
            for source, count in sorted(by_source, key=lambda x: x[1], reverse=True):
                print(f"    - {source:20} {count:>6} articles")
            
            print(f"\n  By Topic:")
            for topic, count in sorted(by_topic, key=lambda x: x[1], reverse=True)[:5]:
                print(f"    - {topic:30} {count:>6} articles")
        
        return True
        
    except Exception as e:
        print(f"  ✗ Crawler Stats Error: {str(e)}")
        return False

def check_frontend():
    """Check frontend connectivity"""
    separator("8. FRONTEND CONNECTIVITY")
    
    try:
        import requests
        
        base_url = "http://localhost:5000"
        
        # Try fetching articles endpoint
        try:
            resp = requests.get(f"{base_url}/articles?limit=5", timeout=5)
            if resp.status_code == 200:
                data = resp.json()
                articles = data.get('data', {}).get('articles', [])
                print(f"  ✓ Frontend can fetch articles: {len(articles)} returned")
                if articles:
                    print(f"    Sample: {articles[0].get('title', 'N/A')[:50]}...")
            else:
                print(f"  ✗ Articles endpoint returned: {resp.status_code}")
        except requests.exceptions.ConnectionError:
            print(f"  ⚠ Cannot reach API (not running)")
            return False
        
        return True
        
    except Exception as e:
        print(f"  ⚠ Frontend check skipped: {str(e)}")
        return False

def main():
    print("\n" + "="*70)
    print("  BACKEND HEALTH CHECK & DIAGNOSTICS")
    print("  " + datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S UTC"))
    print("="*70)
    
    checks = [
        ("Environment", check_env),
        ("Dependencies", check_dependencies),
        ("Database", check_database),
        ("Redis", check_redis),
        ("Vector Store", check_vector_store),
        ("API", check_api),
        ("Crawlers", check_crawlers),
        ("Frontend", check_frontend),
    ]
    
    results = {}
    for name, check_fn in checks:
        try:
            results[name] = check_fn()
        except Exception as e:
            print(f"\n  ✗ Check failed: {str(e)}")
            results[name] = False
    
    # Summary
    separator("SUMMARY")
    passed = sum(1 for v in results.values() if v)
    total = len(results)
    
    for name, status in results.items():
        symbol = "✓" if status else "✗"
        print(f"  {symbol} {name:30} {'PASS' if status else 'FAIL'}")
    
    print(f"\n  Overall: {passed}/{total} checks passed")
    
    if passed == total:
        print("\n  ✓ SYSTEM HEALTHY - All components operational")
    else:
        print("\n  ⚠ ISSUES DETECTED - Review failed checks above")
    
    separator()

if __name__ == "__main__":
    main()
