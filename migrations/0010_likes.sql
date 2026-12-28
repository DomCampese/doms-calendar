-- phone is a random id each browser makes for itself, so a second tap does not count twice.
CREATE TABLE likes (
  event_id TEXT NOT NULL REFERENCES events (id) ON DELETE CASCADE,
  phone TEXT NOT NULL,
  PRIMARY KEY (event_id, phone)
);
