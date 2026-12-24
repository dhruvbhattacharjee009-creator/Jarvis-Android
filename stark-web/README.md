# J.A.R.V.I.S. — Stark Systems

A Stark-inspired personal intelligence workspace. The existing Android prototype remains untouched; this web system lives in `stark-web/`.

## Product architecture

JARVIS is organised into four cooperating layers:

1. **Command environment** — session rail, animated JARVIS core, operating profiles and system inspector.
2. **Interaction runtime** — conversation state, browser-local session history, SSE streaming, cancellation and optional browser voice.
3. **API gateway** — server-owned assistant identity, allowlisted modes, bounded input/history, provider adapter and health reporting.
4. **Model provider** — an OpenAI-compatible streaming chat-completions endpoint configured only on the server.

Read [docs/architecture.md](docs/architecture.md) for the system boundaries, security invariants, current limitations and next stages.

## Operating profiles

- **Assistant** — general personal assistant.
- **Analyst** — evidence, assumptions, trade-offs and decisions.
- **Engineering** — software/system architecture and implementation.
- **Study** — stepwise tutoring.
- **Briefing** — concise summaries and next actions.

Profiles shape model instructions; they do not grant external tools or live web access.

## Configure an AI provider

In Vercel → Project → Settings → Environment Variables, add:

- `AI_API_KEY` — provider secret.
- `AI_MODEL` — model identifier supported by the provider.
- `AI_BASE_URL` — optional; defaults to `https://api.openai.com/v1`.

Redeploy after changing environment variables. The key must never be placed in client code or committed to GitHub.

The provider must support the OpenAI-compatible `POST /chat/completions` streaming format.

## Current capability status

- Working: conversations, browser-local session storage, session search, operating profile selection, streamed output, stop generation, optional speech output, browser speech input (where supported), system health check.
- Requires provider configuration: full model reasoning.
- Not implemented yet: account login, cross-device sync, durable long-term memory, live web search, file ingestion, external tool connections, device control and background wake-word listening.

The system inspector reflects these real boundaries. It does not display unimplemented capabilities as connected.
