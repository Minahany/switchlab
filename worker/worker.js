/* SWITCHLAB AI proxy — Cloudflare Worker.
   The model key never reaches the page. Only the summary payload is forwarded. */

const ALLOWED = [
  "https://minahany.github.io",
  "http://localhost:8080",
  "http://127.0.0.1:8080"
];

const MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const FALLBACK_MODEL = "@cf/meta/llama-3.1-8b-instruct";

function cors(origin) {
  const ok = ALLOWED.includes(origin);
  return {
    "access-control-allow-origin": ok ? origin : ALLOWED[0],
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "content-type",
    "access-control-max-age": "86400",
    "vary": "Origin"
  };
}

function json(body, status, origin) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: Object.assign({ "content-type": "application/json; charset=utf-8" }, cors(origin))
  });
}

function extractJson(text) {
  if (!text) return null;
  let s = String(text).trim();
  s = s.replace(/^```(?:json)?/i, "").replace(/```$/,"").trim();
  const start = s.indexOf("{");
  const end = s.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  try { return JSON.parse(s.slice(start, end + 1)); } catch (e) { return null; }
}

async function runModel(env, system, payload) {
  const messages = [
    { role: "system", content: system },
    { role: "user", content: JSON.stringify(payload) }
  ];
  const attempts = [MODEL, FALLBACK_MODEL];
  let lastErr = null;
  for (const model of attempts) {
    try {
      const out = await env.AI.run(model, { messages, max_tokens: 420, temperature: 0.2 });
      const text = out && (out.response || out.result || "");
      const parsed = extractJson(text);
      if (parsed) return { model, parsed, text };
      lastErr = new Error("unparseable model output");
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error("model failed");
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
    if (request.method !== "POST") return json({ error: "POST only" }, 405, origin);
    if (!ALLOWED.includes(origin)) return json({ error: "origin not allowed" }, 403, origin);

    let body;
    try { body = await request.json(); } catch (e) { return json({ error: "invalid json" }, 400, origin); }

    const system = String(body.system || "").slice(0, 2000);
    const payload = body.payload;
    if (!system || !payload || typeof payload !== "object") return json({ error: "missing system or payload" }, 400, origin);
    const size = JSON.stringify(payload).length;
    if (size > 6000) return json({ error: "payload too large" }, 413, origin);

    try {
      const out = await runModel(env, system, payload);
      return json({ model: out.model, result: out.parsed, raw: out.text.slice(0, 1200) }, 200, origin);
    } catch (err) {
      return json({ error: "model unavailable", detail: String(err && err.message || err).slice(0, 200) }, 502, origin);
    }
  }
};
