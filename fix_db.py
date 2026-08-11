import os
import yaml
from sqlalchemy import create_engine, text
from dotenv import load_dotenv

load_dotenv()

with open("config.yaml", "r") as f:
    config = yaml.safe_load(f)

db_url = config.get("database", {}).get("url")
if not db_url:
    db_url = os.environ.get("DATABASE_URL", "").strip().strip('"').strip("'")

print(f"Connecting to {db_url}...")
engine = create_engine(db_url)

commands = [
    "ALTER TABLE pipeline_runs ADD COLUMN IF NOT EXISTS articles_cleaned INTEGER DEFAULT 0;",
    "ALTER TABLE pipeline_runs ADD COLUMN IF NOT EXISTS articles_filtered INTEGER DEFAULT 0;",
    "ALTER TABLE pipeline_runs ADD COLUMN IF NOT EXISTS articles_summarized INTEGER DEFAULT 0;",
    "ALTER TABLE pipeline_runs ADD COLUMN IF NOT EXISTS articles_embedded INTEGER DEFAULT 0;",
    "ALTER TABLE pipeline_runs ADD COLUMN IF NOT EXISTS user_email VARCHAR(255);",
    "ALTER TABLE pipeline_runs ADD COLUMN IF NOT EXISTS run_type VARCHAR(20) DEFAULT 'scheduled';"
]

with engine.connect() as conn:
    for cmd in commands:
        try:
            conn.execute(text(cmd))
            print(f"Executed: {cmd}")
        except Exception as e:
            print(f"Failed: {cmd} - {e}")
    conn.commit()

print("Database patched successfully.")
