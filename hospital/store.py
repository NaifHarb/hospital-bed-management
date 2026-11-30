import json
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from flask import current_app

ROOT = Path(__file__).parent
COLLECTIONS = ('beds', 'requests', 'equipment', 'transfers', 'alerts', 'logs', 'recovery', 'departmentTasks')


@contextmanager
def transaction(write=False):
    conn = sqlite3.connect(current_app.config['DATABASE'], timeout=10, isolation_level=None)
    conn.row_factory = sqlite3.Row
    conn.execute('PRAGMA foreign_keys=ON')
    try:
        conn.execute('BEGIN IMMEDIATE' if write else 'BEGIN')
        yield conn
        conn.commit()
    except BaseException:
        conn.rollback()
        raise
    finally:
        conn.close()


def load(conn):
    settings = conn.execute('SELECT data, revision FROM settings').fetchone()
    state = {'settings': json.loads(settings['data']), 'revision': settings['revision']}
    for key in COLLECTIONS:
        if key in ('beds', 'requests'):
            rows = conn.execute(f'SELECT data FROM {key} ORDER BY rowid')
        else:
            rows = conn.execute('SELECT data FROM records WHERE kind=? ORDER BY rowid', (key,))
        state[key] = [json.loads(row['data']) for row in rows]
    return state


def save(conn, state):
    # Atomic replacement preserves the inherited item ordering. The revision prevents stale commands.
    for table in ('requests', 'beds', 'records'):
        conn.execute(f'DELETE FROM {table}')
    for key in ('beds', 'requests'):
        conn.executemany(f'INSERT INTO {key}(id,data) VALUES (?,?)',
                         [(row['id'], json.dumps(row)) for row in state[key]])
    for key in COLLECTIONS[2:]:
        conn.executemany('INSERT INTO records VALUES (?,?,?)',
                         [(key, row['id'], json.dumps(row)) for row in state[key]])
    conn.execute('INSERT INTO settings VALUES (1,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data, revision=excluded.revision',
                 (json.dumps(state['settings']), state.get('revision', 0) + 1))
