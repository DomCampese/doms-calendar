ALTER TABLE likes RENAME TO votes;
-- 1 for a like, -1 for a dislike.
ALTER TABLE votes ADD COLUMN vote INTEGER NOT NULL DEFAULT 1 CHECK (vote IN (1, -1));
