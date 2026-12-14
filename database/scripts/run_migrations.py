"""
Nexora Database Migration Runner
Executes SQL migration files in sequence against PostgreSQL/Supabase database.
"""
import os
import sys
from pathlib import Path
import psycopg2
from dotenv import load_dotenv

# Load environment variables
root_dir = Path(__file__).resolve().parent.parent.parent
load_dotenv(root_dir / ".env")

DATABASE_URL = os.getenv("DATABASE_URL")

def run_migrations():
    if not DATABASE_URL:
        print("[-] DATABASE_URL not set in .env. Skipping direct DB connection.")
        print("[*] You can copy the SQL files in database/migrations/ directly to the Supabase SQL Editor.")
        return

    migrations_dir = root_dir / "database" / "migrations"
    migration_files = sorted([f for f in migrations_dir.glob("*.sql")])

    print(f"[*] Connecting to database at {DATABASE_URL.split('@')[-1]}...")
    try:
        conn = psycopg2.connect(DATABASE_URL)
        conn.autocommit = True
        cursor = conn.cursor()
        print("[+] Connected successfully.")

        for migration_file in migration_files:
            print(f"[*] Applying migration: {migration_file.name}...")
            sql_content = migration_file.read_text(encoding="utf-8")
            cursor.execute(sql_content)
            print(f"[+] Applied: {migration_file.name}")

        cursor.close()
        conn.close()
        print("[+] All migrations completed successfully!")
    except Exception as e:
        print(f"[-] Migration failed: {e}", file=sys.stderr)

if __name__ == "__main__":
    run_migrations()
