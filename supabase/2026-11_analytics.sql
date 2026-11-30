-- ============================================================
-- First-party analytics (no cookie, no third party).
-- visitor = daily-rotating salted hash of IP + user agent: counts
-- unique visitors per day without identifying anyone.
-- Idempotent.
-- ============================================================
CREATE TABLE IF NOT EXISTS analytics_events (
  id           bigserial   PRIMARY KEY,
  created_at   timestamptz NOT NULL DEFAULT now(),
  event        text        NOT NULL,
  path         text,
  referrer     text,
  utm_source   text,
  utm_medium   text,
  utm_campaign text,
  country      text,
  device       text,
  visitor      text,
  props        jsonb       NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS analytics_events_created_idx ON analytics_events(created_at DESC);
CREATE INDEX IF NOT EXISTS analytics_events_event_idx   ON analytics_events(event, created_at DESC);
ALTER TABLE analytics_events ENABLE ROW LEVEL SECURITY;
