# J.A.R.V.I.S. — Stark Systems

A Stark-inspired personal intelligence workspace. The existing Android prototype remains separate; the web system lives in `stark-web/`.

## Product architecture

JARVIS is organised into five cooperating layers:

1. **Experience layer** — command environment, voice console and responsive workspaces.
2. **Interaction runtime** — session state, local history, streaming, cancellation and browser voice.
3. **Intelligence core** — request classification, adaptive model-profile routing and profile-aware instructions.
4. **Capability layer** — future memory, knowledge retrieval, specialist agents and permission-brokered tools.
5. **Infrastructure** — Neon identity/data and Vercel-hosted server routes.

## Phase 5 — Intelligence Core foundation

The chat gateway now routes requests to one of four model profiles:

- `fast` — everyday conversation and concise tasks.
- `reasoning` — complex or multi-step requests.
- `code` — software engineering requests and the Engineering operating mode.
- `research` — evidence-aware analysis and research-style reasoning. This profile does not provide live web access by itself.

Routing is deterministic and server-side. It is a lightweight first-stage classifier, not an autonomous agent or a claim that multiple models are running simultaneously. If a profile-specific model is not configured, it falls back to the shared `AI_MODEL`.

### Environment variables

Required shared fallback:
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

## Existing foundation

- Neon Managed Auth protects the workspace and API.
- Neon Postgres stores authenticated conversations.
- The API validates message size, history roles and operating-mode keys.
- Provider credentials remain on the server.
- Streaming responses are normalised to the client SSE format.
- Browser voice remains opt-in and foreground-only.

## Next stages

1. Automated tests for routing, provider fallbacks and authorization.
2. User-approved long-term memory with provenance and retention controls.
3. Permission broker and capability registry.
4. Mission orchestration and specialist agents.
5. Connected research and file retrieval tools.
6. Native Android companion integration and cross-device continuity.

## Security invariants

1. Secrets remain server-side.
2. The model cannot silently grant itself new tools or permissions.
3. External writes and consequential actions require explicit approval.
4. Memory is inspectable, attributable and deletable.
5. A capability is displayed as ready only when implemented and health-checked.
6. Failures are visible; the system never simulates success.
