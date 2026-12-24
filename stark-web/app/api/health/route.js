export async function GET() {
  const aiReady = Boolean(process.env.AI_API_KEY && process.env.AI_MODEL);
  return Response.json({
    ok: true,
    service: "jarvis-core",
    version: "0.2.0",
    aiReady,
    providerConfigured: aiReady,
    timestamp: new Date().toISOString()
  }, {
    headers: { "Cache-Control": "no-store" }
  });
}
