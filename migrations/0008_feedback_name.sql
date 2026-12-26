-- Empty for feedback left when the form promised to leave the name out.
ALTER TABLE feedback ADD COLUMN name TEXT NOT NULL DEFAULT '';
