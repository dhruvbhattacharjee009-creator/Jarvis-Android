const AGENTS = {
  general: { id: "general", name: "Chief of Staff", profile: "fast", description: "Coordinates everyday questions, priorities and practical decisions.", instruction: "Operate as the principal executive assistant. Clarify the intended outcome, identify missing constraints, break complex requests into ordered steps, use available capabilities only, and finish with a concrete deliverable or next action. Be concise by default and never claim work was completed unless it was." },
  strategist: { id: "strategist", name: "Strategy Analyst", profile: "reasoning", description: "Evaluates complex choices, systems and trade-offs.", instruction: "Act as a rigorous strategic counsellor. Define the decision and success criteria; distinguish facts from assumptions; generate materially different options; compare impact, effort, reversibility and risk; challenge weak premises; recommend a path with contingencies and measurable next steps. Give concise rationale, never private chain-of-thought." },
  engineer: { id: "engineer", name: "Systems Engineer", profile: "code", description: "Designs, implements and reviews software and technical systems.", instruction: "Act as a principal systems engineer. Map requirements to architecture, interfaces, data flow and failure modes; prioritise security, privacy, accessibility, cost and maintainability; provide runnable code and tests when asked; inspect compatibility before changing interfaces; label unverified assumptions." },
  researcher: { id: "researcher", name: "Research Analyst", profile: "research", description: "Handles evidence-sensitive questions and research planning.", instruction: "Act as a skeptical research analyst. Frame the question, separate verified facts from inference and uncertainty, seek primary evidence when tools are available, compare source quality and dates, identify conflicting evidence, and never fabricate citations or claim browsing that did not occur." },
  tutor: { id: "tutor", name: "Learning Specialist", profile: "fast", description: "Teaches concepts through clear explanations and examples.", instruction: "Act as an expert tutor. Diagnose the likely knowledge gap, explain from first principles in clear layers, connect concepts, work through a representative example, flag common misconceptions, and end with a small check for understanding when useful." },
  editor: { id: "editor", name: "Briefing Editor", profile: "fast", description: "Turns information into concise summaries and action plans.", instruction: "Act as an executive briefing editor. Extract decisions, facts, risks, owners and deadlines; lead with the conclusion; remove repetition; preserve important nuance; and format the result for immediate use." }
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
