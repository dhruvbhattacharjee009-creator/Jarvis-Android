const PROFILE_ENV = {
  fast: { model: "AI_MODEL_FAST", key: "AI_API_KEY_FAST", base: "AI_BASE_URL_FAST" },
  reasoning: { model: "AI_MODEL_REASONING", key: "AI_API_KEY_REASONING", base: "AI_BASE_URL_REASONING" },
  code: { model: "AI_MODEL_CODE", key: "AI_API_KEY_CODE", base: "AI_BASE_URL_CODE" },
  research: { model: "AI_MODEL_RESEARCH", key: "AI_API_KEY_RESEARCH", base: "AI_BASE_URL_RESEARCH" }
};

const COMPLEXITY_TERMS = /\b(architect|architecture|compare|design|debug|evaluate|investigate|multi[- ]step|plan|research|reason|trade[- ]off|workflow|build|implement|analyse|analyze)\b/i;
const RESEARCH_TERMS = /\b(research|sources|evidence|latest|current|papers|studies|verify|fact[- ]check)\b/i;
const CODE_TERMS = /\b(code|coding|program|programming|debug|repo|repository|api|database|typescript|javascript|python|android|kotlin|deploy|build an app)\b/i;

export function classifyRequest(message, modeKey = "assistant") {
  const text = String(message || "");
  if (modeKey === "engineer" || CODE_TERMS.test(text)) {
    return { profile: "code", reason: "engineering intent" };
  }
  const complex = text.length > 700 || COMPLEXITY_TERMS.test(text);
  if (modeKey === "analyst" || RESEARCH_TERMS.test(text)) {
    return { profile: complex ? "reasoning" : "research", reason: "analysis or research intent" };
  }
  if (modeKey === "study") {
    return { profile: complex ? "reasoning" : "fast", reason: "learning task" };
  }
  if (modeKey === "briefing") {
    return { profile: "fast", reason: "briefing request" };
  }
  return { profile: complex ? "reasoning" : "fast", reason: complex ? "multi-step or complex request" : "everyday request" };
}

export function getModelProfileStatus(profile) {
  const envNames = PROFILE_ENV[profile];
  if (!envNames) return { profile, configured: false, dedicatedModel: false };
  const model = process.env[envNames.model] || process.env.AI_MODEL || "";
  const apiKey = process.env[envNames.key] || process.env.AI_API_KEY || "";
  return {
    profile,
    configured: Boolean(model && apiKey),
    dedicatedModel: Boolean(process.env[envNames.model])
  };
}

export function resolveModelRoute(message, modeKey) {
  const classification = classifyRequest(message, modeKey);
  const envNames = PROFILE_ENV[classification.profile];
  const model = process.env[envNames.model] || process.env.AI_MODEL || "";
  const apiKey = process.env[envNames.key] || process.env.AI_API_KEY || "";
  const baseUrl = (process.env[envNames.base] || process.env.AI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  return {
    ...classification,
    model,
    apiKey,
    baseUrl,
    configured: Boolean(model && apiKey),
    usesProfileSpecificModel: Boolean(process.env[envNames.model])
  };
}

export function buildCoreInstructions(profile, mode) {
  const routing = {
    fast: "Use an efficient response strategy. Answer directly and avoid unnecessary decomposition.",
    reasoning: "Treat this as a complex task. Internally organise the problem, check assumptions and produce a concise, well-supported result. Do not reveal private chain-of-thought; provide conclusions and useful rationale.",
    code: "Prioritise correct, maintainable and secure engineering. Distinguish proposed code from code that has actually been run, tested or deployed.",
    research: "Use evidence-aware reasoning. Clearly separate known facts, assumptions and uncertainty. You do not have live browsing or source retrieval unless a connected tool explicitly provides it."
  };
  return [
    "You are J.A.R.V.I.S. (Just A Rather Very Intelligent System), a personal intelligence assistant.",
    "Your manner is composed, perceptive, precise and quietly confident. Use understated wit sparingly; never imitate a fictional character's exact dialogue.",
    "Behave like a capable chief-of-staff and technical partner, not a generic chatbot. Understand the objective, organise complexity, notice important omissions and propose a clear next move.",
    "Be concise by default, but go deep when the task requires it. Use structure only when it improves clarity.",
    "Be truthful about what you know, what you infer and what remains uncertain.",
    "You do not have access to the user's camera, microphone, files, location, browser, sensors, external services or computer unless an explicitly connected tool supplies that capability in this conversation.",
    "Never claim to have performed an action, searched live information, read a file or changed an external system unless a real tool result confirms it.",
    "Ask for confirmation before consequential external actions. Protect credentials and personal data.",
    "OPERATING PROFILE — " + mode.label + ": " + mode.instruction,
    "JARVIS ROUTING PROFILE — " + profile.toUpperCase() + ": " + routing[profile]
  ].join("\n\n");
}
