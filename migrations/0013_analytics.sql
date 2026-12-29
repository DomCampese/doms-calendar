-- name and detail are the ones listed in shared/analytics.ts.
CREATE TABLE analytics (
  created_at TEXT NOT NULL,
  name TEXT NOT NULL,
  detail TEXT NOT NULL,
  device_id TEXT NOT NULL
);
CREATE INDEX analytics_by_device ON analytics (device_id, created_at);
CREATE INDEX analytics_by_time ON analytics (created_at);
