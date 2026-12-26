/* The run log. Every number shown here is computed from evidence/runs.json,
   so the section cannot drift from the file that holds the runs, and a run
   is added by appending a row to that file, not by editing this code. */
window.Results = (function () {
  const T = (p) => I18N.t(p);
  const F = (p, ...a) => I18N.fmt(p, ...a);
  const esc = Views.esc;
  const SRC = "evidence/runs.json";
  let cache = null;

  function load() {
    if (cache) return Promise.resolve(cache);
    return fetch(SRC, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("HTTP " + r.status))))
      .then((d) => { cache = d; return d; })
      .catch(() => null);
  }

  const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  const r0 = (x) => (x == null || !isFinite(x) ? "—" : String(Math.round(x)));
  const r1 = (x) => (x == null || !isFinite(x) ? "—" : (Math.round(x * 10) / 10).toFixed(1));
  const clock = (iso) => {
    const d = new Date(iso);
    if (isNaN(d)) return "—";
    return "\u2068" + d.toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }) + "\u2069";
  };

  function summarise(d) {
    const runs = (d.runs || []).filter((r) => r && r.baseline && r.measured);
    const human = runs.filter((r) => r.type === "human");
    const scripted = runs.filter((r) => r.type === "scripted");
    const inj = d.injectedCostMs;
    const errs = (k) => runs.map((r) => r[k]).filter((x) => typeof x === "number" && isFinite(x));
    return {
      runs, inj,
      n: runs.length,
      scripted: scripted.length,
      human: human.length,
      trials: runs.reduce((s, r) => s + (r.trials || 0), 0),
      covered: runs.filter((r) => typeof inj === "number" && r.baseline.lo <= inj && r.baseline.hi >= inj).length,
      pointMean: mean(runs.map((r) => r.baseline.cost).filter((x) => typeof x === "number")),
      hit: runs.filter((r) => r.verdict === "in").length,
      maeAI: mean(errs("errAI")),
      maeP: mean(errs("errPersistence")),
      maePrior: mean(errs("errPrior"))
    };
  }

  function factsHtml(s) {
    const items = [
      [String(s.n), F("results.factRunsSub", s.scripted, s.human)],
      [String(s.trials), T("results.factTrials")],
      [F("results.ofN", s.covered, s.n), F("results.factRecover", s.inj)],
      [F("results.ofN", s.hit, s.n), T("results.factHit")]
    ];
    return `<div class="facts facts--four">${items.map(([n, t]) => `<div class="fact"><div class="fact__n">${esc(n)}</div><div class="fact__t">${esc(t)}</div></div>`).join("")}</div>`;
  }

  function specsHtml(s) {
    const rows = [
      [T("results.kRuns"), `${s.n} — ` + F("results.factRunsSub", s.scripted, s.human)],
      [T("results.kTrials"), String(s.trials)],
      [T("results.kRecover"), F("results.ofN", s.covered, s.n)],
      [T("results.kHit"), F("results.ofN", s.hit, s.n)],
      [T("results.kHuman"), String(s.human)]
    ];
    return `<div class="specs">${rows.map(([k, v]) => `<div class="specs__row"><span class="specs__k">${esc(k)}</span><span class="specs__v mono">${esc(v)}</span></div>`).join("")}</div>`;
  }

  function tableHtml(s) {
    const cols = T("results.cols");
    const head = `<thead><tr>${cols.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead>`;
    const rows = s.runs.map((r) => {
      const t = T("results.type." + r.type) || r.type || "—";
      const v = T("results.verdict." + r.verdict) || r.verdict || "—";
      const cells = [
        `<td class="mono"><bdi dir="ltr">${esc(r.id || "—")}</bdi></td>`,
        `<td class="mono">${clock(r.at)}</td>`,
        `<td>${esc(t)}</td>`,
        `<td class="n"><bdi dir="ltr">${r1(r.baseline.cost)}</bdi> <span class="muted small"><bdi dir="ltr">[${r0(r.baseline.lo)}–${r0(r.baseline.hi)}]</bdi></span></td>`,
        `<td>${esc(T("ai.conditionName." + (r.plan && r.plan.condition)) || "—")}</td>`,
        `<td class="n"><bdi dir="ltr">${r0(r.plan && r.plan.predictedLow)}–${r0(r.plan && r.plan.predictedHigh)}</bdi></td>`,
        `<td class="n"><bdi dir="ltr">${r1(r.measured.point)}</bdi></td>`,
        `<td>${esc(v)}</td>`,
        `<td class="n"><bdi dir="ltr">${r0(r.errAI)}</bdi></td>`,
        `<td class="n"><bdi dir="ltr">${r0(r.errPersistence)}</bdi></td>`
      ];
      return `<tr>${cells.join("")}</tr>`;
    }).join("");
    return `<div class="runs-wrap"><table class="runs">${head}<tbody>${rows}</tbody></table></div>
      <p class="small muted mt16">${esc(T("results.units"))}</p>`;
  }

  function bodyHtml(s) {
    return `
      ${factsHtml(s)}
      <div class="mt48">
        <div class="label">${esc(T("results.tableTitle"))}</div>
        <div class="mt16">${tableHtml(s)}</div>
      </div>
      <div class="two mt48">
        <div><h2 class="h3">${esc(T("results.whatTitle"))}</h2></div>
        <div class="prose">
          <p>${esc(F("results.whatBody", s.inj, s.covered, s.n, r1(s.pointMean)))}</p>
          <p class="mt16">${esc(F("results.notBody", s.hit, s.n, r0(s.maeAI), r0(s.maeP), r0(s.maePrior)))}</p>
        </div>
      </div>
      <p class="small muted mt32">${esc(T("results.footnote"))} <a href="${SRC}" rel="noopener">${SRC}</a>. ${esc(T("results.addRow"))}</p>`;
  }

  function fill() {
    const host = document.getElementById("runs-block");
    if (!host) return;
    load().then((d) => {
      const live = document.getElementById("runs-block");
      if (!live) return;
      if (!d) { live.innerHTML = `<p class="notice">${esc(T("results.failed"))}</p>`; return; }
      live.innerHTML = bodyHtml(summarise(d));
      if (window.App && window.App.isolateNumbers) window.App.isolateNumbers(live);
    });
  }

  function fillHome() {
    const host = document.getElementById("home-runs");
    if (!host) return;
    load().then((d) => {
      const live = document.getElementById("home-runs");
      if (!live) return;
      if (!d) { live.innerHTML = `<p class="small muted">${esc(T("results.failed"))}</p>`; return; }
      const s = summarise(d);
      live.innerHTML = specsHtml(s);
      if (window.App && window.App.isolateNumbers) window.App.isolateNumbers(live);
    });
  }

  return { load, summarise, fill, fillHome, SRC };
})();
