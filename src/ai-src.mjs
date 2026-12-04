/* Money Trail chat: calls Claude straight from this page with the owner's own API key.
   Same contract as the Claude page's sampling: sample(messages, opts) resolves with {text},
   or rejects with an error carrying a short .code the page turns into plain words. */
import Anthropic from "@anthropic-ai/sdk";

const FALLBACK_MODELS = new Set(["claude-opus-5-5"]); // Haiku 5.5 has no server-side fallback

function fail(code, text) {
  const e = new Error(code);
  e.code = code;
  if (text) e.text = text;
  return e;
}

function mapError(err, text) {
  if (err && err.code) return err;
  if (err instanceof Anthropic.APIUserAbortError) return fail("cancelled", text);
  if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) return fail("bad_key", text);
  if (err instanceof Anthropic.RateLimitError) return fail("rate_limited", text);
  if (err instanceof Anthropic.BadRequestError) return fail("bad_request", text);
  if (err instanceof Anthropic.APIConnectionError) return fail("offline", text);
  if (err instanceof Anthropic.APIError) return fail("server", text);
  return fail("unknown", text);
}

/* A phone screenshot shrunk to a size Claude reads well, as base64 JPEG. */
function imageBlock(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const max = 1568;
      const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      const data = canvas.toDataURL("image/jpeg", 0.86).split(",")[1];
      resolve({ type: "image", source: { type: "base64", media_type: "image/jpeg", data } });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(fail("bad_image"));
    };
    img.src = url;
  });
}

function textOf(message) {
  return message.content.filter((b) => b.type === "text").map((b) => b.text).join("").trim();
}

export async function sample(messages, opts) {
  if (!opts.key) throw fail("no_key");
  const client = new Anthropic({ apiKey: opts.key, dangerouslyAllowBrowser: true, maxRetries: 2 });
  const pageTools = opts.tools || [];
  const byName = new Map(pageTools.map((t) => [t.name, t]));
  const tools = pageTools.map((t) => ({ name: t.name, description: t.description, input_schema: t.inputSchema }));
  const images = opts.images || [];

  const msgs = messages.map((m) => ({ role: m.role, content: m.content }));
  if (images.length) {
    const blocks = await Promise.all(images.slice(0, 4).map(imageBlock));
    const last = msgs[msgs.length - 1];
    last.content = [...blocks, { type: "text", text: String(last.content) }];
  }

  let said = ""; // text from earlier steps, shown if the last step says nothing
  for (let step = 0; step < 8; step++) {
    const params = {
      model: opts.model,
      max_tokens: 16000,
      output_config: { effort: images.length ? "medium" : "low" },
      messages: msgs,
    };
    if (tools.length) params.tools = tools;
    if (FALLBACK_MODELS.has(opts.model)) {
      params.betas = ["server-side-fallback-2026-07-01"];
      params.fallbacks = "default";
    }

    let live = "";
    const stream = client.beta.messages.stream(params, { signal: opts.signal });
    stream.on("text", (delta) => {
      live += delta;
      if (opts.onText) opts.onText({ text: live });
    });

    let message;
    try {
      message = await stream.finalMessage();
    } catch (err) {
      throw mapError(err, said);
    }

    const text = textOf(message);
    if (message.stop_reason === "refusal") throw fail("refused", said);

    if (message.stop_reason === "pause_turn") {
      msgs.push({ role: "assistant", content: message.content });
      continue;
    }

    const uses = message.content.filter((b) => b.type === "tool_use");
    if (message.stop_reason !== "tool_use" || !uses.length) {
      return { text: text || said || "Done." };
    }
    if (text) said = text;

    msgs.push({ role: "assistant", content: message.content });
    const results = [];
    for (const use of uses) {
      const tool = byName.get(use.name);
      if (!tool) {
        results.push({ type: "tool_result", tool_use_id: use.id, is_error: true, content: "There is no tool with that name." });
        continue;
      }
      try {
        const out = await tool.execute(use.input && typeof use.input === "object" ? use.input : {});
        results.push({ type: "tool_result", tool_use_id: use.id, content: typeof out === "string" ? out : JSON.stringify(out == null ? {} : out) });
      } catch (err) {
        results.push({ type: "tool_result", tool_use_id: use.id, is_error: true, content: String((err && err.message) || err) });
      }
    }
    msgs.push({ role: "user", content: results });
  }
  throw fail("too_many_steps", said);
}
