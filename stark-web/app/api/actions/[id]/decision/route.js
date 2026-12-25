import { createHash } from "node:crypto";
import { auth } from "../../../../../lib/auth/server";
import { db } from "../../../../../lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CATEGORIES = new Set(["preference", "project", "workflow", "goal", "fact"]);
const SCOPES = new Set(["jarvis", "lily", "shared"]);

async function currentUser() {
  const { data } = await auth.getSession();
  return data?.user || null;
}

function sameOrigin(request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try { return new URL(origin).origin === new URL(request.url).origin; }
  catch { return false; }
}

function digest(payload) {
  return createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}

export async function POST(request, { params }) {
  const client = await db.connect();
  try {
    const user = await currentUser();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    if (!sameOrigin(request)) return Response.json({ error: "Cross-origin request blocked." }, { status: 403 });
    const { id } = await params;
    if (!UUID.test(id)) return Response.json({ error: "Invalid approval ID." }, { status: 400 });
    const body = await request.json();
    if (!["approve", "reject"].includes(body.decision)) return Response.json({ error: "Decision must be approve or reject." }, { status: 400 });

    await client.query("BEGIN");
    const locked = await client.query(
      `SELECT id, capability_key, input_payload, input_digest, status, expires_at
       FROM jarvis.action_approvals
       WHERE id = $1 AND user_id = $2 FOR UPDATE`,
      [id, user.id]
    );
    const approval = locked.rows[0];
    if (!approval) {
      await client.query("ROLLBACK");
      return Response.json({ error: "Approval request not found." }, { status: 404 });
    }
    if (approval.status !== "pending") {
      await client.query("ROLLBACK");
      return Response.json({ error: "This request has already been decided or executed." }, { status: 409 });
    }
    if (new Date(approval.expires_at).getTime() <= Date.now()) {
      await client.query("UPDATE jarvis.action_approvals SET status = 'expired' WHERE id = $1 AND user_id = $2", [id, user.id]);
      await client.query("COMMIT");
      return Response.json({ error: "This approval expired. Create a new request." }, { status: 410 });
    }

    if (body.decision === "reject") {
      await client.query(
        "UPDATE jarvis.action_approvals SET status = 'rejected', decided_at = NOW(), result_summary = 'Rejected by user' WHERE id = $1 AND user_id = $2",
        [id, user.id]
      );
      await client.query("COMMIT");
      return Response.json({ ok: true, status: "rejected" });
    }

    if (approval.capability_key !== "memory.save") {
      await client.query("UPDATE jarvis.action_approvals SET status = 'failed', decided_at = NOW(), result_summary = 'Unknown capability' WHERE id = $1", [id]);
      await client.query("COMMIT");
      return Response.json({ error: "This capability is not registered." }, { status: 400 });
    }

    const payload = approval.input_payload;
    if (!payload || !CATEGORIES.has(payload.category) || !SCOPES.has(payload.personaScope) || typeof payload.content !== "string" ||
        !payload.content.trim() || payload.content.length > 2000 ||
        digest({ category: payload.category, content: payload.content, personaScope: payload.personaScope }) !== approval.input_digest) {
      await client.query("UPDATE jarvis.action_approvals SET status = 'failed', decided_at = NOW(), result_summary = 'Payload verification failed' WHERE id = $1", [id]);
      await client.query("COMMIT");
      return Response.json({ error: "Approval payload failed integrity verification." }, { status: 409 });
    }

    const settings = await client.query("SELECT memory_enabled FROM jarvis.user_settings WHERE user_id = $1", [user.id]);
    if (!settings.rows[0]?.memory_enabled) {
      await client.query("UPDATE jarvis.action_approvals SET status = 'failed', decided_at = NOW(), result_summary = 'Memory disabled before execution' WHERE id = $1", [id]);
      await client.query("COMMIT");
      return Response.json({ error: "Memory is disabled. No action was executed." }, { status: 409 });
    }

    await client.query(
      "INSERT INTO jarvis.memories (user_id, category, content, persona_scope, user_approved) VALUES ($1, $2, $3, $4, TRUE)",
      [user.id, payload.category, payload.content.trim(), payload.personaScope]
    );
    await client.query(
      "UPDATE jarvis.action_approvals SET status = 'executed', decided_at = NOW(), executed_at = NOW(), result_summary = 'Memory saved after explicit approval' WHERE id = $1 AND user_id = $2",
      [id, user.id]
    );
    await client.query("COMMIT");
    return Response.json({ ok: true, status: "executed", result: "Memory saved." });
  } catch {
    await client.query("ROLLBACK").catch(() => {});
    return Response.json({ error: "Unable to process this approval." }, { status: 500 });
  } finally {
    client.release();
  }
}
