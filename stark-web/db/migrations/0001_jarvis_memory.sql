-- JARVIS durable memory schema v1
-- Apply only to a dedicated JARVIS database after authentication is configured.
-- This migration intentionally creates no auth provider tables and stores no secrets.

CREATE SCHEMA IF NOT EXISTS jarvis;

CREATE TABLE IF NOT EXISTS jarvis.user_settings (
  user_id TEXT PRIMARY KEY,
  memory_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS jarvis.sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT 'New session',
  mode TEXT NOT NULL DEFAULT 'assistant'
    CHECK (mode IN ('assistant', 'analyst', 'engineer', 'study', 'briefing')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  archived_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS sessions_user_updated_idx
  ON jarvis.sessions (user_id, updated_at DESC)
  WHERE archived_at IS NULL;

CREATE TABLE IF NOT EXISTS jarvis.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES jarvis.sessions(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL CHECK (char_length(content) <= 20000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS messages_session_created_idx
  ON jarvis.messages (session_id, created_at ASC);

CREATE TABLE IF NOT EXISTS jarvis.memories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'preference'
    CHECK (category IN ('preference', 'project', 'workflow', 'goal', 'fact')),
  content TEXT NOT NULL CHECK (char_length(content) <= 2000),
  source_session_id UUID REFERENCES jarvis.sessions(id) ON DELETE SET NULL,
  source_message_id UUID REFERENCES jarvis.messages(id) ON DELETE SET NULL,
  user_approved BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS memories_user_category_idx
  ON jarvis.memories (user_id, category, updated_at DESC)
  WHERE deleted_at IS NULL AND user_approved = TRUE;

CREATE TABLE IF NOT EXISTS jarvis.action_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  capability_key TEXT NOT NULL,
  request_summary TEXT NOT NULL CHECK (char_length(request_summary) <= 2000),
  input_digest TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'expired', 'executed', 'failed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  decided_at TIMESTAMPTZ,
  executed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS action_approvals_user_created_idx
  ON jarvis.action_approvals (user_id, created_at DESC);

-- All reads and writes must be scoped by the authenticated user_id in server code.
-- Never trust a user_id supplied by the browser. Bind it from the verified session.
