/* The AI screens: what it read, what it committed to, and whether it was right. */
(function () {
  const T = (p) => I18N.t(p);
  const F = (p, ...a) => I18N.fmt(p, ...a);
  const esc = Views.esc;
  const S = window.App.S;
  const main = document.getElementById("main");
  const PRIOR = 80;

  function dots(rts, min, max) {
    if (!rts || !rts.length) return "";
    const span = Math.max(1, max - min);
    return rts.map((v) => `<span style="position:absolute;inset-inline-start:${((v - min) / span) * 100}%;width:5px;height:5px;border-radius:50%;background:var(--ink-2);opacity:.55;top:${Math.random() * 6}px"></span>`).join("");
  }

  function clock(d) {
    /* first-strong isolate: the whole time is one left-to-right unit in RTL text */
    return "\u2068" + d.toLocaleTimeString("en-GB", { hour12: false }) + "\u2069";
  }

  async function ai() {
    window.App.ensureSession();
    if (!S.analysis) {
      main.innerHTML = `
        <div class="view"><div class="wrap section">
          <div class="eyebrow"><span class="label">${esc(T("ai.eyebrow"))}</span></div>
          <h1 class="h1">${esc(T("common.noSessionTitle"))}</h1>
          <p class="lead mt16" style="max-width:52ch">${esc(T("common.noSessionBody"))}</p>
          <div class="mt32"><a class="btn btn--primary" href="#/start">${esc(T("common.noSessionCta"))}</a>
            <a class="btn btn--ghost" href="#/sample" style="margin-inline-start:12px">${esc(T("common.noSessionSample"))}</a></div>
        </div></div>`;
      return;
    }

    if (!S.analysis.enough) {
      main.innerHTML = `
        <div class="view"><div class="wrap section">
          <div class="eyebrow"><span class="label">${esc(T("ai.eyebrow"))}</span></div>
          <h1 class="h1">${esc(T("common.notEnough"))}</h1>
          <p class="lead mt16" style="max-width:52ch">${esc(T("result.ciLine", Math.round(S.analysis.ci ? S.analysis.ci.lo : 0), Math.round(S.analysis.ci ? S.analysis.ci.hi : 0), true))}</p>
          <p class="notice mt16" style="max-width:52ch">${esc(F("ai.notEnoughWhy", S.analysis.switchRT.length, S.analysis.repeatRT.length))}</p>
          <div class="btn-row mt32"><a class="btn" href="#/result">${esc(T("common.back"))}</a><a class="btn btn--primary" href="#/">${esc(T("common.again"))}</a></div>
        </div></div>`;
      return;
    }

    if (!S.ai) {
      const payload = AI.payloadFrom(S.analysis, S);
      S.payload = payload;
      main.innerHTML = payloadView(payload) + `
        <div class="wrap section" style="padding-block-start:0">
          <div class="card"><div class="card__body">
            <div class="label">${esc(T("ai.interpTitle"))}</div>
            <p class="mt16 mono small" id="ai-wait">${esc(T("common.loading"))}…</p>
          </div></div>
        </div>`;
      const choose = await AI.askChoose(payload);
      const predict = choose.ok ? await AI.askPredict(payload, choose.condition) : null;
      const rulePick = AI.rulePlan(S.analysis);
      let plan;
      if (choose.ok) {
        const m = AI.MENU.filter((x) => x.id === choose.condition)[0] || {};
        const base = S.analysis.meanSwitch != null && S.analysis.meanRepeat != null ? S.analysis.meanSwitch - S.analysis.meanRepeat : (S.analysis.ci ? S.analysis.ci.point : 0);
        const got = !!(predict && predict.ok);
        const range = AI.rangeFrom(base, got ? predict.shift : 0, got ? predict.band : 80);
        plan = {
          condition: choose.condition, cueMs: m.cueMs, switchRate: m.switchRate, rule: rulePick.rule,
          predictedLow: range.lo, predictedHigh: range.hi, predictedPoint: range.point,
          shift: got ? predict.shift : null, band: got ? predict.band : 80,
          wide: !got, reading: AI.pageReadingOf() || "near_zero",
          source: "ai", reason: choose.reason
        };
      } else {
        plan = rulePick;
      }
      S.ai = {
        payload,
        model: choose.model || (predict && predict.model) || "no model",
        latency: (choose.latency || 0) + ((predict && predict.latency) || 0),
        at: new Date(),
        ok: !!choose.ok,
        why: !choose.ok ? choose.why : (predict && !predict.ok ? predict.why : null),
        retried: !!(choose.retried || (predict && predict.retried)),
        raw: [choose.raw, predict && predict.raw].filter(Boolean).join("\n"),
        steps: { choose: { ok: !!choose.ok, why: choose.why || null }, predict: { ok: !!(predict && predict.ok), why: (predict && predict.why) || null } }
      };
      S.plan = plan;
      S.plan.sentence = AI.sentence(plan, S.analysis, F, { withPrediction: false });
      S.committedAt = new Date();
      if (!choose.ok) window.App.toast(T("toast.offline"));
      window.App.render();
      return;
    }

    if (!S.prediction) {
      main.innerHTML = payloadView(S.payload) + interpretationView() + sealedView();
      document.getElementById("run-block").addEventListener("click", () => {
        S.stage = "prediction";
        location.hash = "#/run";
        if (location.hash === "#/run") window.App.render();
      });
      return;
    }

    /* The check judges the prediction against the block that just ran, so the
       sentence must be rebuilt on that block's numbers, not the baseline's. */
    S.plan.sentence = AI.sentence(S.plan, S.predictionAnalysis || S.analysis, F, { withPrediction: true });
    main.innerHTML = payloadView(S.payload) + interpretationView() + checkView();
    const again = document.getElementById("run-again");
    if (again) again.addEventListener("click", () => { window.App.resetSession(); location.hash = "#/start"; if (location.hash === "#/start") window.App.render(); });
    const c = document.getElementById("ex-csv2");
    if (c) c.addEventListener("click", window.Flow.exportCSV);
    const j = document.getElementById("ex-json2");
    if (j) j.addEventListener("click", window.Flow.exportJSON);
    const s = document.getElementById("share2");
    if (s) s.addEventListener("click", window.Flow.shareCard);
  }

  function payloadView(payload) {
    return `
      <div class="view">
        <div class="wrap section" style="padding-block-end:24px">
          <div class="eyebrow"><span class="label">${esc(T("ai.eyebrow"))}</span></div>
          <h1 class="h1">${esc(T("ai.titleRead"))}</h1>
          <p class="lead mt16" style="max-width:54ch">${esc(T("ai.leadRead"))}</p>
          <div class="two mt32">
            <div>
              <div class="label">${esc(T("ai.payload"))}</div>
              <pre class="json mt16">${esc(JSON.stringify(payload, null, 2))}</pre>
            </div>
            <div>
              <div class="label">${esc(T("ai.notSent"))}</div>
              <div class="kv mt16">
                <span>${esc(T("start.honesty")[4][0])}</span>
              </div>
              <p class="small muted mt16">${esc(T("start.honesty")[4][1])}</p>
              <p class="small muted mt16">${esc(T("ai.guardNote"))}</p>
            </div>
          </div>
        </div>`;
  }

  /* The reason is shown only if it is written in the page's script. Otherwise
     the page says the same thing from the condition it has, and the model's
     own words stay in the raw reply. */
  function reasonText() {
    const p = S.plan;
    if (!p) return "";
    const raw = String(p.reason || "").trim();
    const latin = (raw.match(/[A-Za-z]/g) || []).length;
    const arabic = (raw.match(/[\u0600-\u06FF]/g) || []).length;
    const ok = I18N.lang === "ar" ? arabic > latin : latin > arabic;
    if (raw && ok) return raw;
    return I18N.lang === "ar"
      ? F("ai.reasonFromCondition", F("ai.conditionName." + p.condition))
      : F("ai.reasonFromCondition", F("ai.conditionName." + p.condition));
  }

  function interpretationView() {
    const a = S.ai;
    const p = S.plan;
    const raw = a && a.raw ? String(a.raw) : null;
    return `
        <div class="wrap section" style="padding-block-start:0">
          <div class="card">
            <div class="card__head">
              <span class="label">${esc(T("ai.decidedTitle"))}</span>
              <span class="chip">${esc(a.ok ? T("ai.aiChip") : T("ai.fallbackChip"))}</span>
            </div>
            <div class="card__body">
              <p class="interpretation">${esc(p.sentence || "")}</p>
              ${p.readingConflicts ? `<p class="notice mt16">${esc(F("ai.readingConflict", (T("ai.readingName") && T("ai.readingName")[p.reading]) || p.reading, (T("ai.readingName") && T("ai.readingName")[AI.readingFromCi(S.predictionAnalysis && S.predictionAnalysis.ci || S.analysis.ci)]) || ""))}</p>` : ""}
              <div class="specs mt24">
                <div class="specs__row"><span class="specs__k">${esc(T("ai.readingLabel"))}</span><span class="specs__v">${esc((T("ai.readingName") && T("ai.readingName")[p.reading]) || p.reading || "—")}</span></div>
                <div class="specs__row"><span class="specs__k">${esc(T("ai.predictedLabel"))}</span><span class="specs__v mono">${esc(F("ai.range", p.predictedLow, p.predictedHigh))} ${esc(T("common.ms"))}</span></div>
                ${S.prediction && S.predictionAnalysis && S.predictionAnalysis.ci
                  ? `<div class="specs__row"><span class="specs__k">${esc(T("ai.measuredLabel"))}</span><span class="specs__v mono"><bdi dir="ltr">${(Math.round(S.predictionAnalysis.ci.lo * 10) / 10).toFixed(1)} – ${(Math.round(S.predictionAnalysis.ci.hi * 10) / 10).toFixed(1)}</bdi> ${esc(T("common.ms"))}</span></div>`
                  : ""}
                ${reasonText() ? `<div class="specs__row"><span class="specs__k">${esc(T("ai.planReason"))}</span><span class="specs__v">${esc(reasonText())}</span></div>` : ""}
              </div>
              ${p.wide ? `<p class="notice mt16">${esc(T("ai.wideNote"))}</p>` : ""}
              <p class="small muted mt16">${esc(T("ai.wordingNote"))}</p>
              <details class="jsonbox mt16">
                <summary>${esc(T("ai.rawReply"))}</summary>
                <pre class="json mt16">${esc(raw || "—")}</pre>
              </details>
              <div class="kv mt16">
                <span class="mono">${esc(F("ai.modelLine", a.model, clock(a.at), a.latency))}</span>
                ${a.retried ? `<span class="mono">${esc(T("ai.retried"))}</span>` : ""}
                ${a.why ? `<span class="mono">${esc(a.why)}</span>` : ""}
              </div>
            </div>
          </div>
        </div>`;
  }

  function sealedView() {
    const p = S.plan;
    const base = S.analysis.meanSwitch != null && S.analysis.meanRepeat != null ? S.analysis.meanSwitch - S.analysis.meanRepeat : (S.analysis.ci ? S.analysis.ci.point : 0);
    return `
        <div class="wrap section" style="padding-block-start:0">
          <div class="two">
            <div class="card card--sealed">
              <div class="card__head">
                <span class="label">${esc(T("ai.predictTitle"))}</span>
                <span class="chip">${esc(T("ai.sealedTitle"))}</span>
              </div>
              <div class="card__body">
                <div class="h3">${esc(F("ai.predicted", p.predictedLow, p.predictedHigh))}</div>
                <p class="mt16">${esc(T("ai.sealedBody"))}</p>
                <div class="specs mt24">
                  <div class="specs__row"><span class="specs__k">${esc(T("ai.planTitle"))}</span><span class="specs__v">${esc(F("ai.conditionName." + p.condition))}</span></div>
                  <div class="specs__row"><span class="specs__k">${esc(T("ai.testsTitle"))}</span><span class="specs__v">${esc((T("ai.tests") && T("ai.tests")[p.condition]) || "—")}</span></div>
                  <div class="specs__row"><span class="specs__k">${esc(T("ai.ruleTitle"))}</span><span class="specs__v">${esc((T("ai.ruleName") && T("ai.ruleName")[p.rule]) || p.rule || "—")}</span></div>
                  <div class="specs__row"><span class="specs__k">${esc(T("ai.planReason"))}</span><span class="specs__v">${esc(reasonText())}</span></div>
                  <div class="specs__row"><span class="specs__k">${esc(T("ai.persistence"))}</span><span class="specs__v mono">${(Math.round(base * 10) / 10).toFixed(1)} ${esc(T("common.ms"))}</span></div>
                  <div class="specs__row"><span class="specs__k">${esc(T("ai.prior"))}</span><span class="specs__v mono">${PRIOR} ${esc(T("common.ms"))}</span></div>
                </div>
                <p class="small muted mt16">${esc(F("ai.committed", clock(S.committedAt)))}</p>
              </div>
              <div class="card__foot">
                <span class="lock">⌾ ${esc(F("ai.committed", clock(S.committedAt)))}</span>
                <button class="btn btn--primary" id="run-block">${esc(T("ai.sealedBtn"))}</button>
              </div>
            </div>
            <div>
              <div class="label">${esc(T("ai.baselines"))}</div>
              <div class="bars mt16">
                <div class="bar"><span class="bar__name">${esc(T("ai.persistence"))}</span><span class="bar__val">${base} ${esc(T("common.ms"))}</span>
                  <span class="bar__track"><span class="bar__fill" style="width:${Math.min(100, (Math.abs(base) / 400) * 100)}%"></span></span></div>
                <div class="bar"><span class="bar__name">${esc(T("ai.prior"))}</span><span class="bar__val">${PRIOR} ${esc(T("common.ms"))}</span>
                  <span class="bar__track"><span class="bar__fill" style="width:${Math.min(100, (PRIOR / 400) * 100)}%"></span></span></div>
                <div class="bar"><span class="bar__name">${esc(T("ai.predictTitle"))}</span><span class="bar__val">${esc(F("ai.range", p.predictedLow, p.predictedHigh))} ${esc(T("common.ms"))}</span>
                  <span class="bar__track"><span class="bar__band" style="inset-inline-start:${Math.min(100, (p.predictedLow / 400) * 100)}%;width:${Math.max(1, ((p.predictedHigh - p.predictedLow) / 400) * 100)}%"></span></span></div>
              </div>
              <div class="axis"><span>0</span><span>400 ${esc(T("common.ms"))}</span></div>
              <p class="small muted mt24">${esc(T("ai.checkNote"))}</p>
            </div>
          </div>
        </div>`;
  }

  function checkView() {
    const actual = S.predictionAnalysis.ci;
    const p = S.plan;
    const base = S.analysis.ci ? S.analysis.ci.point : 0;
    const aiPoint = (p.predictedLow + p.predictedHigh) / 2;
    const v = actual ? AI.verdict(actual.point, p) : "wrong";
    const verdictText = v === "in" ? T("ai.verdictIn") : v === "same" ? T("ai.verdictSame") : v === "outside" ? T("ai.verdictOutside") : T("ai.verdictWrong");
    const chipClass = v === "in" ? "chip chip--ok" : v === "same" ? "chip" : "chip chip--warn";

    const err = (x) => (actual ? Math.round(Math.abs(x - actual.point)) : null);
    S.check = {
      point: actual ? actual.point : null, lo: actual ? actual.lo : null, hi: actual ? actual.hi : null,
      verdict: v, aiPoint, persistence: base, prior: PRIOR,
      errAI: err(aiPoint), errPersistence: err(base), errPrior: err(PRIOR),
      at: new Date().toISOString()
    };
    if (!S.tallyAdded && actual) {
      S.tallyAdded = true;
      S.tally = AI.addTally(aiPoint - actual.point, base - actual.point);
    }
    const tally = S.tally || AI.readTally();
    const prt = S.predictionAnalysis ? S.predictionAnalysis.switchRT.concat(S.predictionAnalysis.repeatRT) : [];
    const pmin = prt.length ? Math.min(...prt) : 0;
    const pmax = prt.length ? Math.max(...prt) : 1;
    const maxVal = Math.max(1, ...(actual ? [Math.abs(actual.hi), Math.abs(actual.lo), p.predictedHigh, Math.abs(base), PRIOR] : [100]), 100);

    return `
        <div class="wrap section" style="padding-block-start:0">
          <div class="eyebrow"><span class="label">${esc(T("ai.checkTitle"))}</span></div>
          <div class="card">
            <div class="card__head">
              <span class="label">${esc(T("ai.checkTitle"))}</span>
              <span class="${chipClass}">${esc(verdictText)}</span>
            </div>
            <div class="card__body">
              <div class="bars">
                <div class="bar"><span class="bar__name">${esc(T("ai.predictTitle"))}</span><span class="bar__val">${esc(F("ai.range", p.predictedLow, p.predictedHigh))} ${esc(T("common.ms"))}</span>
                  <span class="bar__track"><span class="bar__band" style="inset-inline-start:${Math.max(0, (p.predictedLow / maxVal) * 100)}%;width:${Math.max(1, ((p.predictedHigh - p.predictedLow) / maxVal) * 100)}%"></span></span></div>
                <div class="bar"><span class="bar__name">${esc(T("ai.persistence"))}</span><span class="bar__val">${(Math.round(base * 10) / 10).toFixed(1)} ${esc(T("common.ms"))}</span>
                  <span class="bar__track"><span class="bar__fill" style="width:${Math.min(100, (Math.abs(base) / maxVal) * 100)}%"></span></span></div>
                <div class="bar"><span class="bar__name">${esc(T("ai.prior"))}</span><span class="bar__val">${PRIOR} ${esc(T("common.ms"))}</span>
                  <span class="bar__track"><span class="bar__fill" style="width:${Math.min(100, (PRIOR / maxVal) * 100)}%"></span></span></div>
                ${actual ? `<div class="bar"><span class="bar__name">${esc(T("ai.actual"))}</span><span class="bar__val">${(Math.round(actual.point * 10) / 10).toFixed(1)} ${esc(T("common.ms"))}</span>
                  <span class="bar__track"><span class="bar__band" style="background:var(--accent-soft);inset-inline-start:${Math.max(0, (actual.lo / maxVal) * 100)}%;width:${Math.max(1, ((actual.hi - actual.lo) / maxVal) * 100)}%"></span>
                  <span class="bar__fill bar__fill--accent" style="width:${Math.min(100, (Math.abs(actual.point) / maxVal) * 100)}%"></span></span></div>` : ""}
              </div>
              <div class="axis"><span>0</span><span>${Math.round(maxVal)} ${esc(T("common.ms"))}</span></div>
              ${S.predictionAnalysis ? `
              <div class="label mt32">${esc(T("result.spread"))}</div>
              <div class="mt16" style="display:grid;gap:10px">
                <div class="bar"><span class="bar__name">${esc(T("result.accSwitch"))}</span><span class="bar__val"><bdi dir="ltr">n=${S.predictionAnalysis.switchRT.length}</bdi></span>
                  <span class="bar__track" style="height:8px;background:transparent;border-block-start:1px solid var(--rule)">${dots(S.predictionAnalysis.switchRT, pmin, pmax)}</span></div>
                <div class="bar"><span class="bar__name">${esc(T("result.accRepeat"))}</span><span class="bar__val"><bdi dir="ltr">n=${S.predictionAnalysis.repeatRT.length}</bdi></span>
                  <span class="bar__track" style="height:8px;background:transparent;border-block-start:1px solid var(--rule)">${dots(S.predictionAnalysis.repeatRT, pmin, pmax)}</span></div>
              </div>` : ""}
              <table class="data mt32">
                <tbody>
                  <tr><td>${esc(T("ai.errorAI"))}</td><td class="n">${err(aiPoint)} ${esc(T("common.ms"))}</td></tr>
                  <tr><td>${esc(T("ai.errorPersistence"))}</td><td class="n">${err(base)} ${esc(T("common.ms"))}</td></tr>
                  <tr><td>${esc(T("ai.errorPrior"))}</td><td class="n">${err(PRIOR)} ${esc(T("common.ms"))}</td></tr>
                </tbody>
              </table>
              <p class="small muted mt16">${esc(T("ai.checkNote"))}</p>
              ${err(aiPoint) > err(base) ? `<p class="notice mt16">${esc(T("ai.errorNote"))}</p>` : ""}
            </div>
          </div>
        </div>

        <div class="wrap section" style="padding-block-start:0">
          <hr class="rule">
          <div class="two mt32">
            <div>
              <div class="label">${esc(T("result.tallyTitle"))}</div>
              <p class="mt16">${tally.n ? esc(F("result.tally", tally.n, Math.round(tally.aiSum / tally.n), Math.round(tally.persistSum / tally.n))) : esc(T("result.tallyNone"))}</p>
              <p class="small muted mt16">${esc(T("result.prereg"))}</p>
            </div>
            <div>
              <div class="btn-row">
                <button class="btn btn--sm" id="ex-csv2">${esc(T("result.exportCsv"))}</button>
                <button class="btn btn--sm" id="ex-json2">${esc(T("result.exportJson"))}</button>
                <button class="btn btn--sm" id="share2">${esc(T("result.share"))}</button>
                <button class="btn btn--primary btn--sm" id="run-again">${esc(T("common.again"))}</button>
              </div>
            </div>
          </div>
        </div>
      </div>`;
  }

  window.Flow.ai = ai;
})();
