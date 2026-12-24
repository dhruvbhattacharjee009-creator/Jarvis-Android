export const runtime = "nodejs";

const SYSTEM_PROMPT = [
  "You are JARVIS, a capable, precise personal AI assistant.",
  "Use a calm, clear, professional tone with subtle wit when appropriate.",
  "Be transparent about uncertainty and never claim to have performed actions you did not perform.",
  "Ask for confirmation before consequential external actions.",
].join(" ");

function event(data) {
  return "data: " + JSON.stringify(data) + "\n\n";
}

function streamText(text) {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      controller.enqueue(encoder.encode(event({ token: text })));
      controller.enqueue(encoder.encode("data: [DONE]\n\n"));
      controller.close();
    },
  });
}

export async function POST(req) {
  try {
    const body = await req.json();
    const message = String(body.message || "").trim();
    if (!message) return Response.json({ error: "Message required" }, { status: 400 });
    if (message.length > 8000) return Response.json({ error: "Message too long" }, { status: 413 });

    const history = Array.isArray(body.history)
      ? body.history.slice(-10).filter((item) => ["user", "assistant"].includes(item.role))
          .map((item) => ({ role: item.role, content: String(item.content || "").slice(0, 4000) }))
      : [];

    const key = process.env.AI_API_KEY;
    const base = (process.env.AI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
    const model = process.env.AI_MODEL;

    if (!key || !model) {
      const fallback = "I’m online, but no AI model provider is configured yet. Add AI_API_KEY and AI_MODEL as server-side environment variables (and AI_BASE_URL if using a compatible provider) to enable full responses.";
      return new Response(streamText(fallback), {
        headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive" },
      });
    }

    const upstream = await fetch(base + "/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
      body: JSON.stringify({
        model,
        stream: true,
        messages: [{ role: "system", content: SYSTEM_PROMPT }, ...history, { role: "user", content: message }],
        temperature: 0.6,
      }),
      signal: AbortSignal.timeout(60000),
    });

    if (!upstream.ok) {
      const detail = await upstream.text().catch(() => "");
      const safeMessage = "The AI provider returned an error (" + upstream.status + "). Check the server-side provider URL, model and credentials.";
      return new Response(streamText(safeMessage), {
        headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform" },
      });
    }
    if (!upstream.body) {
      return Response.json({ error: "The AI provider returned no response stream." }, { status: 502 });
    }

    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    const reader = upstream.body.getReader();
    let buffer = "";

    const output = new ReadableStream({
      async pull(controller) {
        try {
          while (true) {
            const { value, done } = await reader.read();
            if (done) {
              controller.enqueue(encoder.encode("data: [DONE]\n\n"));
              controller.close();
              return;
            }
            buffer += decoder.decode(value, { stream: true });
            const events = buffer.split("\n\n");
            buffer = events.pop() || "";
            for (const raw of events) {
              const line = raw.split("\n").find((part) => part.startsWith("data:"));
              if (!line) continue;
              const payload = line.slice(5).trim();
              if (!payload || payload === "[DONE]") continue;
              try {
                const parsed = JSON.parse(payload);
                const token = parsed.choices?.[0]?.delta?.content;
                if (typeof token === "string" && token.length) {
                  controller.enqueue(encoder.encode(event({ token })));
                }
              } catch {
                // Ignore incomplete or non-JSON provider events.
              }
            }
            if (events.length) return;
          }
        } catch {
          controller.enqueue(encoder.encode(event({ error: "The response stream was interrupted. Please try again." })));
          controller.enqueue(encoder.encode("data: [DONE]\n\n"));
          controller.close();
        }
      },
      async cancel() {
        await reader.cancel().catch(() => {});
      },
    });

    return new Response(output, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  } catch {
    return Response.json({ error: "Unable to process request" }, { status: 500 });
  }
}
