import { getModelProfileStatus } from "../../../lib/ai-core/router";
import { getAgentDirectory } from "../../../lib/agents/registry";

export async function GET() {
  const aiReady = modelProfiles.every((profile) => profile.configured);
  const databaseReady = Boolean(process.env.DATABASE_URL);
  const authReady = Boolean(process.env.NEON_AUTH_BASE_URL && process.env.NEON_AUTH_COOKIE_SECRET);
  const modelProfiles = ["fast", "reasoning", "code", "research"].map(getModelProfileStatus);
  return Response.json({
    ok: true,
    service: "jarvis-core",
    version: "0.4.1",
    aiReady,
    databaseReady,
    authReady,
    providerConfigured: aiReady,
    provider: modelProfiles[0]?.provider || "none",
    providerSetupRequired: !aiReady,
    freeModel: process.env.CLOUDFLARE_AI_MODEL || "@cf/google/gemma-4-26b-a4b-it",
    orchestration: "specialist-dispatch-v1",
    agentExecution: "specialist-dispatch-v1",
    collaborationEngine: "lily-independent-review-then-jarvis-critique-v1",
    collaborationEnabled: true,
    integrationHub: "native-modules-and-portable-export-v1",
    specialistAgents: getAgentDirectory(),
    actionEngine: "approval-broker-v1",
    registeredCapabilities: ["memory.save"],
    modelProfiles,
    timestamp: new Date().toISOString()
  }, {
    headers: { "Cache-Control": "no-store" }
  });
}
