PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS users (
    username TEXT PRIMARY KEY,
    password_hash TEXT NOT NULL,
    label TEXT NOT NULL,
    role TEXT NOT NULL,
    department TEXT NOT NULL DEFAULT '',
    active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0, 1)),
    version INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS settings (
    id INTEGER PRIMARY KEY CHECK(id = 1),
    data TEXT NOT NULL CHECK(json_valid(data)),
    revision INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS beds (
    id TEXT PRIMARY KEY,
    data TEXT NOT NULL CHECK(json_valid(data)),
    status TEXT GENERATED ALWAYS AS (json_extract(data, '$.status')) STORED NOT NULL
        CHECK(status IN ('ready','reserved','occupied','cleaning','maintenance')),
    CHECK(status <> 'ready' OR (json_extract(data, '$.clean') = 1 AND json_extract(data, '$.equipment') = 1))
);
CREATE TABLE IF NOT EXISTS requests (
    id TEXT PRIMARY KEY,
    data TEXT NOT NULL CHECK(json_valid(data)),
    identity TEXT GENERATED ALWAYS AS (json_extract(data, '$.identity')) STORED NOT NULL,
    state TEXT GENERATED ALWAYS AS (json_extract(data, '$.status')) STORED NOT NULL
        CHECK(state IN ('pending','conditional','accepted','reserved','arrived','closed','rejected')),
    bed_id TEXT GENERATED ALWAYS AS (nullif(json_extract(data, '$.bed'), '')) STORED REFERENCES beds(id),
    CHECK(state NOT IN ('reserved','arrived') OR bed_id IS NOT NULL)
);
CREATE UNIQUE INDEX IF NOT EXISTS active_bed ON requests(bed_id) WHERE state IN ('reserved','arrived');
CREATE UNIQUE INDEX IF NOT EXISTS active_identity ON requests(identity) WHERE state NOT IN ('closed','rejected');
CREATE TABLE IF NOT EXISTS records (
    kind TEXT NOT NULL CHECK(kind IN ('equipment','transfers','alerts','logs','recovery','departmentTasks')),
    id TEXT NOT NULL,
    data TEXT NOT NULL CHECK(json_valid(data)),
    PRIMARY KEY(kind, id)
);
CREATE TABLE IF NOT EXISTS login_attempts (
    client TEXT PRIMARY KEY,
    attempts INTEGER NOT NULL,
    expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS authenticated_sessions (
    token_hash TEXT PRIMARY KEY,
    username TEXT NOT NULL REFERENCES users(username) ON DELETE CASCADE,
    expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_by_user ON authenticated_sessions(username);
