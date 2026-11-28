import os
import psycopg2
from urllib.parse import urlparse

def get_conn_str():
    # Attempt to load .env manually if needed, assuming run from root
    try:
        from dotenv import load_dotenv
        load_dotenv()
    except ImportError:
        pass
        
    database_url = os.getenv("DATABASE_URL", "").strip().strip('"').strip("'")
    if database_url:
        return database_url
    
    host   = os.getenv("DB_HOST", "localhost")
    port   = os.getenv("DB_PORT", "5432")
    dbname = os.getenv("DB_NAME", "webmining_db")
    user   = os.getenv("DB_USER", "postgres")
    passwd = os.getenv("DB_PASSWORD", "")
    return f"host={host} port={port} dbname={dbname} user={user} password={passwd}"

def migrate():
    conn_str = get_conn_str()
    print("Connecting to DB...")
    
    try:
        if "postgres://" in conn_str or "postgresql://" in conn_str:
            conn = psycopg2.connect(conn_str)
        else:
            conn = psycopg2.connect(conn_str)
            
        cursor = conn.cursor()
        
        try:
            cursor.execute("ALTER TABLE pipeline_runs ADD COLUMN topic TEXT;")
            print("Added 'topic' column.")
        except Exception as e:
            print(f"Skipped adding 'topic' column: {e}")
            conn.rollback()

        try:
            cursor.execute("ALTER TABLE pipeline_runs ADD COLUMN context TEXT;")
            print("Added 'context' column.")
        except Exception as e:
            print(f"Skipped adding 'context' column: {e}")
            conn.rollback()

        conn.commit()
        cursor.close()
        conn.close()
        print("Migration complete.")
    except Exception as e:
        print(f"Connection failed: {e}")

if __name__ == '__main__':
    migrate()
