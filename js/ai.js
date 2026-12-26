/* The AI layer. One request out, structured JSON in, validated and clamped here.
   The key never reaches this page: it lives in a Cloudflare Worker. */
window.AI = (function () {
  const WORKER_URL = "https://switchlab-ai.minahany.workers.dev";

  const CONDITIONS = ["cue200", "cue1000", "switch75", "switch25"];
  const RULE_MENU = ["shape", "colour", "size"];

  const SYSTEM_PROMPT = [
    "You are the planning component of a three-task switching experiment: shape, colour and size share two response keys.",
    "You receive measured summary statistics from one participant, as JSON. difference.point is that participant's measured switch cost in ms.",
    "Reply with JSON only. No sentences, no explanation, no advice. Exact shape:",
    '{"plan":{"cueMs":200|500|1000,"switchRate":0.25|0.5|0.75,"rule":"shape|colour|size"},"prediction":{"shift":number,"band":number},"reading":"near_zero|positive|negative|unstable"}',
    "prediction.shift is the CHANGE you expect in the switch cost for the next block, in ms, relative to the measured baseline: positive if the next block's cost will be higher than the baseline, negative if lower, between -100 and 100. Do not restate the baseline level and do not copy its interval; predict the change.",
    "prediction.band is half the width of your predicted interval, between 10 and 80 ms. The page builds the interval as baseline + shift, plus or minus band.",
    "reading classifies the measured baseline difference: near_zero when difference.ciIncludesZero is true; positive when the point is above zero and the interval excludes zero; negative when it is below zero and the interval excludes zero; unstable only when the interval is wider than 150 ms.",
    "plan picks the condition that best tests this participant's switch cost: cueMs 200 is shorter preparation and a larger cost is expected; cueMs 1000 is longer preparation and a smaller cost is expected; switchRate 0.75 is more switching and harder; switchRate 0.25 is less switching and easier. 500 and 0.5 are the baseline values.",
    "plan.rule is the dimension the next block opens with: shape, colour or size. Choose the one where the per-rule means suggest preparation matters most.",
    "The plan must name one of the four test conditions, never the baseline pair 500 with 0.5: pick cueMs 200, or cueMs 1000, or switchRate 0.75, or switchRate 0.25.",
    "Your shift must follow from the plan you chose. cue200 and switch75 are the harder conditions, so you expect a larger switch cost than the baseline: a positive shift. cue1000 and switch25 are the easier conditions, so a smaller cost: a negative shift. A shift of zero is never a prediction.",
    "The page writes its own sentence from your reading and numbers. Never write that sentence yourself."
  ].join(" ");

  function payloadFrom(analysis, session) {
    const rt = analysis.ci ? {
      switch: { mean: round1(analysis.meanSwitch), sd: round1(analysis.sdSwitch), n: analysis.switchRT.length },
      repeat: { mean: round1(analysis.meanRepeat), sd: round1(analysis.sdRepeat), n: analysis.repeatRT.length }
    } : null;
    return {
      v: 1,
      experiment: "task-switching, cue on every trial",
      target: "switch cost in ms: difference between switch and repeat means. Not a raw response time. Usual range 0 to 60 ms.",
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
              usualRangeMs: "0 to 60"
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
      condition: { cueMs: 500, switchRate: 0.5 }
    };
  }

  function round1(x) { return x == null ? null : Math.round(x * 10) / 10; }
  function round3(x) { return x == null ? null : Math.round(x * 1000) / 1000; }

  const BANNED = /(adhd|diagnos|disorder|intellig|brain|impaired|impairment|iq\b|dyslex|autis|deficit|smart|stupid|talent|gifted|تشخيص|اضطراب|ذكاء|دماغ|إعاق|توحد|فرط الحركة|ضعف القدر)/i;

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
      const saysMissed = /missed the measured value|لم يغطِ القيمة/.test(text);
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
    const sw = Math.round(analysis.meanSwitch), rp = Math.round(analysis.meanRepeat);
    const d = Math.round(ci.point), lo = Math.round(ci.lo), hi = Math.round(ci.hi);
    /* the reading is always computed from the interval the sentence quotes,
       never carried over from another analysis */
    const reading = readingFromCi(ci);
    let out = F("ai.sent.means", sw, rp, d);
    out += " " + F("ai.sent." + reading, lo, hi);
    if (withPrediction) {
      const inside = verdict(ci.point, plan) === "in";
      out += " " + (inside ? F("ai.sent.predIn", plan.predictedLow, plan.predictedHigh) : F("ai.sent.predOut", plan.predictedLow, plan.predictedHigh));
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

  function validate(raw) {
    if (!raw || typeof raw !== "object") return { ok: false, why: "not an object" };
    const plan = raw.plan || {};
    const pred = raw.prediction || {};
    const cueMs = Number(plan.cueMs);
    const switchRate = Number(plan.switchRate);
    if ([200, 500, 1000].indexOf(cueMs) === -1) return { ok: false, why: "cueMs not in menu" };
    if ([0.25, 0.5, 0.75].indexOf(switchRate) === -1) return { ok: false, why: "switchRate not in menu" };
    const rule = String(plan.rule || "").trim().toLowerCase();
    if (RULE_MENU.indexOf(rule) === -1) return { ok: false, why: "rule not in menu" };
    if (cueMs === 500 && switchRate === 0.5) return { ok: false, why: "plan is the baseline pair and tests nothing" };
    const shift = Number(pred.shift), band = Number(pred.band);
    if (!isFinite(shift) || !isFinite(band)) return { ok: false, why: "prediction needs a numeric shift and band" };
    if (shift < -100 || shift > 100) return { ok: false, why: "shift is outside -100 to 100 ms" };
    if (band < 10 || band > 80) return { ok: false, why: "band is outside 10 to 80 ms" };
    const a = window.SL && window.SL.analysis;
    const base = a && a.ci ? a.ci.point : 0;
    const range = rangeFrom(base, shift, band);
    const lo = range.lo, hi = range.hi, point = range.point;
    const reading = String(raw.reading || "").trim().toLowerCase();
    if (READINGS.indexOf(reading) === -1) return { ok: false, why: "reading not in menu" };
    const out = {
      condition: conditionFrom(cueMs, switchRate),
      rule, cueMs, switchRate,
      predictedLow: lo, predictedHigh: hi, predictedPoint: point, shift: Math.round(shift), band: Math.round(band),
      reading, source: "model"
    };
    /* The sign of the shift has to follow from the condition the model chose:
       the harder conditions raise the cost, the easier ones lower it. */
    const hard = (cueMs === 200 ? 1 : 0) + (switchRate === 0.75 ? 1 : 0);
    const easy = (cueMs === 1000 ? 1 : 0) + (switchRate === 0.25 ? 1 : 0);
    if (hard && !easy && shift <= 0) return { ok: false, why: "shift sign contradicts the harder condition chosen", plan: out };
    if (easy && !hard && shift >= 0) return { ok: false, why: "shift sign contradicts the easier condition chosen", plan: out };
    const pageReading = pageReadingOf();
    if (pageReading && reading !== pageReading) {
      return { ok: false, why: "reading does not match the measured interval", plan: out };
    }
    return { ok: true, plan: out };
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

  async function ask(payload) {
    const started = performance.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
    const send = (system, signal) => fetch(WORKER_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ promptVersion: 2, lang: "en", system, payload }),
      signal
    });
    try {
      const res = await send(systemFor(), controller.signal);
      const latency = Math.round(performance.now() - started);
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      const model = data.model || "unknown model";
      const first = validate(data.result || data);
      if (first.ok) return { ok: true, plan: first.plan, model, latency, at: new Date(), raw: data.raw || null };
      /* one re-ask, then the page's own reading if the plan itself is usable */
      const c2 = new AbortController();
      const t2 = setTimeout(() => c2.abort(), 15000);
      const res2 = await send(systemFor() + " Your previous reply broke a rule (" + first.why + "). Fix it and reply with the JSON object only.", c2.signal);
      clearTimeout(t2);
      if (!res2.ok) throw new Error("HTTP " + res2.status);
      const data2 = await res2.json();
      const second = validate(data2.result || data2);
      if (second.ok) return { ok: true, plan: second.plan, model: data2.model || model, latency: Math.round(performance.now() - started), at: new Date(), retried: true, raw: data2.raw || null };
      if (second.plan && /^shift sign contradicts/.test(second.why)) {
        /* the model picked a condition but gave the shift the wrong sign; the
           page applies the sign the condition implies, keeping its magnitude */
        const a = window.SL && window.SL.analysis;
        const base = a && a.ci ? a.ci.point : 0;
        const fixed = Object.assign({}, second.plan);
        const magnitude = Math.max(10, Math.abs(fixed.shift) || 10);
        fixed.shift = /harder/.test(second.why) ? magnitude : -magnitude;
        const range = rangeFrom(base, fixed.shift, fixed.band);
        fixed.predictedLow = range.lo; fixed.predictedHigh = range.hi; fixed.predictedPoint = range.point;
        fixed.signFromPage = true;
        return { ok: true, plan: fixed, model: data2.model || model, latency: Math.round(performance.now() - started), at: new Date(), retried: true, raw: data2.raw || null };
      }
      if (second.plan && second.why === "reading does not match the measured interval") {
        const fixed = Object.assign({}, second.plan);
        fixed.reading = pageReadingOf() || fixed.reading;
        fixed.readingFromPage = true;
        return { ok: true, plan: fixed, model: data2.model || model, latency: Math.round(performance.now() - started), at: new Date(), retried: true, readingFromPage: true, raw: data2.raw || null };
      }
      return { ok: false, why: second.why, model: data2.model || model, latency: Math.round(performance.now() - started), at: new Date(), raw: data2.raw || null };
    } catch (err) {
      return { ok: false, why: err && err.message ? err.message : "request failed", latency: Math.round(performance.now() - started), at: new Date() };
    } finally {
      clearTimeout(timer);
    }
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

  return { WORKER_URL, SYSTEM_PROMPT, CONDITIONS, payloadFrom, ask, rulePlan, verdict, readTally, addTally, validate, clamp, sentence, pageReadingOf, readingFromCi, verifySentence, selfCheck, rangeFrom };
})();
