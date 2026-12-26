import { auth } from "../../../lib/auth/server";
import { db } from "../../../lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MODES = new Set(["assistant", "analyst", "engineer", "study", "briefing"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function currentUser() {
  const { data } = await auth.getSession();
  return data?.user || null;
}

export async function GET() {
  try {
    const user = await currentUser();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

    const sessions = await db.query(
      `SELECT id, title, mode, created_at AS "createdAt", updated_at AS "updatedAt"
       FROM jarvis.sessions
       WHERE user_id = $1 AND archived_at IS NULL
       ORDER BY updated_at DESC
       LIMIT 40`,
      [user.id]
    );
    const ids = sessions.rows.map((item) => item.id);
    if (!ids.length) return Response.json({ sessions: [] });

    const messages = await db.query(
      `SELECT session_id AS "sessionId", role, content
       FROM jarvis.messages
       WHERE user_id = $1 AND session_id = ANY($2::uuid[])
       ORDER BY created_at ASC`,
      [user.id, ids]
    );
    const grouped = new Map();
    for (const message of messages.rows) {
      if (!grouped.has(message.sessionId)) grouped.set(message.sessionId, []);
      grouped.get(message.sessionId).push({ role: message.role, content: message.content });
    }
    return Response.json({
      sessions: sessions.rows.map((session) => ({
        id: session.id,
        title: session.title,
        mode: session.mode,
        updatedAt: new Date(session.updatedAt).getTime(),
        messages: grouped.get(session.id) || []
      }))
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Unable to load cloud sessions." }, { status: 500 });
  }
}

export async function POST(request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  let client;
  try {
    const body = await request.json();
    const id = String(body.id || "");
    if (!UUID.test(id)) return Response.json({ error: "A valid session ID is required." }, { status: 400 });

    const title = String(body.title || "New session").trim().slice(0, 80) || "New session";
    const mode = MODES.has(body.mode) ? body.mode : "assistant";
    const messages = Array.isArray(body.messages)
      ? body.messages.slice(-100).filter((item) =>
          item && ["user", "assistant"].includes(item.role) &&
          typeof item.content === "string" && item.content.length <= 20000
        )
      : [];

    client = await db.connect();
    await client.query("BEGIN");
    const saved = await client.query(
      `INSERT INTO jarvis.sessions (id, user_id, title, mode, updated_at)
       VALUES ($1, $2, $3, $4, NOW())
       ON CONFLICT (id) DO UPDATE
       SET title = EXCLUDED.title, mode = EXCLUDED.mode, updated_at = NOW()
       WHERE jarvis.sessions.user_id = EXCLUDED.user_id
       RETURNING id`,
      [id, user.id, title, mode]
    );
    if (!saved.rowCount) {
      await client.query("ROLLBACK");
      return Response.json({ error: "Session not found." }, { status: 404 });
    }

    await client.query(
      "DELETE FROM jarvis.messages WHERE session_id = $1 AND user_id = $2",
      [id, user.id]
    );
    for (const message of messages) {
      await client.query(
        "INSERT INTO jarvis.messages (session_id, user_id, role, content) VALUES ($1, $2, $3, $4)",
        [id, user.id, message.role, message.content]
      );
    }
    await client.query("COMMIT");
    return Response.json({ ok: true, id, messageCount: messages.length });
  } catch {
    if (client) await client.query("ROLLBACK").catch(() => {});
    return Response.json({ error: "Unable to save this session to JARVIS cloud memory." }, { status: 500 });
  } finally {
    client?.release();
  }
}
