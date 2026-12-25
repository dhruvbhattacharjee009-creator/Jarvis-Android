# JARVIS Phase 7 — Secure Action Engine

## Current registered capability

- `memory.save`: requests permission to save a user-provided memory.
- A request is owner-scoped, stored as pending, and expires after 15 minutes.
- The browser cannot execute the action directly. It can only request an approval or submit an approve/reject decision.
- Approval is rechecked server-side under a row lock.
- The payload is hashed and verified before execution.
- Execution rechecks that long-term memory is still enabled.
- Memory insertion and approval status update run in one database transaction.
- All list, lookup, decision and execution queries are scoped to the authenticated session user.
- Cross-origin state-changing requests are rejected.
- No arbitrary shell, filesystem, network, browser, or third-party account actions are exposed.

## API

- `GET /api/actions`: list the signed-in user's action audit history.
- `POST /api/actions`: request the registered `memory.save` capability.
- `POST /api/actions/:id/decision`: approve or reject a pending request.

## Limits

This is the first safe capability and approval broker, not a general autonomous computer-use engine. Additional capabilities must be explicitly registered and individually permissioned. Do not add arbitrary code execution as a capability.

## Free-tier design

Uses the existing Neon Postgres database and Vercel application. No paid API, model provider, queue, or external service is required.
