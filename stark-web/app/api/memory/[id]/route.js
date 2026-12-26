import { auth } from "../../../../lib/auth/server";
import { db } from "../../../../lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CATEGORIES = new Set(["preference", "project", "workflow", "goal", "fact"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function currentUser() {
  const { data } = await auth.getSession();
  return data?.user || null;
}

export async function PATCH(request, { params }) {
  try {
    const user = await currentUser();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    const { id } = await params;
    if (!UUID.test(id)) return Response.json({ error: "Invalid memory ID." }, { status: 400 });

    const body = await request.json();
    const content = typeof body.content === "string" ? body.content.trim() : "";
    const category = CATEGORIES.has(body.category) ? body.category : "fact";
    if (!content || content.length > 2000) {
      return Response.json({ error: "Memory must contain 1–2000 characters." }, { status: 400 });
    }

    const result = await db.query(
      `UPDATE jarvis.memories SET content = $3, category = $4, updated_at = NOW()
       WHERE id = $1 AND user_id = $2 AND user_approved = TRUE AND deleted_at IS NULL
       RETURNING id, category, content, created_at AS "createdAt", updated_at AS "updatedAt", expires_at AS "expiresAt"`,
      [id, user.id, content, category]
    );
    if (!result.rowCount) return Response.json({ error: "Memory not found." }, { status: 404 });
    return Response.json({ memory: result.rows[0] });
  } catch {
    return Response.json({ error: "Unable to update this memory." }, { status: 500 });
  }
}

export async function DELETE(_request, { params }) {
  try {
    const user = await currentUser();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    const { id } = await params;
    if (!UUID.test(id)) return Response.json({ error: "Invalid memory ID." }, { status: 400 });

    const result = await db.query(
      `UPDATE jarvis.memories SET deleted_at = NOW(), updated_at = NOW()
       WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL`,
      [id, user.id]
    );
    if (!result.rowCount) return Response.json({ error: "Memory not found." }, { status: 404 });
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "Unable to delete this memory." }, { status: 500 });
  }
}
