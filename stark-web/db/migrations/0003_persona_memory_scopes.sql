-- JARVIS Phase 10: separate approved memories by assistant identity.
-- Existing entries remain shared by default.
ALTER TABLE jarvis.memories
  ADD COLUMN IF NOT EXISTS persona_scope TEXT NOT NULL DEFAULT 'shared';

ALTER TABLE jarvis.memories
  ADD CONSTRAINT memories_persona_scope_check
  CHECK (persona_scope IN ('jarvis', 'lily', 'shared'));

CREATE INDEX IF NOT EXISTS memories_user_persona_idx
  ON jarvis.memories (user_id, persona_scope, updated_at DESC)
  WHERE deleted_at IS NULL AND user_approved = TRUE;
