DELETE FROM votes WHERE vote = -1;
ALTER TABLE votes DROP COLUMN vote;
ALTER TABLE votes RENAME TO likes;
DELETE FROM analytics WHERE name = 'action' AND detail = 'dislike';
