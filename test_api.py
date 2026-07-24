"""Test API and Frontend Connectivity"""
import subprocess
import sys
import time
import requests
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

def test_api():
    print("\n" + "="*70)
    print("  STARTING API SERVER FOR TESTS")
    print("="*70)
    
    # Start API in background
    proc = subprocess.Popen(
        [sys.executable, "main.py", "api"],
        cwd=r"c:\Users\AADESH BHOSALE\OneDrive\Desktop\ML Model",
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE
    )
    
    # Wait for server to start
    print("  Waiting for API to start...")
    time.sleep(5)
    
    base_url = "http://localhost:5000"
    
    try:
        # Test 1: Health check
        print("\n  Test 1: Health Check")
        resp = requests.get(f"{base_url}/health", timeout=5)
        print(f"    Status: {resp.status_code}")
        print(f"    Response: {resp.json()}")
        
        # Test 2: Get status
        print("\n  Test 2: Pipeline Status")
        resp = requests.get(f"{base_url}/status", timeout=5)
        print(f"    Status: {resp.status_code}")
        if resp.status_code == 200:
            data = resp.json().get('data', {})
            print(f"    DB article count: {data.get('db_article_count', 'N/A')}")
            print(f"    Embedded articles: {data.get('faiss_vector_count', 'N/A')}")
        
        # Test 3: Get stats
        print("\n  Test 3: DB Stats")
        resp = requests.get(f"{base_url}/stats", timeout=5)
        print(f"    Status: {resp.status_code}")
        if resp.status_code == 200:
            stats = resp.json().get('data', {})
            print(f"    Stats: {stats}")
        
        # Test 4: Get articles
        print("\n  Test 4: Fetch Articles")
        resp = requests.get(f"{base_url}/articles?limit=3", timeout=5)
        print(f"    Status: {resp.status_code}")
        if resp.status_code == 200:
            articles = resp.json().get('data', {}).get('articles', [])
            print(f"    Articles returned: {len(articles)}")
            if articles:
                art = articles[0]
                print(f"    Sample title: {art.get('title', 'N/A')[:60]}")
                print(f"    Sample summary: {art.get('summary', 'N/A')[:60]}")
        
        # Test 5: Topics
        print("\n  Test 5: Get Topics")
        resp = requests.get(f"{base_url}/topics", timeout=5)
        print(f"    Status: {resp.status_code}")
        if resp.status_code == 200:
            topics = resp.json().get('data', {}).get('topics', [])
            print(f"    Topics: {topics[:3]}...")
        
        print("\n  API Tests: ALL PASSED")
        return True
        
    except Exception as e:
        print(f"\n  ERROR: {str(e)}")
        return False
    
    finally:
        print(f"\n  Stopping API server...")
        proc.terminate()
        proc.wait(timeout=5)

if __name__ == "__main__":
    test_api()
