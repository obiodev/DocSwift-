-- ============================================================
-- DocSwift HR — integrations (ATS connectors + public API)
-- Idempotent. Run after 2026-11_hr_v2.sql.
-- ============================================================

-- One connection per user and provider (Zoho Recruit, ...)
CREATE TABLE IF NOT EXISTS hr_integrations (
  id               uuid        DEFAULT gen_random_uuid() PRIMARY KEY,
  user_email       text        NOT NULL,
  provider         text        NOT NULL,                  -- 'zoho_recruit', ...
  status           text        NOT NULL DEFAULT 'connected', -- connected | error | disconnected
  config           jsonb       NOT NULL DEFAULT '{}'::jsonb, -- non-secret: hosts, org name, field names
  secret_enc       text,                                  -- AES-256-GCM (refresh token / API key)
  last_sync_at     timestamptz,
  last_error       text,
  sync_lock_until  timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_email, provider)
);
ALTER TABLE hr_integrations ENABLE ROW LEVEL SECURITY;

-- Keys for the public API (Make, Zapier, n8n, in-house ATS)
CREATE TABLE IF NOT EXISTS hr_api_keys (
  id                 uuid        DEFAULT gen_random_uuid() PRIMARY KEY,
  user_email         text        NOT NULL,
  label              text        NOT NULL DEFAULT 'API',
  prefix             text        NOT NULL,               -- first chars, shown in the UI
  key_hash           text        NOT NULL UNIQUE,        -- sha256 of the full key
  signing_secret_enc text        NOT NULL,               -- signs outgoing callbacks
  created_at         timestamptz NOT NULL DEFAULT now(),
  last_used_at       timestamptz,
  revoked_at         timestamptz
);
CREATE INDEX IF NOT EXISTS hr_api_keys_user_idx ON hr_api_keys(user_email);
ALTER TABLE hr_api_keys ENABLE ROW LEVEL SECURITY;

-- Jobs linked to an external job opening
ALTER TABLE hr_jobs ADD COLUMN IF NOT EXISTS source            text NOT NULL DEFAULT 'manual'; -- manual | zoho_recruit | api
ALTER TABLE hr_jobs ADD COLUMN IF NOT EXISTS external_id       text;
ALTER TABLE hr_jobs ADD COLUMN IF NOT EXISTS sync_enabled      boolean NOT NULL DEFAULT false;
ALTER TABLE hr_jobs ADD COLUMN IF NOT EXISTS last_synced_at    timestamptz;
CREATE UNIQUE INDEX IF NOT EXISTS hr_jobs_external_idx
  ON hr_jobs(user_email, source, external_id) WHERE external_id IS NOT NULL;

-- CVs coming from an integration, and the result written back
ALTER TABLE hr_cv_analyses ADD COLUMN IF NOT EXISTS external_provider      text;
ALTER TABLE hr_cv_analyses ADD COLUMN IF NOT EXISTS external_candidate_id  text;
ALTER TABLE hr_cv_analyses ADD COLUMN IF NOT EXISTS external_application_id text;
ALTER TABLE hr_cv_analyses ADD COLUMN IF NOT EXISTS external_ref           jsonb NOT NULL DEFAULT '{}'::jsonb; -- callback_url, api_key_id, ...
ALTER TABLE hr_cv_analyses ADD COLUMN IF NOT EXISTS writeback_status       text CHECK (writeback_status IN ('pending','done','partial','error'));
ALTER TABLE hr_cv_analyses ADD COLUMN IF NOT EXISTS writeback_error        text;
ALTER TABLE hr_cv_analyses ADD COLUMN IF NOT EXISTS writeback_attempts     integer NOT NULL DEFAULT 0;
ALTER TABLE hr_cv_analyses ADD COLUMN IF NOT EXISTS writeback_at           timestamptz;
CREATE UNIQUE INDEX IF NOT EXISTS hr_cv_analyses_external_idx
  ON hr_cv_analyses(job_id, external_application_id) WHERE external_application_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS hr_cv_analyses_writeback_idx
  ON hr_cv_analyses(writeback_status) WHERE writeback_status IN ('pending','error');

-- Atomic cv_count increment for CVs arriving one by one
CREATE OR REPLACE FUNCTION hr_increment_cv_count(p_job_id uuid, p_by integer)
RETURNS void LANGUAGE sql SET search_path = public, pg_temp AS $$
  UPDATE hr_jobs SET cv_count = cv_count + p_by WHERE id = p_job_id;
$$;
-- Server only (service role): not callable through the public REST API
REVOKE EXECUTE ON FUNCTION hr_increment_cv_count(uuid, integer) FROM PUBLIC, anon, authenticated;
