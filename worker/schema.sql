-- What the family streak keeps: a nickname, and which days somebody learned.
CREATE TABLE IF NOT EXISTS families (
  id INTEGER PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS members (
  id INTEGER PRIMARY KEY,
  family_id INTEGER NOT NULL REFERENCES families(id),
  name TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  last_day TEXT -- YYYY-MM-DD, in the member's own timezone
);
CREATE INDEX IF NOT EXISTS idx_members_family ON members(family_id);
CREATE TABLE IF NOT EXISTS family_days (
  family_id INTEGER NOT NULL REFERENCES families(id),
  day TEXT NOT NULL,
  PRIMARY KEY (family_id, day)
) WITHOUT ROWID;
