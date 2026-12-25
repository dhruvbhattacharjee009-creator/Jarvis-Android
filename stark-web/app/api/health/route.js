export async function GET() {
  const aiReady = Boolean(process.env.AI_API_KEY && process.env.AI_MODEL);
  const databaseReady = Boolean(process.env.DATABASE_URL);
  const authReady = Boolean(process.env.NEON_AUTH_BASE_URL && process.env.NEON_AUTH_COOKIE_SECRET);
  return Response.json({
    ok: true,
    service: "jarvis-core",
    version: "0.3.0",
    aiReady,
    databaseReady,
    authReady,
    providerConfigured: aiReady,
    timestamp: new Date().toISOString()
  }, {
    headers: { "Cache-Control": "no-store" }
  });
}
