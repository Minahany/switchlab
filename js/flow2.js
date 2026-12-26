/* Result screen: the number, its interval, the accounting, the exports. */
(function () {
  const T = (p) => I18N.t(p);
  const F = (p, ...a) => I18N.fmt(p, ...a);
  const esc = Views.esc;
  const S = window.App.S;

  function signed(x) {
    if (x == null) return "—";
    const v = Math.round(x);
    return (v > 0 ? "+" : "") + v;
  }

  function dots(rts, min, max) {
    const span = max - min || 1;
    return rts.map((v) => `<span style="position:absolute;inset-inline-start:${((v - min) / span) * 100}%;width:5px;height:5px;border-radius:50%;background:var(--ink-2);opacity:.55;top:${Math.random() * 6}px"></span>`).join("");
  }

  function result() {
    window.App.ensureSession();
    if (!S.analysis) {
      main.innerHTML = `
        <div class="view"><div class="wrap section">
          <div class="eyebrow"><span class="label">${esc(T("result.eyebrow"))}</span></div>
          <h1 class="h1">${esc(T("common.noSessionTitle"))}</h1>
          <p class="lead mt16" style="max-width:52ch">${esc(T("common.noSessionBody"))}</p>
          <div class="mt32"><a class="btn btn--primary" href="#/start">${esc(T("common.noSessionCta"))}</a>
            <a class="btn btn--ghost" href="#/sample" style="margin-inline-start:12px">${esc(T("common.noSessionSample"))}</a></div>
        </div></div>`;
      return;
    }
    const a = S.analysis;
    const cost = a.ci ? a.ci.point : null;
    const lo = a.ci ? Math.round(a.ci.lo) : null;
    const hi = a.ci ? Math.round(a.ci.hi) : null;
    const includesZero = a.ci ? a.ci.lo <= 0 && a.ci.hi >= 0 : true;
    const title = !a.ci ? T("common.notEnough") : includesZero ? T("result.titleNull") : cost > 0 ? T("result.titleSlower") : T("result.titleFaster");

    const axisMin = Math.min(0, Math.floor(((lo ?? 0) - 30) / 50) * 50);
    const axisMax = Math.max(100, Math.ceil(((hi ?? 100) + 30) / 50) * 50);

    const accPct = (x) => (x == null ? "—" : Math.round(x * 100) + "%");
    const blockCosts = S.blocks.map((b, i) => {
      const an = Experiment.analyse(b.trials);
      return { i, ci: an.ci };
    });
    const maxCost = Math.round(Math.max(1, ...blockCosts.map((b) => (b.ci ? Math.abs(b.ci.hi) : 0)), 100));

    const usedSwitch = a.switchRT.length, usedRepeat = a.repeatRT.length;
    const rows = T("result.accRows").map(([k, label]) => {
      const v = k === "used" ? `${usedSwitch} + ${usedRepeat}` : (a.counts[k] ?? 0);
      return `<tr${k === "used" ? ' class="sum"' : ""}><td>${esc(label)}</td><td class="n">${v}</td></tr>`;
    }).join("");

    const allRT = a.usable.map((t) => t.rt);
    const rtMin = 0, rtMax = Math.max(900, ...allRT);

    main.innerHTML = `
      <div class="view">
        <div class="wrap section" style="padding-block-end:0">
          <div class="eyebrow">
            <span class="label">${esc(T("result.eyebrow"))}</span>
            ${S.sample ? `<span class="chip">${esc(T("common.demoBadge"))}</span>` : ""}
          </div>
          <h1 class="h1">${esc(title)}</h1>

          ${a.ci ? `
          <div class="result__head">
            <div class="result__num"><bdi dir="ltr">${signed(cost)}</bdi> <span class="result__unit">${esc(T("common.ms"))}</span></div>
            <div class="result__ci"><span class="lbl">${esc(T("result.ciLabel"))}</span> <bdi dir="ltr">${signed(lo)}</bdi> ${esc(T("result.ciTo"))} <bdi dir="ltr">${signed(hi)}</bdi> <span class="unit">${esc(T("common.ms"))}</span></div>
          </div>
          <div style="max-width:560px">${Views.cibar({ point: cost, lo, hi, min: axisMin, max: axisMax })}</div>
          <p class="result__sentence">${esc(F("result.ciLine", lo, hi, includesZero))}</p>
          ` : `<p class="lead mt24">${esc(T("common.notEnough"))} ${esc(T("ai.checkNote"))}</p>`}

          ${a.speedAccuracyFlag ? `<div class="notice mt24" style="max-width:640px">${esc(T("result.flag"))}</div>` : ""}
        </div>

        <div class="wrap section">
          <div class="grid-2">
            <div>
              <div class="label">${esc(T("result.arithmetic"))}</div>
              <table class="data mt16">
                <tbody>
                  <tr><td>${esc(T("result.meanSwitch"))}</td><td class="n">${a.meanSwitch == null ? "—" : a.meanSwitch.toFixed(1)} ${esc(T("common.ms"))}</td></tr>
                  <tr><td>${esc(T("result.meanRepeat"))}</td><td class="n">${a.meanRepeat == null ? "—" : a.meanRepeat.toFixed(1)} ${esc(T("common.ms"))}</td></tr>
                  <tr class="sum"><td>${esc(T("result.diff"))}</td><td class="n">${a.meanSwitch == null ? "—" : (a.meanSwitch - a.meanRepeat).toFixed(1)} ${esc(T("common.ms"))}</td></tr>
                </tbody>
              </table>
              <div class="label mt32">${esc(T("result.accuracy"))}</div>
              <table class="data mt16">
                <tbody>
                  <tr><td>${esc(T("result.accSwitch"))}</td><td class="n">${accPct(a.accuracySwitch)}</td></tr>
                  <tr><td>${esc(T("result.accRepeat"))}</td><td class="n">${accPct(a.accuracyRepeat)}</td></tr>
                  <tr class="sum"><td>${esc(T("result.accCost"))}</td><td class="n">${a.accuracyCost == null ? "—" : `<bdi dir="ltr">${(Math.abs(a.accuracyCost) < 0.005 ? "0" : Math.round(a.accuracyCost * 100))}</bdi> ${esc(T("common.pp"))}`}</td></tr>
                </tbody>
              </table>
            </div>
            <div>
              <div class="label">${esc(T("result.blockMeans"))}</div>
              <div class="bars mt16">
                ${blockCosts.map((b) => `
                  <div class="bar">
                    <span class="bar__name">${esc(T("common.block"))} ${b.i + 1}</span>
                    <span class="bar__val">${b.ci ? signed(b.ci.point) + " " + esc(T("common.ms")) : "—"}</span>
                    <span class="bar__track bar__track--zero">
                      ${b.ci ? `<span class="bar__fill bar__fill--accent" style="inset-inline-start:${b.ci.point >= 0 ? 50 : 50 - Math.min(50, (Math.abs(b.ci.point) / (2 * maxCost)) * 100)}%;width:${Math.max(0.6, (Math.abs(b.ci.point) / (2 * maxCost)) * 100)}%"></span>
                      <span class="bar__whisk" style="inset-inline-start:${Math.max(0, Math.min(100, 50 + (b.ci.lo / (2 * maxCost)) * 100))}%"></span>
                      <span class="bar__whisk" style="inset-inline-start:${Math.max(0, Math.min(100, 50 + (b.ci.hi / (2 * maxCost)) * 100))}%"></span>` : ""}
                    </span>
                  </div>`).join("")}
              </div>
              <div class="axis"><span>-${maxCost} ${esc(T("common.ms"))}</span><span>0</span><span>+${maxCost} ${esc(T("common.ms"))}</span></div>
              <p class="small muted mt16">${esc(T("result.blockNote"))}</p>
              <div class="label mt32">${esc(T("result.spread"))}</div>
              <div class="mt16" style="display:grid;gap:10px">
                <div class="bar"><span class="bar__name">${esc(T("result.accSwitch"))}</span><span class="bar__val"><bdi dir="ltr">n=${usedSwitch}</bdi></span>
                  <span class="bar__track" style="height:8px;background:transparent;border-block-start:1px solid var(--rule)">${dots(a.switchRT, rtMin, rtMax)}</span></div>
                <div class="bar"><span class="bar__name">${esc(T("result.accRepeat"))}</span><span class="bar__val"><bdi dir="ltr">n=${usedRepeat}</bdi></span>
                  <span class="bar__track" style="height:8px;background:transparent;border-block-start:1px solid var(--rule)">${dots(a.repeatRT, rtMin, rtMax)}</span></div>
              </div>
            </div>
          </div>
        </div>

        <div class="wrap section" style="padding-block-start:0">
          <div class="grid-2">
            <div>
              <div class="label">${esc(T("result.accounting"))}</div>
              <table class="data mt16"><tbody>${rows}</tbody></table>
            </div>
            <div>
              <div class="label">${esc(T("result.interpretationTitle"))}</div>
              <p class="mt16">${esc(T("result.interpretation"))}</p>
              <div class="btn-row mt32">
                <button class="btn btn--sm" id="start-again">${esc(T("result.startAgain"))}</button>
                <button class="btn btn--sm" id="ex-csv">${esc(T("result.exportCsv"))}</button>
                <button class="btn btn--sm" id="ex-json">${esc(T("result.exportJson"))}</button>
                <button class="btn btn--sm" id="share">${esc(T("result.share"))}</button>
              </div>
              <p class="small muted mt8">${esc(T("result.shareNote"))}</p>
            </div>
          </div>
        </div>

        <div class="wrap" style="padding-block-end:var(--sec)">
          <hr class="rule">
          <div class="btn-row mt32" style="justify-content:space-between">
            <span class="small muted">${a.enough ? esc(T("result.prereg")) : esc(F("result.notEnoughLine", usedSwitch, usedRepeat))}</span>
            ${a.enough
              ? `<a class="btn btn--primary" href="#/ai">${esc(T("result.nextAi"))}</a>`
              : `<a class="btn" href="#/">${esc(T("common.again"))}</a>`}
          </div>
        </div>
      </div>`;

    document.getElementById("ex-csv").addEventListener("click", exportCSV);
    const sa = document.getElementById("start-again");
    if (sa) sa.addEventListener("click", () => { window.App.resetSession(); location.hash = "#/start"; if (location.hash === "#/start") window.App.render(); });
    document.getElementById("ex-json").addEventListener("click", exportJSON);
    document.getElementById("share").addEventListener("click", shareCard);
  }

  /* ---------- exports ---------- */
  function allTrials() {
    const base = S.blocks.flatMap((b) => b.trials);
    const pred = S.prediction ? S.prediction.trials : [];
    return base.concat(pred);
  }

  function csvOf(trials) {
    const head = ["block", "trial", "condition", "cue", "shape", "colour", "size", "congruent", "correct_key", "response", "correct", "rt_ms", "stim_onset_ms", "dropped"];
    const lines = [head.join(",")];
    for (const t of trials) {
      const blockName = t.blockIndex === 99 ? "prediction" : t.blockIndex < 0 ? "practice" : String(t.blockIndex + 1);
      lines.push([
        blockName, t.index, t.condition, t.cue, t.shape, t.colour, t.size, t.congruent,
        t.correctKey, t.response ?? "", t.correct === null ? "" : t.correct,
        t.rt == null ? "" : Math.round(t.rt * 10) / 10,
        t.onset == null ? "" : Math.round(t.onset), t.drop ?? ""
      ].join(","));
    }
    return lines.join("\n");
  }

  function download(name, text, type) {
    const blob = new Blob([text], { type: type || "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    window.App.toast(T("toast.exported"));
  }

  function exportCSV() { download("switchlab-trials.csv", csvOf(allTrials()), "text/csv;charset=utf-8"); }

  function exportJSON() {
    const a = S.analysis;
    const out = {
      experiment: "SWITCHLAB task-switching",
      startedAt: S.startedAt ? S.startedAt.toISOString() : null,
      mapping: S.mapping,
      design: { fixationMs: 500, maxResponseMs: 2500, blankMs: 350, trialsPerBlock: 17, baselineBlocks: 3 },
      blocks: S.blocks.map((b, i) => ({ index: i, params: b.params || null, trials: b.trials.length })),
      predictionBlock: S.prediction ? { params: S.prediction.params || null, trials: S.prediction.trials.length } : null,
      baseline: a ? {
        counts: a.counts, meanSwitch: a.meanSwitch, meanRepeat: a.meanRepeat,
        switchCost: a.ci, accuracy: { switch: a.accuracySwitch, repeat: a.accuracyRepeat },
        usableSwitch: a.switchRT.length, usableRepeat: a.repeatRT.length
      } : null,
      ai: S.ai ? { model: S.ai.model, latencyMs: S.ai.latency, plan: S.plan, payload: S.ai.payload } : null,
      prediction: S.check || null,
      trials: allTrials().map((t) => ({
        block: t.blockIndex, trial: t.index, condition: t.condition, cue: t.cue,
        shape: t.shape, colour: t.colour, size: t.size, congruent: t.congruent, correctKey: t.correctKey,
        response: t.response, correct: t.correct, rt: t.rt, onset: t.onset, dropped: t.drop
      }))
    };
    download("switchlab-session.json", JSON.stringify(out, null, 2), "application/json");
  }

  /* ---------- share card ---------- */
  function shareCard() {
    const a = S.analysis;
    const W = 1200, H = 630;
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d");
    g.fillStyle = "#0B0F14"; g.fillRect(0, 0, W, H);
    g.fillStyle = "#F2F3F5";
    g.font = "600 22px 'IBM Plex Sans', sans-serif";
    g.fillText("SWITCHLAB", 64, 84);
    g.fillStyle = "#8A919B";
    g.font = "500 15px 'IBM Plex Mono', monospace";
    g.fillText("TASK-SWITCHING EXPERIMENT", 64, 112);
    g.fillStyle = "#8A919B";
    g.font = "500 17px 'IBM Plex Mono', monospace";
    g.fillText("SWITCH COST, WHOLE SESSION", 64, 150);
    g.fillStyle = "#F2F3F5";
    g.font = "500 128px 'IBM Plex Mono', monospace";
    const cost = a.ci ? (Math.round(a.ci.point) === 0 ? "0" : (a.ci.point > 0 ? "+" : "") + Math.round(a.ci.point)) : "—";
    g.fillText(cost + " ms", 64, 280);
    g.fillStyle = "#3FD0B0";
    g.font = "400 30px 'IBM Plex Mono', monospace";
    g.fillText(a.ci ? `95% CI ${Math.round(a.ci.lo)} to ${Math.round(a.ci.hi)} ms` : "no interval", 64, 340);
    if (S.check) {
      g.fillStyle = "#F2F3F5";
      g.font = "400 26px 'IBM Plex Sans', sans-serif";
      const actual = S.check.point == null ? "—" : (Math.abs(Math.round(S.check.point)) === 0 ? "0" : Math.round(S.check.point));
      g.fillText(`AI predicted ${S.plan.predictedLow}–${S.plan.predictedHigh} ms for its own block · actual there ${actual} ms`, 64, 410);
    }
    g.fillStyle = "#8A919B";
    g.font = "400 18px 'IBM Plex Mono', monospace";
    g.fillText(`${a.switchRT.length + a.repeatRT.length} usable trials · demo, not a diagnosis`, 64, 500);
    g.fillText("switchlab · minahany.github.io/switchlab", 64, 530);
    g.strokeStyle = "rgba(242,243,245,.14)";
    g.beginPath(); g.moveTo(64, 560); g.lineTo(W - 64, 560); g.stroke();
    c.toBlob((blob) => {
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url; link.download = "switchlab-card.png"; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      window.App.toast(T("toast.exported"));
    }, "image/png");
  }

  const main = document.getElementById("main");
  window.Flow.result = result;
  window.Flow.exportCSV = exportCSV;
  window.Flow.exportJSON = exportJSON;
  window.Flow.shareCard = shareCard;
  window.Flow.csvOf = csvOf;
})();
