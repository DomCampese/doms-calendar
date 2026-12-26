CREATE TABLE ideas (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  -- Empty for old feedback, which was left when the form promised to leave the name out.
  name TEXT NOT NULL,
  text TEXT NOT NULL
);

-- Feedback without a note was only a rating, so there is no idea in it to keep.
INSERT INTO ideas SELECT id, created_at, '', note FROM feedback WHERE note != '';

DROP TABLE feedback;
