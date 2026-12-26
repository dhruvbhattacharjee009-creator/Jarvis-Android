# JARVIS memory and permissions — implementation contract

## Memory model

JARVIS separates three kinds of context:

1. **Conversation history** — messages attached to a session; retained as user data.
2. **Long-term memory** — small, user-approved facts/preferences with category, source and optional expiry.
3. **Retrieved context** — temporary material fetched for one request; not silently promoted into memory.

Long-term memory is opt-in per account. The default is disabled. The user must be able to inspect, correct and delete each memory. A memory must retain provenance (source session/message where available) and may have an expiry.

## Identity and data isolation

- Authentication must be established before any database-backed route is enabled.
- The authenticated subject is derived from a verified server-side session, never from a browser-supplied user ID.
- Every query is scoped by that subject.
- A separate JARVIS database is required. Do not reuse the SOCIALX `muddy-credit` database or another app's database.
- No model API keys, passwords, or authentication tokens are stored in memory rows.

## Action approvals

An approval record is bound to a user, capability key, request summary and input digest. Approvals expire. Changing the action inputs invalidates the prior approval. Approval is not execution: the server must revalidate the capability and inputs at execution time and record the outcome.

## Migration

The initial schema is at `db/migrations/0001_jarvis_memory.sql`. Apply it only to a dedicated JARVIS database after the authentication design is selected. It creates tables for user settings, sessions, messages, approved memories and action approval records.

## Not yet active

This is a schema and security contract, not a live memory feature. The deployed app still uses browser-local session storage until authentication and a dedicated database are connected.
