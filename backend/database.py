import sqlite3
from datetime import datetime

DB_NAME = 'tracker.db'

def init_db():
    conn = sqlite3.connect(DB_NAME)
    cursor = conn.cursor()
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS interactions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id TEXT,
            question TEXT,
            difficulty TEXT,
            time_taken REAL,
            hint_used INTEGER DEFAULT 0,
            self_solved INTEGER DEFAULT 0,
            timestamp TEXT
        )
    ''')
    conn.commit()
    conn.close()

def save_interaction(user_id, question, difficulty, time_taken, hint_used=False, self_solved=False):
    conn = sqlite3.connect(DB_NAME)
    cursor = conn.cursor()
    cursor.execute('''
        INSERT INTO interactions 
        (user_id, question, difficulty, time_taken, hint_used, self_solved, timestamp)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    ''', (user_id, question, difficulty, time_taken, int(hint_used), int(self_solved),
          datetime.now().isoformat()))
    conn.commit()
    conn.close()

def get_user_stats(user_id):
    conn = sqlite3.connect(DB_NAME)
    cursor = conn.cursor()
    
    cursor.execute('''
        SELECT time_taken, hint_used, difficulty, self_solved
        FROM interactions 
        WHERE user_id = ? 
        ORDER BY timestamp DESC 
        LIMIT 20
    ''', (user_id,))
    
    rows = cursor.fetchall()
    conn.close()
    
    if not rows:
        return {'total': 0, 'avg_time': 0, 'hints_used': 0, 'easy_questions': 0, 'self_solved': 0}
    
    total = len(rows)
    avg_time = sum(r[0] for r in rows) / total
    hints_used = sum(r[1] for r in rows)
    easy_questions = sum(1 for r in rows if r[2] == 'easy')
    self_solved = sum(r[3] for r in rows)
    
    return {
        'total': total,
        'avg_time': round(avg_time, 2),
        'hints_used': hints_used,
        'easy_questions': easy_questions,
        'self_solved': self_solved,
        'history': [{'time': r[0], 'hint': r[1], 'diff': r[2]} for r in rows]
    }
