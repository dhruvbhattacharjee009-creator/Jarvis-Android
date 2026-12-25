import { createHash } from "node:crypto";
import { auth } from "../../../lib/auth/server";
import { db } from "../../../lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CAPABILITY = "memory.save";
const CATEGORIES = new Set(["preference", "project", "workflow", "goal", "fact"]);
const SCOPES = new Set(["jarvis", "lily", "shared"]);
const TTL_MINUTES = 15;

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

export async function GET() {
  try {
    const user = await currentUser();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    const result = await db.query(
      `SELECT id, capability_key AS capability, request_summary AS summary, status,
              created_at AS "createdAt", expires_at AS "expiresAt",
              decided_at AS "decidedAt", executed_at AS "executedAt",
              result_summary AS "result"
       FROM jarvis.action_approvals
       WHERE user_id = $1
       ORDER BY created_at DESC LIMIT 50`,
      [user.id]
    );
    return Response.json({ approvals: result.rows }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Unable to load action history." }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const user = await currentUser();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    if (!sameOrigin(request)) return Response.json({ error: "Cross-origin request blocked." }, { status: 403 });

    const body = await request.json();
    if (body.capability !== CAPABILITY) return Response.json({ error: "Capability is not available." }, { status: 400 });
    const category = CATEGORIES.has(body.category) ? body.category : "fact";
    const personaScope = SCOPES.has(body.personaScope) ? body.personaScope : "shared";
    const content = typeof body.content === "string" ? body.content.trim() : "";
    if (!content || content.length > 2000) return Response.json({ error: "Memory content must contain 1–2000 characters." }, { status: 400 });

    const settings = await db.query("SELECT memory_enabled FROM jarvis.user_settings WHERE user_id = $1", [user.id]);
    if (!settings.rows[0]?.memory_enabled) return Response.json({ error: "Enable long-term memory before requesting this action." }, { status: 409 });

    const payload = { category, content, personaScope };
    const summary = "Save an approved " + category + " memory (" + content.length + " characters).";
    const result = await db.query(
      `INSERT INTO jarvis.action_approvals
         (user_id, capability_key, request_summary, input_digest, input_payload, status, expires_at)
       VALUES ($1, $2, $3, $4, $5::jsonb, 'pending', NOW() + INTERVAL '${TTL_MINUTES} minutes')
       RETURNING id, capability_key AS capability, request_summary AS summary, status,
                 created_at AS "createdAt", expires_at AS "expiresAt"`,
      [user.id, CAPABILITY, summary, digest(payload), JSON.stringify(payload)]
    );
    return Response.json({ approval: result.rows[0] }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Unable to create an approval request." }, { status: 500 });
  }
}
