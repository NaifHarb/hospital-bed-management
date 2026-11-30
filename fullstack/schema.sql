PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS users (
 id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL,
 role TEXT NOT NULL CHECK(role IN ('manager','tech','coord','nurse','cleaner','maintenance')),
 department TEXT, active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1))
);
CREATE TABLE IF NOT EXISTS beds (
 id TEXT PRIMARY KEY, department TEXT NOT NULL, care_type TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('ready','reserved','occupied','cleaning','maintenance')),
 clean INTEGER NOT NULL DEFAULT 1 CHECK(clean IN (0,1)),
 equipment_ready INTEGER NOT NULL DEFAULT 1 CHECK(equipment_ready IN (0,1))
);
CREATE TABLE IF NOT EXISTS requests (
 id TEXT PRIMARY KEY, patient_reference TEXT NOT NULL, care_type TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('pending','reserved','arrived','closed','rejected')),
 bed_id TEXT REFERENCES beds(id)
);
CREATE UNIQUE INDEX IF NOT EXISTS active_bed_request ON requests(bed_id) WHERE status IN ('reserved','arrived');
CREATE TABLE IF NOT EXISTS equipment (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, department TEXT NOT NULL,
 bed_id TEXT REFERENCES beds(id), status TEXT NOT NULL CHECK(status IN ('ready','used','maintenance'))
);
CREATE TABLE IF NOT EXISTS audit_log (
 id INTEGER PRIMARY KEY, user_id INTEGER REFERENCES users(id), action TEXT NOT NULL,
 entity_id TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
