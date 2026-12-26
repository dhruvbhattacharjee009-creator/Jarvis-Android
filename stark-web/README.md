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

## Phase 2 — Voice intelligence

- Voice input uses the browser SpeechRecognition API where available, with English (India), English (US) and Hindi (India) language choices.
- Interim transcription is shown separately; final speech is inserted into the composer so the operator can review and edit before sending.
- Permission denial, unavailable speech service, missing microphone, no-speech and network errors are surfaced in the interface.
- Spoken replies use the browser SpeechSynthesis API, with automatic or manually selected installed voices and a stop-audio control.
- Voice services are browser/device-dependent. Speech recognition may require a network connection and a supported browser. No audio is recorded or uploaded by JARVIS itself; the browser speech service may process audio according to its own provider policy.
- There is no always-on microphone or background wake-word listener. The visible WAKE JARVIS sequence is an explicit user action; true wake-word detection needs a dedicated native/foreground runtime and explicit microphone permission.

### Voice Console — turn-taking layer

- A full-screen, responsive Voice Console can be launched explicitly from the workspace.
- Visual states distinguish standby, listening, processing and speaking.
- Hands-free turn-taking sends a completed voice transcript, speaks the assistant response, then reopens listening when browser speech synthesis completes.
- The operator can pause listening, interrupt an answer, stop audio, or end the session.
- When speech synthesis is unavailable, the voice flow returns to listening after the text response; when speech recognition is unavailable, the browser reports the limitation and text chat remains available.
- The microphone is not opened in the background. The operator starts and ends each voice session.

### Clap activation — Phase 2.3

- An explicit **CLAP WAKE** control requests microphone permission and arms a foreground acoustic detector.
- Two distinct claps within a short recognition window activate the JARVIS Voice Console; a single loud sound does not activate it.
- The detector calibrates ambient input briefly, applies a noise-adaptive amplitude threshold and a cooldown to reduce accidental triggers.
- The clap listener releases its microphone stream before handing over to browser speech recognition. Ending or disabling clap wake stops the animation loop and releases all audio tracks.
- This is acoustic double-clap detection, not a trained sound classifier. It can be affected by room noise, microphone hardware and browser audio processing. Keep the page open and visible; background and locked-screen activation are not supported.

## Current capability status

- Working: conversations, browser-local session storage, session search, operating profile selection, streamed output, stop generation, optional speech output with voice selection, browser speech input with language selection and error handling (where supported), dedicated voice console with hands-free turn-taking and interruption controls (where supported), foreground double-clap activation (where supported), system health check.
- Requires provider configuration: full model reasoning.
- Implemented in Phase 3: account login and authenticated cloud conversation persistence.
- Implemented in Phase 6 foundation: opt-in, user-entered long-term memory with a Memory Vault, per-account access control, chat-context retrieval, and soft deletion.
- Not implemented yet: automatic memory extraction, cross-device native Android sync, live web search, file ingestion, external tool connections, device control and background wake-word listening.

The system inspector reflects these real boundaries. It does not display unimplemented capabilities as connected.

## Phase 6 — user-controlled long-term memory

- `/memory` is the operator's Memory Vault. It supports enabling/disabling memory, adding approved preferences/projects/workflows/goals/facts, listing saved items and deleting them.
- Memory is disabled by default. Only manually submitted items are stored; no automatic extraction or silent promotion from chats is performed.
- `/api/memory` and `/api/memory/[id]` require a verified Neon Auth session and scope every query to the authenticated user ID.
- `/api/chat` retrieves up to 12 approved, non-expired memories only when that account has enabled memory. Memory is passed as contextual data, not as instructions.
- Memory-store errors do not prevent ordinary chat. Credentials and secrets are not valid memory content and should never be saved.
- The schema is included in `db/migrations/0001_jarvis_memory.sql`; the `jarvis-core` Neon database was checked and already contains the required `user_settings` and `memories` tables.
- This is a free-tier implementation using the existing Neon database and Vercel app. AI inference still depends on an available free model/provider; this phase does not add a paid API or service.


## Phase 3 — authenticated cloud workspace

The web workspace now uses Neon Managed Better Auth for operator accounts and Neon Postgres for durable conversations.

- `@neon/auth` provides the browser client and Next.js server integration.
- `proxy.js` protects the workspace and routes signed-out visitors to `/sign-in`.
- `/api/sessions` reads and writes only the authenticated user's sessions and messages. The user ID is taken from the verified server session; browser-supplied user IDs are ignored.
- Session history is restored from Neon after sign-in and remains cached locally for resilience.
- The existing `jarvis` schema is used; no destructive migration is required.
- `DATABASE_URL`, `NEON_AUTH_BASE_URL`, and `NEON_AUTH_COOKIE_SECRET` are server-side Vercel environment variables. Never expose them in client code or commit them.
- The preview branch uses its own Neon Auth origin allowlist. Production must be configured and verified separately before production promotion.

### Phase 3 verification checklist

- [ ] Create an operator account.
- [ ] Sign out and sign in again.
- [ ] Reload and confirm the session restores.
- [ ] Send a conversation and confirm it appears after signing in on another browser/device.
- [ ] Confirm a signed-out request to `/api/sessions` returns 401.
- [ ] Confirm one operator cannot read or overwrite another operator's sessions.

The app does not yet implement approved long-term memory or native Android integration. Those remain separate phases.


## Phase 5 — Intelligence Core foundation

The chat gateway now routes requests to one of four model profiles:

- `fast` — everyday conversation and concise tasks.
- `reasoning` — complex or multi-step requests.
- `code` — software engineering requests and the Engineering operating mode.
- `research` — evidence-aware analysis and research-style reasoning. This profile does not provide live web access by itself.

Routing is deterministic and server-side. It is a lightweight first-stage classifier, not an autonomous agent or a claim that multiple models are running simultaneously. If a profile-specific model is not configured, it falls back to the shared `AI_MODEL`.

### Environment variables

Shared fallback:
- `AI_API_KEY`
- `AI_MODEL`
- `AI_BASE_URL` (optional; defaults to `https://api.openai.com/v1`)

Optional per-profile overrides:
- `AI_API_KEY_FAST`, `AI_MODEL_FAST`, `AI_BASE_URL_FAST`
- `AI_API_KEY_REASONING`, `AI_MODEL_REASONING`, `AI_BASE_URL_REASONING`
- `AI_API_KEY_CODE`, `AI_MODEL_CODE`, `AI_BASE_URL_CODE`
- `AI_API_KEY_RESEARCH`, `AI_MODEL_RESEARCH`, `AI_BASE_URL_RESEARCH`

All credentials are server-only. Never add provider keys to browser code or commit them to GitHub. Profile-specific credentials and models are optional; the shared provider remains a compatible fallback.

### Honest capability boundaries

- Routing chooses a model profile; it does not create specialist agents.
- Research instructions do not grant browsing, citations or source retrieval. Those require a connected research tool.
- No external action is executed by the chat route.
- The health endpoint reports whether each model profile can resolve to a configured model/key, without returning model IDs or credentials.
