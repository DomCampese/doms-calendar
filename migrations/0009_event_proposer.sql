-- Empty for Dom's own plans, and for older ones, whose friends were not told their name would show.
ALTER TABLE events ADD COLUMN proposer TEXT NOT NULL DEFAULT '';
