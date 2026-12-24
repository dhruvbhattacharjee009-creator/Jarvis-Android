# J.A.R.V.I.S. — Stark Systems

Stark-inspired personal intelligence system. This directory is the web/PWA foundation; the existing Android prototype remains untouched in the repository.

## Phase 1
- Next.js dashboard and conversation UI
- Chat API with optional OpenAI-compatible provider
- Browser speech recognition where supported
- Health endpoint

## Environment variables
- AI_API_KEY — server-side secret
- AI_BASE_URL — defaults to https://api.openai.com/v1
- AI_MODEL — provider model identifier

Without a configured provider, the API uses an explicit local fallback and does not pretend to provide model reasoning. Never expose API keys in client code.
