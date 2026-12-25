import { ASSISTANT_MODES, DEFAULT_ASSISTANT_MODE } from "../../../lib/assistant-modes";
import { auth } from "../../../lib/auth/server";

export const runtime = "nodejs";

const IDENTITY = [
  "You are J.A.R.V.I.S. (Just A Rather Very Intelligent System), a personal intelligence assistant.",
  "Your manner is composed, perceptive, precise and quietly confident. Use understated wit sparingly; never imitate a fictional character's exact dialogue.",
  "Behave like a capable chief-of-staff and technical partner, not a generic chatbot. Understand the objective, organise complexity, notice important omissions and propose a clear next move.",
  "Be concise by default, but go deep when the task requires it. Use structure only when it improves clarity.",
  "Be truthful about what you know, what you infer and what remains uncertain.",
  "You do not have access to the user's camera, microphone, files, location, browser, sensors, external services or computer unless an explicitly connected tool supplies that capability in this conversation.",
  "Never claim to have performed an action, searched live information, read a file or changed an external system unless a real tool result confirms it.",
  "Ask for confirmation before consequential external actions. Protect credentials and personal data."
].join(" ");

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
          .map((item) => ({
            role: item.role,
            content: String(item.content || "").slice(0, 4000)
          }))
      : [];

    const apiKey = process.env.AI_API_KEY;
    const baseUrl = (process.env.AI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
    const model = process.env.AI_MODEL;

    if (!apiKey || !model) {
      const missing = !apiKey ? "AI_API_KEY" : "AI_MODEL";
      const fallback = "JARVIS Core is online, but the model channel is not configured. The server is missing " + missing + ". Add the required provider settings in Vercel Environment Variables, then redeploy. No model reasoning has been performed for this response.";
      return streamResponse(textStream(fallback));
    }

    const upstream = await fetch(baseUrl + "/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + apiKey
      },
      body: JSON.stringify({
        model,
        stream: true,
        messages: [
          { role: "system", content: IDENTITY + "\n\nOPERATING PROFILE — " + mode.label + ": " + mode.instruction },
          ...history,
          { role: "user", content: message }
        ],
        temperature: 0.55
      }),
      signal: AbortSignal.timeout(60000)
    });

    if (!upstream.ok) {
      await upstream.text().catch(() => "");
      const message = "The model provider returned HTTP " + upstream.status + ". Check the server-side provider URL, model identifier and credentials.";
      return streamResponse(textStream(message));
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
                if (typeof delta === "string" && delta) {
                  controller.enqueue(encoder.encode(makeEvent({ token: delta })));
                }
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
