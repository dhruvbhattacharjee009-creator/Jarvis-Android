# J.A.R.V.I.S. system architecture

## Product principle

JARVIS is a personal intelligence system, not a chatbot skin. The interface communicates three things at all times: what the assistant is doing, which operating profile is active, and which capabilities are genuinely available.

The system is deliberately capability-honest. A visual module is never shown as connected unless an implementation and a successful health check exist.

## Runtime layers

```text
┌───────────────────────────────────────────────────────────┐
│                    PRESENTATION LAYER                     │
│ Command Rail · JARVIS Core · System Inspector · Composer  │
└──────────────────────────────┬────────────────────────────┘
                               │ user intent + selected mode
┌──────────────────────────────▼────────────────────────────┐
│                  INTERACTION / SESSION LAYER               │
│ Session state · Local history · Streaming · Abort control  │
│ Speech recognition · Speech synthesis · Mode selection    │
└──────────────────────────────┬────────────────────────────┘
                               │ validated request
┌──────────────────────────────▼────────────────────────────┐
│                      JARVIS API GATEWAY                    │
│ Identity policy · Mode allowlist · Input limits · Timeout  │
│ Provider adapter · SSE normalisation · Health endpoint     │
└──────────────────────────────┬────────────────────────────┘
                               │ server-side credentials
┌──────────────────────────────▼────────────────────────────┐
│                     MODEL PROVIDER                          │
│ OpenAI-compatible chat-completions streaming endpoint      │
└───────────────────────────────────────────────────────────┘
```

## Implemented now

- **Presentation:** Stark-inspired dark command environment with a distinct animated core, a session rail, an operating-mode selector, and a system inspector.
- **Interaction:** Browser-local session history, session search, responsive navigation, streamed responses, stop-generation, browser speech input, and optional speech output.
- **Operating profiles:** Assistant, Analyst, Engineering, Study and Briefing. The browser sends only a profile key; the server resolves that key against an allowlist and supplies the corresponding instruction.
- **API gateway:** Server-side credentials, message-size limits, bounded recent history, streaming normalisation, provider timeout and truthful readiness information.
- **Health:** The app API and model-provider configuration are reported separately. A working API does not imply a configured model.
- **Persistence:** Session history is stored in the current browser using localStorage. It is not yet an account-backed or cross-device memory system.

## Explicit limitations

- A model provider must be configured using Vercel server-side environment variables: `AI_API_KEY`, `AI_MODEL`, and optionally `AI_BASE_URL`.
- The current API supports OpenAI-compatible `/chat/completions` streaming.
- Browser speech recognition and speech synthesis depend on the browser, operating system and available voices.
- JARVIS cannot listen in the background, inspect device sensors, control the computer, browse the web, access arbitrary files, or execute actions from this interface.
- The Research/Analyst profiles change response behaviour; they do not grant live web search or external data access.

## Next architecture stages

### 1. Durable identity and memory
Introduce authentication, a separate JARVIS database, user-owned sessions, memory records with provenance, retention controls and deletion/export. Never reuse another product's production database.

### 2. Capability registry
Each tool must declare its name, input schema, permission scope, timeout, confirmation requirement and audit event. The UI should render only tools registered and enabled by the server.

### 3. Permission broker
Read-only actions may run under explicit scoped permission. External writes, messaging, purchases, device control or destructive operations require a clear preview and per-action user confirmation. Record the request, approval, execution result and timestamp.

### 4. Context engine
Separate short-term conversation context from long-term user-approved memory and retrieved documents. Attach provenance and timestamps to facts; allow the user to inspect and remove saved context.

### 5. Voice runtime
Add push-to-talk first, then a dedicated voice session with visible listening state, interruption support and selectable voices. Background wake-word operation is platform-dependent and is not promised by the web app.

### 6. Observability and reliability
Add structured request IDs, latency and token metrics, provider error categorisation, rate limits, cost controls, automated route tests and deployment checks.

## Security invariants

1. Secrets remain server-side.
2. The model cannot silently grant itself new tools or permissions.
3. External actions require a narrow schema and an explicit approval boundary.
4. Memory is inspectable, attributable and deletable.
5. A provider/tool capability is displayed as ready only when the backend confirms it.
6. Failures are visible; the system never simulates success.
