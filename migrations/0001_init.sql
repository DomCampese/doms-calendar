CREATE TABLE events (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  kind TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  start_time TEXT,
  end_time TEXT,
  people TEXT NOT NULL,
  place TEXT NOT NULL,
  notes TEXT NOT NULL,
  tentative INTEGER NOT NULL,
  busy INTEGER NOT NULL
);

CREATE INDEX events_by_date ON events (start_date);

CREATE TABLE proposals (
  id TEXT PRIMARY KEY,
  proposer TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL,
  title TEXT NOT NULL,
  kind TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  start_time TEXT,
  end_time TEXT,
  people TEXT NOT NULL,
  place TEXT NOT NULL,
  notes TEXT NOT NULL
);

CREATE INDEX proposals_by_state ON proposals (state, created_at);

CREATE TABLE settings (
  name TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE rate_limits (
  bucket TEXT PRIMARY KEY,
  hits INTEGER NOT NULL,
  resets_at INTEGER NOT NULL
);
