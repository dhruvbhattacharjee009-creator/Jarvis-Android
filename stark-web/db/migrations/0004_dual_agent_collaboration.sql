-- Phase 11: durable, owner-scoped two-agent collaboration history.
CREATE TABLE IF NOT EXISTS jarvis.collaboration_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  prompt TEXT NOT NULL CHECK (char_length(prompt) BETWEEN 1 AND 5000),
  lily_review TEXT NOT NULL,
  jarvis_review TEXT NOT NULL,
  joint_briefing TEXT NOT NULL,
  model_profile TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS collaboration_runs_user_created_idx
  ON jarvis.collaboration_runs (user_id, created_at DESC);
