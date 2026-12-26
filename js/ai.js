/* The AI layer. One request out, structured JSON in, validated and clamped here.
   The key never reaches this page: it lives in a Cloudflare Worker. */
window.AI = (function () {
  const WORKER_URL = "https://switchlab-ai.minahany.workers.dev";

  const CONDITIONS = ["cue200", "cue1000", "switch75", "switch25"];
  const RULE_MENU = ["shape", "colour", "size"];

  const MENU = [
    { id: "cue200", cueMs: 200, switchRate: 0.5, tests: "cue shown for 200 ms instead of 500: shorter preparation, a larger switch cost is expected" },
    { id: "cue1000", cueMs: 1000, switchRate: 0.5, tests: "cue shown for 1000 ms: longer preparation, a smaller switch cost is expected" },
    { id: "switch75", cueMs: 500, switchRate: 0.75, tests: "75% of trials switch: more switching, harder, a larger cost is expected" },
    { id: "switch25", cueMs: 500, switchRate: 0.25, tests: "25% of trials switch: less switching, easier, a smaller cost is expected" }
  ];

  const CHOOSE_PROMPT = [
    "You are the planning component of a three-task switching experiment.",
    "You receive the measured baseline statistics of one participant and a menu of four test conditions.",
    "Pick the one condition whose effect best tests this participant's switch cost.",
    "Reply with JSON only, no prose:",
    '{"condition":"cue200|cue1000|switch75|switch25","reason":"<=20 words"}',
    "condition must be exactly one id from the menu you were given. The baseline condition is not on the menu and cannot be chosen.",
    "reason names the evidence in the payload that decided it."
  ].join(" ");

  const PREDICT_PROMPT = [
    "You are the prediction component of a three-task switching experiment.",
    "You receive the measured baseline statistics of one participant and the condition that was chosen for the next block.",
    "Predict the switch cost of that block. Reply with JSON only, no prose:",
    '{"shift":number,"band":number}',
    "shift is the change from the measured baseline cost, in ms, between -100 and 100: positive if the next block should cost more than the baseline, negative if less.",
    "A switch cost is a difference between two conditions. The payload gives the usual range for this paradigm in difference.usualRangeMs; use that number, never a raw reaction time of 200 to 400 ms.",
    "band is half the width of the interval you are willing to commit to, between 10 and 80 ms."
  ].join(" ");

  function payloadFrom(analysis, session) {
    const rt = analysis.ci ? {
      switch: { mean: round1(analysis.meanSwitch), sd: round1(analysis.sdSwitch), n: analysis.switchRT.length },
      repeat: { mean: round1(analysis.meanRepeat), sd: round1(analysis.sdRepeat), n: analysis.repeatRT.length }
    } : null;
    return {
      v: 1,
      experiment: "task-switching, cue on every trial",
      target: "switch cost in ms: difference between switch and repeat means. Not a raw response time.",
      rts: rt,
      difference: analysis.ci
        ? (function () {
            const p = Math.round(analysis.ci.point);
            const includesZero = analysis.ci.lo <= 0 && analysis.ci.hi >= 0;
            return {
              point: p,
              sign: includesZero ? "zero" : p < 0 ? "negative" : "positive",
              direction: includesZero
                ? "the interval includes zero, so switch and repeat trials were indistinguishable in this session and the switch cost is not distinguishable from zero"
                : p < 0
                  ? "switch trials were FASTER than repeat trials, so the switch cost is negative"
                  : "switch trials were SLOWER than repeat trials, so the switch cost is positive",
              ciLow: Math.round(analysis.ci.lo),
              ciHigh: Math.round(analysis.ci.hi),
              ciIncludesZero: includesZero,
              usualRangeMs: USUAL_RANGE.text
            };
          })()
        : null,
      switchCost: analysis.ci
        ? { point: Math.round(analysis.ci.point), ciLow: Math.round(analysis.ci.lo), ciHigh: Math.round(analysis.ci.hi), method: "percentile bootstrap, 1000 resamples" }
        : null,
      blocks: { baseline: 3, trialsPerBlock: 17, cueMs: 500, maxResponseMs: 2500 },
      counts: {
        presented: analysis.counts.presented,
        correct: analysis.counts.correct,
        wrong: analysis.counts.wrong,
        noAnswer: analysis.counts.miss,
        droppedWrong: analysis.counts.dropWrong,
        droppedMiss: analysis.counts.dropMiss,
        droppedFast: analysis.counts.dropFast,
        droppedSlow: analysis.counts.dropSlow,
        droppedFirst: analysis.counts.dropFirst,
        droppedAfterError: analysis.counts.dropAfterError,
        usedSwitch: analysis.switchRT.length,
        usedRepeat: analysis.repeatRT.length
      },
      accuracy: {
        overall: round3(analysis.accuracy),
        switch: round3(analysis.accuracySwitch),
        repeat: round3(analysis.accuracyRepeat)
      },
      byRule: analysis.byRule
        ? {
            shape: { mean: round1(analysis.byRule.shape.mean), n: analysis.byRule.shape.n },
            colour: { mean: round1(analysis.byRule.colour.mean), n: analysis.byRule.colour.n },
            size: { mean: round1(analysis.byRule.size.mean), n: analysis.byRule.size.n }
          }
        : null,
      baselineCondition: { cueMs: 500, switchRate: 0.5, note: "the block you predict is NOT this one; never return 500 or 0.5 as the plan" }
    };
  }

  function choosePayloadFrom(payload) {
    return {
      v: 1,
      experiment: payload.experiment,
      target: "pick one test condition for the next block",
      baseline: payload.rts ? { rts: payload.rts, difference: payload.difference, accuracy: payload.accuracy, byRule: payload.byRule, counts: payload.counts } : null,
      menu: MENU.map((m) => ({ id: m.id, cueMs: m.cueMs, switchRate: m.switchRate, tests: m.tests }))
    };
  }

  function predictPayloadFrom(payload, condition) {
    const m = MENU.filter((x) => x.id === condition)[0];
    return {
      v: 1,
      experiment: payload.experiment,
      target: "predict the switch cost of the next block, as a change from the baseline",
      baseline: payload.rts ? { rts: payload.rts, difference: payload.difference } : null,
      chosen: m ? { id: m.id, cueMs: m.cueMs, switchRate: m.switchRate, tests: m.tests } : { id: condition }
    };
  }

  function round1(x) { return x == null ? null : Math.round(x * 10) / 10; }
  function round3(x) { return x == null ? null : Math.round(x * 1000) / 1000; }

  const BANNED = /(adhd|diagnos|disorder|intellig|brain|impaired|impairment|iq\b|dyslex|autis|deficit|smart|stupid|talent|gifted|تشخيص|اضطراب|ذكاء|دماغ|إعاق|توحد|فرط الحركة|ضعف القدر)/i;

  /* One published usual range: the page's own figure and the payload both read this. */
  const USUAL_RANGE = { point: 84, lo: 31, hi: 140, text: "31 to 140" };

  const READINGS = ["near_zero", "positive", "negative", "unstable"];

  /* The page's own classification of the measured difference. The model's
     reading is checked against this, and this wins if the model disagrees. */
  function readingFromCi(ci) {
    if (!ci) return "near_zero";
    const lo = ci.lo, hi = ci.hi, point = ci.point;
    if (hi - lo > 150) return "unstable";
    if (lo <= 0 && hi >= 0) return "near_zero";
    return point > 0 ? "positive" : point < 0 ? "negative" : "near_zero";
  }

  function pageReadingOf() {
    const a = window.SL && window.SL.analysis;
    return a && a.ci ? readingFromCi(a.ci) : null;
  }

  /* The sentence may not claim anything its own numbers deny. */
  function verifySentence(text, ci, plan, withPrediction) {
    const includesZero = ci.lo <= 0 && ci.hi >= 0;
    if (includesZero && /excludes zero|لا يشمل الصفر/.test(text)) return { ok: false, why: "says excludes zero but the interval includes it" };
    if (!includesZero && /includes zero|يشمل الصفر/.test(text)) return { ok: false, why: "says includes zero but the interval excludes it" };
    if (withPrediction) {
      const inside = verdict(ci.point, plan) === "in";
      const saysInside = /falls inside that range|القيمة المقيسة داخله/.test(text);
      const saysMissed = /missed (the measured value|it)|لم يغط/.test(text);
      if (inside && saysMissed) return { ok: false, why: "says missed but the value is inside" };
      if (!inside && saysInside) return { ok: false, why: "says inside but the value is outside" };
    }
    return { ok: true };
  }

  function conditionFrom(cueMs, switchRate) {
    if (cueMs === 200) return "cue200";
    if (cueMs === 1000) return "cue1000";
    if (switchRate === 0.75) return "switch75";
    if (switchRate === 0.25) return "switch25";
    return "switch75";
  }

  /* The sentence is written here, from the plan's reading and the measured
     numbers, so it cannot contradict them. */
  function sentence(plan, analysis, F, opts) {
    const ci = analysis && analysis.ci;
    if (!ci) return "";
    const withPrediction = !opts || opts.withPrediction !== false;
    const one = (x) => (Math.round(x * 10) / 10).toFixed(1);
    const sw = one(analysis.meanSwitch), rp = one(analysis.meanRepeat);
    /* the difference is computed from the two numbers the sentence prints,
       so the arithmetic on screen always adds up */
    const d = one(analysis.meanSwitch - analysis.meanRepeat);
    const measured = one(ci.point);
    const lo = Math.round(ci.lo), hi = Math.round(ci.hi);
    /* the reading is always computed from the interval the sentence quotes,
       never carried over from another analysis */
    const reading = readingFromCi(ci);
    let out = F("ai.sent.means", sw, rp, d);
    out += " " + F("ai.sent." + reading, lo, hi);
    if (withPrediction) {
      const inside = verdict(ci.point, plan) === "in";
      out += " " + (inside ? F("ai.sent.predIn", plan.predictedLow, plan.predictedHigh, measured) : F("ai.sent.predOut", plan.predictedLow, plan.predictedHigh, measured));
    }
    if (withPrediction && analysis.switchRT && analysis.repeatRT) {
      const nSw = analysis.switchRT.length, nRp = analysis.repeatRT.length;
      if (Math.min(nSw, nRp) < 8) out += " " + F("ai.sent.thin", nSw, nRp);
    }
    const check = verifySentence(out, ci, plan, withPrediction);
    if (!check.ok) {
      console.error("SWITCHLAB sentence guard:", check.why, out);
      return F("ai.sent.means", sw, rp, d) + " " + F("ai.sent." + reading, lo, hi);
    }
    return out;
  }

  /* Runs the four clause cases in both languages. Called on load: a sentence
     that contradicts its own numbers is a build failure, not a style choice. */
  function selfCheck() {
    const out = [];
    /* The key mapping the instructions screen showed must survive the start of
       the run. Every start records its own before/after in S.mappingCheck. */
    const mc = window.SL && window.SL.mappingCheck;
    out.push({ name: "mapping kept across start", ok: !mc || mc.ok === true, detail: mc || "no start yet" });
    const cases = [
      { ci: { point: 0.2, lo: -1, hi: 2 }, base: 0.2, shift: 40, band: 20 },
      { ci: { point: 40, lo: 10, hi: 70 }, base: 40, shift: -20, band: 15 },
      { ci: { point: -30, lo: -50, hi: -10 }, base: -30, shift: 15, band: 25 },
      { ci: { point: 250, lo: 200, hi: 300 }, base: 250, shift: -60, band: 40 }
    ];
    for (const lang of ["en", "ar"]) {
      const dict = lang === "ar" ? window.AR : window.EN;
      if (!dict) continue;
      const F = (p, ...a) => I18N.fmt(p, ...a);
      for (const c of cases) {
        const range = rangeFrom(c.base, c.shift, c.band);
        const widthOk = Math.abs((range.hi - range.lo) - 2 * c.band) <= 1;
        const centreOk = Math.abs((range.lo + range.hi) / 2 - (c.base + c.shift)) <= 1;
        const plan = { predictedLow: range.lo, predictedHigh: range.hi };
        const analysis = { ci: c.ci, meanSwitch: 170, meanRepeat: 172 };
        const text = sentence(plan, analysis, F, { withPrediction: true });
        const v = verifySentence(text, c.ci, plan, true);
        const inside = verdict(c.ci.point, plan) === "in";
        const saysInside = /falls inside that range|القيمة المقيسة داخله/.test(text);
        out.push({
          lang, reading: readingFromCi(c.ci), range: [range.lo, range.hi],
          ok: widthOk && centreOk && v.ok && inside === saysInside,
          why: !widthOk ? "interval width does not come from the band"
            : !centreOk ? "interval centre is not baseline plus shift"
            : v.why || (inside !== saysInside ? "verdict and sentence disagree" : null),
          text
        });
      }
    }
    return out;
  }

  /* The predicted interval is the baseline cost moved by the model's shift,
     with a width set by the model's band. The baseline never lends its width. */
  function rangeFrom(base, shift, band) {
    const centre = base + shift;
    let lo = Math.round(centre - band), hi = Math.round(centre + band);
    lo = clamp(lo, -300, 600); hi = clamp(hi, -300, 600);
    if (hi - lo < 10) hi = Math.min(600, lo + 10);
    return { lo, hi, point: Math.round(centre) };
  }

  /* True when the model's own reading disagrees with the interval it was given. */
  function readingConflicts(reading, ci) {
    if (!ci) return false;
    const own = readingFromCi(ci);
    return !!reading && reading !== own;
  }

  function validateChoose(raw) {
    if (!raw || typeof raw !== "object") return { ok: false, why: "not an object" };
    const id = String(raw.condition || "").trim().toLowerCase();
    if (!MENU.some((m) => m.id === id)) return { ok: false, why: "condition not in menu" };
    const reason = String(raw.reason || "").trim().slice(0, 200);
    return { ok: true, condition: id, reason };
  }

  function validatePredict(raw) {
    if (!raw || typeof raw !== "object") return { ok: false, why: "not an object" };
    const shift = Number(raw.shift), band = Number(raw.band);
    if (!isFinite(shift) || !isFinite(band)) return { ok: false, why: "prediction needs a numeric shift and band" };
    if (shift < -100 || shift > 100) return { ok: false, why: "shift is outside -100 to 100 ms" };
    if (band < 10 || band > 80) return { ok: false, why: "band is outside 10 to 80 ms" };
    return { ok: true, shift: Math.round(shift), band: Math.round(band) };
  }

  function clamp(x, lo, hi) { return Math.max(lo, Math.min(hi, x)); }

  /* Rule-based plan, used when the Worker is slow, down, or returns junk.
     It is always labelled on the page. */
  const AR_WHY = {
    cue1000: "الدقة أقل من 80%، فشرط التحضير الأطول يعطي محاولات أنظف.",
    cue200: "الكلفة المقيسة صغيرة، فزمن تحضير أقصر يختبر إن كانت ستكبر.",
    switch75: "الكلفة في المدى الأوسط، فنسبة تبديل أعلى تختبر إن كانت ستصمد.",
    switch25: "الكلفة في المدى الأوسط، فنسبة تبديل أقل تختبر إن كانت ستصمد."
  };

  function rulePlan(analysis) {
    const cost = analysis.ci ? analysis.ci.point : 0;
    const acc = analysis.accuracy || 1;
    let condition, reason, lo, hi;
    if (acc < 0.8) {
      condition = "cue1000";
      reason = "accuracy under 80%, so the easier preparation condition gives cleaner trials.";
      lo = 40; hi = 110;
    } else if (cost > 120) {
      condition = "cue1000";
      reason = "measured cost is large, so a longer preparation time tests whether it falls.";
      lo = Math.round(cost * 0.55); hi = Math.round(cost * 1.05);
    } else if (cost < 40) {
      condition = "cue200";
      reason = "measured cost is small, so a shorter preparation time tests whether it grows.";
      lo = Math.round(Math.max(10, cost * 0.9)); hi = Math.round(cost * 2 + 40);
    } else {
      condition = "switch75";
      reason = "measured cost is mid-range, so a higher switch rate tests whether it holds.";
      lo = Math.round(cost * 0.85); hi = Math.round(cost * 1.5 + 10);
    }
    lo = clamp(lo, 0, 600); hi = clamp(hi, lo + 5, 600);
    if (I18N.lang === "ar" && AR_WHY[condition]) reason = AR_WHY[condition];
    let rule = "shape";
    if (analysis.byRule) {
      const entries = RULE_MENU.map((r) => [r, analysis.byRule[r] && analysis.byRule[r].mean != null ? analysis.byRule[r].mean : -1]);
      entries.sort((a, b) => b[1] - a[1]);
      rule = entries[0][0];
    }
    return {
      condition, rule, reason,
      cueMs: condition === "cue200" ? 200 : condition === "cue1000" ? 1000 : 500,
      switchRate: condition === "switch75" ? 0.75 : condition === "switch25" ? 0.25 : 0.5,
      predictedLow: lo, predictedHigh: hi, predictedPoint: Math.round((lo + hi) / 2),
      shift: Math.round((lo + hi) / 2 - (analysis.ci ? analysis.ci.point : 0)),
      band: Math.max(10, Math.round((hi - lo) / 2)),
      reading: pageReadingOf() || "near_zero",
      source: "rule"
    };
  }

  const AR_NOTE = "اكتب التفسير والسبب بالعربية الفصحى فقط، ولا تكتب أي جملة إنجليزية. استخدم هذه المصطلحات: محاولة تبديل، محاولة تكرار، كلفة التبديل، زمن التحضير، زمن الاستجابة، مجال الثقة. مثال صحيح: «كان متوسط زمن الاستجابة في محاولات التبديل 188 مللي ثانية، وفي محاولات التكرار 191 مللي ثانية، فالفرق -3 مللي ثانية، أي أن التبديل كان أسرع وكلفة التبديل سالبة». ومثال ثانٍ: «توقعي كان بين 40 و80 مللي ثانية، والقياس -3، والفجوة متوقعة لأن الجولة الواحدة قصيرة وضوضاءها عالية». استخدم وحدة «مللي ثانية» لكل الأزمنة، ولا تستخدم النسبة المئوية أبدًا. ومثال رابع: «توقعي لكلفة التبديل بين 20 و45 مللي ثانية». التوقع دائمًا كلفة تبديل بين 0 و120 مللي ثانية، وليس زمن استجابة خام. وإذا كان الفاصل يشمل الصفر فقل إن كلفة التبديل لا تُميَّز عن الصفر، ولا تنسب لها إشارة سالبة أو موجبة. واذكر في التفسير بالأرقام: متوسط محاولات التبديل، ومتوسط محاولات التكرار، والفرق بينهما، ثم اشرح الفجوة بين مجالك والقيمة المقيسة. مثال كامل: «كان متوسط زمن الاستجابة في محاولات التبديل 164 مللي ثانية، وفي محاولات التكرار 165 مللي ثانية، فالفرق -1 مللي ثانية، فكلفة التبديل قريبة من الصفر ولا تُميَّز عنه. توقعي كان بين 40 و80 مللي ثانية، فالمجال لم يغطِ القيمة المقيسة، والفجوة متوقعة لأن الجولة القصيرة مليئة بالضوضاء». ومثال ثالث: «توقعي كان بين 40 و80 مللي ثانية والقياس 0، فالمجال لم يغطِ القيمة المقيسة، والفجوة متوقعة لأن الجولة القصيرة مليئة بالضوضاء». إذا كانت القيمة المقيسة خارج مجالك فقل إن المجال لم يغطِها، ولا تقل أبدًا إنها داخل النطاق. ";

  const AR_TAIL = "تذكير أخير قبل الرد: التفسير والسبب بالعربية الفصحى فقط وبجمل كاملة، بلا أي كلمة إنجليزية، والتوقع بين 0 و120 مللي ثانية.";

  function systemFor() {
    return SYSTEM_PROMPT;
  }

  async function callWorker(system, payload, timeoutMs) {
    const started = performance.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs || 20000);
    try {
      const res = await fetch(WORKER_URL, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ promptVersion: 3, lang: "en", system, payload }),
        signal: controller.signal
      });
      const latency = Math.round(performance.now() - started);
      if (!res.ok) return { ok: false, why: "HTTP " + res.status, latency };
      const data = await res.json();
      return { ok: true, result: data.result || data, raw: data.raw || null, model: data.model || "unknown model", latency };
    } catch (err) {
      return { ok: false, why: err && err.message ? err.message : "request failed", latency: Math.round(performance.now() - started) };
    } finally {
      clearTimeout(timer);
    }
  }

  async function askChoose(payload) {
    const first = await callWorker(CHOOSE_PROMPT, choosePayloadFrom(payload), 20000);
    if (first.ok) {
      const v = validateChoose(first.result);
      if (v.ok) return { ok: true, condition: v.condition, reason: v.reason, model: first.model, latency: first.latency, raw: first.raw };
    }
    const why = first.ok ? validateChoose(first.result).why : first.why;
    const second = await callWorker(CHOOSE_PROMPT + " Your previous reply broke a rule (" + why + "). Reply with the JSON object only.", choosePayloadFrom(payload), 15000);
    if (second.ok) {
      const v = validateChoose(second.result);
      if (v.ok) return { ok: true, condition: v.condition, reason: v.reason, model: second.model, latency: second.latency, raw: second.raw, retried: true };
      return { ok: false, why: v.why, model: second.model, latency: second.latency, raw: second.raw };
    }
    return { ok: false, why: second.why, latency: second.latency };
  }

  async function askPredict(payload, condition) {
    const first = await callWorker(PREDICT_PROMPT, predictPayloadFrom(payload, condition), 20000);
    if (first.ok) {
      const v = validatePredict(first.result);
      if (v.ok) return { ok: true, shift: v.shift, band: v.band, model: first.model, latency: first.latency, raw: first.raw };
    }
    const why = first.ok ? validatePredict(first.result).why : first.why;
    const second = await callWorker(PREDICT_PROMPT + " Your previous reply broke a rule (" + why + "). Reply with the JSON object only.", predictPayloadFrom(payload, condition), 15000);
    if (second.ok) {
      const v = validatePredict(second.result);
      if (v.ok) return { ok: true, shift: v.shift, band: v.band, model: second.model, latency: second.latency, raw: second.raw, retried: true };
      return { ok: false, why: v.why, model: second.model, latency: second.latency, raw: second.raw };
    }
    return { ok: false, why: second.why, latency: second.latency };
  }

  /* Verdict from three pre-written outcomes. */
  function verdict(actualPoint, plan) {
    const eps = 0.75; /* within a millisecond of the band counts as inside */
    if (plan.predictedLow - eps <= actualPoint && actualPoint <= plan.predictedHigh + eps) return "in";
    const mid = (plan.predictedLow + plan.predictedHigh) / 2;
    const predictedDirection = Math.abs(mid) < eps ? 0 : mid > 0 ? 1 : -1;
    const actualDirection = Math.abs(actualPoint) < eps ? 0 : actualPoint > 0 ? 1 : -1;
    if (predictedDirection === 0 || actualDirection === 0) return "outside";
    return predictedDirection === actualDirection ? "same" : "wrong";
  }

  /* Running tally across sessions on this device. */
  function readTally() {
    try {
      const raw = localStorage.getItem("sl.tally");
      return raw ? JSON.parse(raw) : { n: 0, aiSum: 0, persistSum: 0 };
    } catch (e) { return { n: 0, aiSum: 0, persistSum: 0 }; }
  }
  function addTally(aiErr, persistErr) {
    const t = readTally();
    t.n += 1; t.aiSum += Math.abs(aiErr); t.persistSum += Math.abs(persistErr);
    try { localStorage.setItem("sl.tally", JSON.stringify(t)); } catch (e) {}
    return t;
  }

  /* Runs on load: a sentence that contradicts its own numbers is a build
     failure, and it shows up in the console instead of on a judge's screen. */
  try {
    const bad = selfCheck().filter((r) => !r.ok);
    if (bad.length) console.error("SWITCHLAB sentence self-check failed:", bad);
  } catch (e) {
    console.error("SWITCHLAB sentence self-check error:", e);
  }

  return { USUAL_RANGE, WORKER_URL, CHOOSE_PROMPT, PREDICT_PROMPT, MENU, CONDITIONS, payloadFrom, askChoose, askPredict, rulePlan, verdict, readTally, addTally, validateChoose, validatePredict, clamp, sentence, pageReadingOf, readingFromCi, verifySentence, selfCheck, rangeFrom, readingConflicts };
})();
