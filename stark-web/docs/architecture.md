# J.A.R.V.I.S. system architecture

## Product principle

JARVIS is a personal intelligence system, not a chatbot skin. The interface communicates what the assistant is doing, which operating profile is active, and which capabilities are genuinely available.

The system is deliberately capability-honest. A visual module is never shown as connected unless an implementation and a successful health check exist.

## Runtime layers

```text
PRESENTATION
  Command rail · JARVIS core · System inspector · Voice console
        |
INTERACTION / SESSION
  Session state · Local history · Cloud persistence · SSE · Voice
        |
INTELLIGENCE CORE
  Request classifier · Adaptive model routing · Profile instructions
        |
CAPABILITY LAYER (incremental)
  Memory · Knowledge retrieval · Permission broker · Specialist agents
        |
MODEL PROVIDER ADAPTERS
  OpenAI-compatible endpoints · Profile-specific model configuration
        |
INFRASTRUCTURE
  Neon Auth + Postgres · Vercel server routes · Android companion
```

## Implemented

- **Presentation:** Dark command environment with animated JARVIS core, session rail, operating-mode selector and system inspector.
- **Interaction:** Session history, search, responsive navigation, streamed responses, stop-generation and browser speech input/output where supported.
- **Operating profiles:** Assistant, Analyst, Engineering, Study and Briefing. The server resolves profile keys against an allowlist.
- **Authentication and persistence:** Neon Managed Auth protects the workspace; authenticated sessions are persisted in Neon Postgres.
- **API gateway:** Server-side credentials, bounded message/history input, timeout, SSE normalisation and health reporting.
- **Intelligence Core — Phase 5 foundation:** A deterministic server-side classifier routes requests to fast, reasoning, code or research model profiles. Profile-specific model/key/base URL environment variables override the shared provider settings. Missing profile overrides fall back to the shared `AI_MODEL` and `AI_API_KEY`.
- **Long-term memory — Phase 6 foundation:** An authenticated Memory Vault lets the operator enable/disable memory, manually add approved items, inspect them and delete them. Chat retrieves up to 12 non-expired approved items only when memory is enabled. Memory retrieval is optional and fails open to ordinary chat if the memory store is unavailable.
- **Health:** The health endpoint reports whether each profile resolves to a configured model and key without exposing model identifiers or credentials.

## Model routing profiles

| Profile | Intended use |
|---|---|
| fast | Everyday questions and short tasks |
| reasoning | Complex or multi-step requests |
| code | Software engineering and development |
| research | Evidence-aware reasoning and analysis |

Routing is a first-stage heuristic. It does not run multiple agents, browse the web, retrieve files or execute tools. The research profile alone does not provide live sources or citations.

## Provider configuration

Shared fallback:
- `AI_API_KEY`
- `AI_MODEL`
- `AI_BASE_URL` (optional; defaults to `https://api.openai.com/v1`)

Optional per-profile overrides:
- `AI_API_KEY_FAST`, `AI_MODEL_FAST`, `AI_BASE_URL_FAST`
- `AI_API_KEY_REASONING`, `AI_MODEL_REASONING`, `AI_BASE_URL_REASONING`
- `AI_API_KEY_CODE`, `AI_MODEL_CODE`, `AI_BASE_URL_CODE`
- `AI_API_KEY_RESEARCH`, `AI_MODEL_RESEARCH`, `AI_BASE_URL_RESEARCH`

All keys must remain server-side in Vercel environment variables.

## Explicit limitations and next stages

- A compatible AI provider must be configured before full model reasoning is available.
- No live web research, file ingestion, automatic memory extraction, external action tools or autonomous agents are implemented yet. Memory is explicitly user-entered; JARVIS does not silently promote conversation content into long-term memory.
- Browser speech services are browser/device-dependent. The microphone is opt-in and foreground-only; there is no background wake-word listener.
- Next: memory editing UI and expiry controls; routing tests and provider error handling; capability registry and permission broker; mission orchestration; connected research/file tools; native Android integration and cross-device continuity.

## Security invariants

1. Secrets remain server-side.
2. The model cannot silently grant itself tools or permissions.
3. External writes and consequential actions require explicit approval.
4. Memory must be inspectable, attributable and deletable.
5. A capability is displayed as ready only when implemented and health-checked.
6. Failures are visible; the system never simulates success.


## Phase 7 — Secure Action Engine

- An owner-scoped approval broker records pending action requests with a 15-minute expiry.
- The first registered capability is `memory.save`; it creates an approved memory only after explicit user approval.
- The decision endpoint locks the approval row, verifies owner, pending status, expiry and SHA-256 payload integrity, then executes the memory insert and audit update in one transaction.
- Cross-origin state-changing requests are rejected. No arbitrary code, shell, filesystem, network or third-party account execution is exposed.
- `/actions` provides the permission and audit workspace. The command rail links to both Memory Vault and Action Control.
- This phase uses the existing Neon and Vercel resources; it introduces no paid dependency.


## Phase 8 — Specialist Agent Orchestration

- A deterministic server-side dispatcher selects one specialist from an allowlisted registry: Chief of Staff, Strategy Analyst, Systems Engineer, Research Analyst, Learning Specialist or Briefing Editor.
- Existing operating modes can explicitly select the matching specialist; otherwise intent rules dispatch the request.
- The selected specialist contributes a bounded role instruction while the existing model router selects the compatible model profile.
- Execution is deliberately single-pass: one provider completion per user turn. This avoids silently multiplying inference usage or introducing new paid infrastructure in this ₹0 project.
- The model is not told that other agents collaborated or that tools ran. No specialist can grant itself capabilities; external writes remain behind Phase 7 approval controls.
- The health endpoint exposes the public agent directory and execution mode without secrets.
