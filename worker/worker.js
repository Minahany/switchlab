/* SWITCHLAB AI proxy — Cloudflare Worker.
   The model key never reaches the page. Only the summary payload is forwarded. */

const ALLOWED = [
  "https://minahany.github.io",
  "http://localhost:8080",
  "http://127.0.0.1:8080"
];

const MODELS = [
  "@cf/ibm-granite/granite-4.0-h-micro",
  "@cf/meta/llama-4-scout-17b-16e-instruct",
  "@cf/google/gemma-4-26b-a4b-it"
];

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

const CONDITIONS = ["cue200", "cue1000", "switch75", "switch25"];
const RULES = ["shape", "colour", "size"];

/* Models drift on enumerated fields. Repair the two menu fields here, without
   touching the model's wording, so a valid plan is not thrown away. */
function normalise(p) {
  if (!p || typeof p !== "object") return p;
  const c = String(p.condition || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  p.condition = CONDITIONS.find((x) => c.includes(x)) || "cue200";
  const r = String(p.rule || "").toLowerCase();
  p.rule = RULES.find((x) => r.includes(x)) || "shape";
  const num = (v) => {
    const n = parseFloat(String(v).replace(/[^0-9.\-]/g, ""));
    return isFinite(n) ? n : null;
  };
  let lo = num(p.predictedLow), hi = num(p.predictedHigh);
  if (lo == null && hi == null) { lo = 40; hi = 80; }
  else if (lo == null) lo = hi - 30;
  else if (hi == null) hi = lo + 30;
  p.predictedLow = lo;
  p.predictedHigh = hi;
  return p;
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

function textOf(out) {
  if (!out) return "";
  if (typeof out === "string") return out;
  if (typeof out.response === "string" && out.response) return out.response;
  if (Array.isArray(out.choices) && out.choices[0] && out.choices[0].message) return String(out.choices[0].message.content || "");
  if (typeof out.result === "string" && out.result) return out.result;
  if (out.result && typeof out.result.response === "string") return out.result.response;
  try { return JSON.stringify(out).slice(0, 2000); } catch (e) { return ""; }
}

async function runModel(env, system, payload, lang) {
  const messages = [
    { role: "system", content: system },
    { role: "user", content: JSON.stringify(payload) }
  ];
  const errs = [];
  for (const model of MODELS) {
    try {
      const out = await env.AI.run(model, { messages, max_tokens: 420, temperature: 0.2 });
      const text = textOf(out);
      const parsed = extractJson(text);
      if (parsed && lang === "ar" && !/[\u0600-\u06FF]/.test(String(parsed.interpretation || "") + String(parsed.reason || ""))) {
        errs.push(model + ": reply not in Arabic");
        continue;
      }
      if (parsed) return { model, parsed: normalise(parsed), text };
      errs.push(model + ": unparseable output <<" + String(text).slice(0, 100) + ">>");
    } catch (err) {
      errs.push(model + ": " + String((err && err.message) || err).slice(0, 90));
    }
  }
  throw new Error(errs.join(" | "));
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
    if (request.method !== "POST") return json({ error: "POST only" }, 405, origin);
    if (!ALLOWED.includes(origin)) return json({ error: "origin not allowed" }, 403, origin);

    let body;
    try { body = await request.json(); } catch (e) { return json({ error: "invalid json" }, 400, origin); }

    const lang = String(body.lang || "en") === "ar" ? "ar" : "en";
  const langNote = lang === "ar"
    ? " Write interpretation and reason in Modern Standard Arabic only. Keep numbers, condition and rule values in Latin script as specified."
    : "";
  const system = (String(body.system || "") + langNote).slice(0, 2200);
    const payload = body.payload;
    if (!system || !payload || typeof payload !== "object") return json({ error: "missing system or payload" }, 400, origin);
    const size = JSON.stringify(payload).length;
    if (size > 6000) return json({ error: "payload too large" }, 413, origin);

    try {
      const out = await runModel(env, system, payload, lang);
      return json({ model: out.model, result: out.parsed, raw: out.text.slice(0, 1200) }, 200, origin);
    } catch (err) {
      return json({ error: "model unavailable", detail: String(err && err.message || err).slice(0, 600) }, 502, origin);
    }
  }
};
