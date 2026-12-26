-- JARVIS Phase 7: secure, auditable action approvals.
-- Additive migration. Does not remove or rewrite existing data.
ALTER TABLE jarvis.action_approvals
  ADD COLUMN IF NOT EXISTS input_payload JSONB,
  ADD COLUMN IF NOT EXISTS result_summary TEXT;

CREATE INDEX IF NOT EXISTS action_approvals_pending_idx
  ON jarvis.action_approvals (user_id, expires_at)
  WHERE status = 'pending';
