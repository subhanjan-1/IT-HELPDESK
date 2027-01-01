import sqlite3

from src.config.db_config import DATABASE_PATH


def migrate_tickets_resolved_at() -> None:
    if not DATABASE_PATH.exists():
        print(f"Database not found at {DATABASE_PATH}; skipping migration.")
        return

    with sqlite3.connect(DATABASE_PATH) as conn:
        cursor = conn.cursor()

        table_exists = cursor.execute(
            "SELECT 1 FROM sqlite_master WHERE type='table' AND name='tickets'"
        ).fetchone()

        if not table_exists:
            print("Table 'tickets' does not exist yet; skipping migration.")
            return

        columns = {
            row[1]
            for row in cursor.execute("PRAGMA table_info(tickets)").fetchall()
        }

        if "resolved_at" in columns:
            print("Column 'resolved_at' already exists on 'tickets'.")
            return

        cursor.execute("ALTER TABLE tickets ADD COLUMN resolved_at DATETIME")
        conn.commit()
        print("Added column 'resolved_at' to 'tickets' table.")


if __name__ == "__main__":
    migrate_tickets_resolved_at()
