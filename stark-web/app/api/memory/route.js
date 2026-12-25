import { auth } from "../../../lib/auth/server";
import { db } from "../../../lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CATEGORIES = new Set(["preference", "project", "workflow", "goal", "fact"]);
const SCOPES = new Set(["jarvis", "lily", "shared"]);

async function currentUser() {
  const { data } = await auth.getSession();
  return data?.user || null;
}

export async function GET() {
  try {
    const user = await currentUser();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

    const settings = await db.query(
      "SELECT memory_enabled AS enabled FROM jarvis.user_settings WHERE user_id = $1",
      [user.id]
    );
    const memories = await db.query(
      `SELECT id, category, content, persona_scope AS "personaScope", created_at AS "createdAt", updated_at AS "updatedAt", expires_at AS "expiresAt"
       FROM jarvis.memories
       WHERE user_id = $1 AND user_approved = TRUE AND deleted_at IS NULL
         AND (expires_at IS NULL OR expires_at > NOW())
       ORDER BY updated_at DESC
       LIMIT 100`,
      [user.id]
    );

    return Response.json({
      enabled: settings.rows[0]?.enabled ?? false,
      memories: memories.rows
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Unable to load JARVIS memory." }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const user = await currentUser();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    const body = await request.json();
    if (typeof body.enabled !== "boolean") {
      return Response.json({ error: "A boolean enabled value is required." }, { status: 400 });
    }

    await db.query(
      `INSERT INTO jarvis.user_settings (user_id, memory_enabled, updated_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (user_id) DO UPDATE
       SET memory_enabled = EXCLUDED.memory_enabled, updated_at = NOW()`,
      [user.id, body.enabled]
    );
    return Response.json({ ok: true, enabled: body.enabled });
  } catch {
    return Response.json({ error: "Unable to update memory settings." }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const user = await currentUser();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    const body = await request.json();
    const category = CATEGORIES.has(body.category) ? body.category : "fact";
    const personaScope = SCOPES.has(body.personaScope) ? body.personaScope : "shared";
    const content = typeof body.content === "string" ? body.content.trim() : "";
    if (!content || content.length > 2000) {
      return Response.json({ error: "Memory must contain 1–2000 characters." }, { status: 400 });
    }

    const settings = await db.query(
      "SELECT memory_enabled FROM jarvis.user_settings WHERE user_id = $1",
      [user.id]
    );
    if (!settings.rows[0]?.memory_enabled) {
      return Response.json({ error: "Enable long-term memory before adding items." }, { status: 409 });
    }

    const result = await db.query(
      `INSERT INTO jarvis.memories (user_id, category, content, persona_scope, user_approved)
       VALUES ($1, $2, $3, $4, TRUE)
       RETURNING id, category, content, persona_scope AS "personaScope", created_at AS "createdAt", updated_at AS "updatedAt", expires_at AS "expiresAt"`,
      [user.id, category, content, personaScope]
    );
    return Response.json({ memory: result.rows[0] }, { status: 201 });
  } catch {
    return Response.json({ error: "Unable to save this memory." }, { status: 500 });
  }
}
