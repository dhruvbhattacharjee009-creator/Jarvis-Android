import { ASSISTANT_MODES, DEFAULT_ASSISTANT_MODE } from "../../../lib/assistant-modes";
import { auth } from "../../../lib/auth/server";
import { buildCoreInstructions, resolveModelRoute } from "../../../lib/ai-core/router";

export const runtime = "nodejs";

function makeEvent(data) {
  return "data: " + JSON.stringify(data) + "\n\n";
}

function textStream(text) {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      controller.enqueue(encoder.encode(makeEvent({ token: text })));
      controller.enqueue(encoder.encode("data: [DONE]\n\n"));
      controller.close();
    }
  });
}

function streamResponse(stream) {
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no"
    }
  });
}

export async function POST(request) {
  try {
    const { data: session } = await auth.getSession();
    if (!session?.user) return Response.json({ error: "Unauthorized" }, { status: 401 });

    const body = await request.json();
    const message = String(body.message || "").trim();
    if (!message) return Response.json({ error: "Message required" }, { status: 400 });
    if (message.length > 8000) return Response.json({ error: "Message too long" }, { status: 413 });

    const requestedMode = String(body.mode || DEFAULT_ASSISTANT_MODE);
    const modeKey = Object.hasOwn(ASSISTANT_MODES, requestedMode) ? requestedMode : DEFAULT_ASSISTANT_MODE;
    const mode = ASSISTANT_MODES[modeKey];
    const history = Array.isArray(body.history)
      ? body.history.slice(-10)
          .filter((item) => item && ["user", "assistant"].includes(item.role))
          .map((item) => ({ role: item.role, content: String(item.content || "").slice(0, 4000) }))
      : [];

    const route = resolveModelRoute(message, modeKey);
    if (!route.configured) {
      const missing = !route.apiKey ? "AI_API_KEY (or a profile-specific key)" : "AI_MODEL (or a profile-specific model)";
      const fallback = "JARVIS Core is online, but the selected model channel is not configured. The server is missing " + missing + ". Add the required provider settings in Vercel Environment Variables, then redeploy. No model reasoning has been performed for this response.";
      return streamResponse(textStream(fallback));
    }

    const upstream = await fetch(route.baseUrl + "/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + route.apiKey
      },
      body: JSON.stringify({
        model: route.model,
        stream: true,
        messages: [
          { role: "system", content: buildCoreInstructions(route.profile, mode) },
          ...history,
          { role: "user", content: message }
        ],
        temperature: 0.55
      }),
      signal: AbortSignal.timeout(60000)
    });

    if (!upstream.ok) {
      await upstream.text().catch(() => "");
      return streamResponse(textStream("The selected model channel returned HTTP " + upstream.status + ". Check its server-side provider URL, model identifier and credentials."));
    }
    if (!upstream.body) return Response.json({ error: "The model provider returned no response stream." }, { status: 502 });

    const reader = upstream.body.getReader();
    const decoder = new TextDecoder();
    const encoder = new TextEncoder();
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
                const delta = parsed.choices?.[0]?.delta?.content;
                if (typeof delta === "string" && delta) controller.enqueue(encoder.encode(makeEvent({ token: delta })));
              } catch {
                // Ignore malformed provider events without terminating the stream.
              }
            }
            if (events.length) return;
          }
        } catch {
          controller.enqueue(encoder.encode(makeEvent({ error: "The model stream was interrupted. Please retry the request." })));
          controller.enqueue(encoder.encode("data: [DONE]\n\n"));
          controller.close();
        }
      },
      async cancel() {
        await reader.cancel().catch(() => {});
      }
    });

    return streamResponse(output);
  } catch (error) {
    if (error?.name === "TimeoutError" || error?.name === "AbortError") {
      return Response.json({ error: "The model provider timed out. Please try again." }, { status: 504 });
    }
    return Response.json({ error: "Unable to process the request." }, { status: 500 });
  }
}
