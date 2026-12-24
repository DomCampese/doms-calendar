CREATE TABLE emails (
  id TEXT PRIMARY KEY,
  sent_at TEXT NOT NULL,
  -- A name, never an address.
  recipient TEXT NOT NULL,
  subject TEXT NOT NULL,
  text TEXT NOT NULL,
  -- Null if Resend took the email.
  error TEXT
);

CREATE INDEX emails_by_date ON emails (sent_at);
