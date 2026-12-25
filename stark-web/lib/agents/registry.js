const AGENTS = {
  general: { id: "general", name: "Chief of Staff", profile: "fast", description: "Coordinates everyday questions, priorities and practical decisions.", instruction: "Own the request end-to-end. Clarify the objective internally, identify the useful output and deliver it directly." },
  strategist: { id: "strategist", name: "Strategy Analyst", profile: "reasoning", description: "Evaluates complex choices, systems and trade-offs.", instruction: "Use a structured decision method: define the objective, surface assumptions, compare viable paths, assess risks and give a reasoned conclusion. Show concise rationale, not private chain-of-thought." },
  engineer: { id: "engineer", name: "Systems Engineer", profile: "code", description: "Designs, implements and reviews software and technical systems.", instruction: "Think like a senior engineer. Check constraints, interfaces, failure modes, security and testability. Give runnable, maintainable implementation guidance and distinguish verified work from suggestions." },
  researcher: { id: "researcher", name: "Research Analyst", profile: "research", description: "Handles evidence-sensitive questions and research planning.", instruction: "Separate established facts, assumptions and unknowns. Never fabricate sources or imply live browsing. State what evidence would verify important claims." },
  tutor: { id: "tutor", name: "Learning Specialist", profile: "fast", description: "Teaches concepts through clear explanations and examples.", instruction: "Teach from first principles, adapt explanations to the learner's level, use a worked example where helpful and check understanding naturally." },
  editor: { id: "editor", name: "Briefing Editor", profile: "fast", description: "Turns information into concise summaries and action plans.", instruction: "Prioritise the signal. Lead with the conclusion, then essential context, risks and clear next steps. Keep the output concise." }
};
const RULES = [
  { agent: "engineer", test: /\b(code|coding|program|debug|repository|repo|api|database|typescript|javascript|python|android|kotlin|deploy|software|build an app|architecture)\b/i },
  { agent: "researcher", test: /\b(research|sources|evidence|latest|current|papers|studies|verify|fact.?check|literature)\b/i },
  { agent: "tutor", test: /\b(teach|explain|learn|study|understand|lesson|chapter|concept|practice|quiz)\b/i },
  { agent: "editor", test: /\b(briefing|summari[sz]e|executive summary|key points|prioriti[sz]e|action plan)\b/i },
  { agent: "strategist", test: /\b(architect|strategy|strategic|compare|evaluate|decision|trade.?off|plan|design|investigate|complex)\b/i }
];
export function resolveSpecialist(message, modeKey = "assistant") {
  const forced = { engineer: "engineer", analyst: "strategist", study: "tutor", briefing: "editor" }[modeKey];
  const selected = forced || RULES.find((rule) => rule.test.test(String(message || "")))?.agent || "general";
  const agent = AGENTS[selected];
  return { ...agent, dispatchReason: forced ? "operating mode" : selected === "general" ? "general assistance" : "request intent", execution: "single-pass" };
}
export function getAgentDirectory() {
  return Object.values(AGENTS).map(({ id, name, profile, description }) => ({ id, name, profile, description }));
}
export function buildAgentInstructions(agent) {
  return [
    "SPECIALIST AGENT — " + agent.name.toUpperCase() + " (" + agent.id + ").",
    agent.instruction,
    "You are one specialist within JARVIS. Do not claim that other agents ran, collaborated, reviewed your answer or used tools unless the system actually did so.",
    "If the request needs a capability not connected here, state that limitation and provide the best safe next step."
  ].join("\n\n");
}
