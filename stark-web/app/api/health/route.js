import { resolveModelRoute } from "../../../lib/ai-core/router";

export async function GET() {
  const aiReady = Boolean(process.env.AI_API_KEY && process.env.AI_MODEL);
  const databaseReady = Boolean(process.env.DATABASE_URL);
  const authReady = Boolean(process.env.NEON_AUTH_BASE_URL && process.env.NEON_AUTH_COOKIE_SECRET);
  const modelProfiles = ["fast", "reasoning", "code", "research"].map((profile) => {
    const probe = resolveModelRoute("health check", profile === "code" ? "engineer" : profile === "research" ? "analyst" : "assistant");
    return { profile, configured: probe.configured, dedicatedModel: probe.usesProfileSpecificModel };
  });
  return Response.json({
    ok: true,
    service: "jarvis-core",
    version: "0.4.0",
    aiReady,
    databaseReady,
    authReady,
    providerConfigured: aiReady,
    orchestration: "adaptive-model-routing-v1",
    modelProfiles,
    timestamp: new Date().toISOString()
  }, {
    headers: { "Cache-Control": "no-store" }
  });
}
