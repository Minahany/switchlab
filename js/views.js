/* Reading pages. Markup only; state lives in app.js. */
window.Views = (function () {
  const T = (p) => I18N.t(p);
  const F = (p, ...a) => I18N.fmt(p, ...a);

  function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }

  function cibar({ point, lo, hi, min = 0, max = 200, zero = true, labels = true }) {
    const span = max - min;
    const pct = (v) => ((v - min) / span) * 100;
    const left = Math.max(0, Math.min(100, pct(lo)));
    const right = Math.max(0, Math.min(100, pct(hi)));
    return `
      <div class="cibar">
        <div class="cibar__track">
          ${zero && min < 0 ? `<span class="cibar__zero" style="inset-inline-start:${pct(0)}%"></span>` : ""}
          <span class="cibar__bar" style="inset-inline-start:${left}%;width:${Math.max(0.6, right - left)}%"></span>
          <span class="cibar__dot" style="inset-inline-start:${pct(point)}%"></span>
        </div>
        ${labels ? `<div class="cibar__ticks"><span><bdi dir="ltr">${min}</bdi> ${I18N.t("common.ms")}</span><span><bdi dir="ltr">${max}</bdi> ${I18N.t("common.ms")}</span></div>` : ""}
      </div>`;
  }

  function apparatusPreview() {
    return `
      <div class="app" id="home-app">
        <div class="app__bar"><span>${esc(T("home.appBar")[0])}</span><span>${esc(T("home.appBar")[1])}</span></div>
        <div class="app__stage">
          <div class="app__cue" id="ha-cue" hidden>${esc(I18N.lang === "ar" ? "الشكل" : "SHAPE")}</div>
          <div class="app__stim app__stim--circle" id="ha-stim" style="background:var(--blue)"></div>
          <div class="app__hint" id="ha-hint">
            <div>
              <button type="button" id="ha-run">${esc(T("home.appHint"))}</button>
              <p>${esc(T("home.appHintSub"))}</p>
            </div>
          </div>
        </div>
        <div class="app__legend"><div class="field__rules" id="app-rules"></div></div>
      </div>
      <div class="figcap">${esc(T("home.figCaption"))}</div>`;
  }

  function home() {
    const facts = T("home.facts");
    return `
    <div class="view">
      <div class="wrap">
        <div class="hero">
          <div>
            <div class="eyebrow"><span class="label">${esc(T("home.eyebrow"))}</span></div>
            <h1 class="hero__title">${esc(T("home.title"))}</h1>
            <p class="lead hero__lead">${esc(T("home.lead"))}</p>
            <p class="small muted mt8" style="max-width:56ch">${esc(T("home.switchCostLine"))}</p>
            <div class="btn-row hero__actions">
              <a class="btn btn--primary" href="#/start">${esc(T("common.start"))}</a>
              <a class="btn btn--ghost" href="#/method">${esc(T("common.method"))}</a>
            </div>
            <div class="hero__meta">${T("home.meta").map((m) => `<span>${esc(m)}</span>`).join("")}</div>
            <p class="small muted mt16"><a href="#/sample" style="text-decoration:underline;text-underline-offset:3px">${esc(T("home.sample"))}</a></p>
          </div>
          <div>${apparatusPreview()}</div>
        </div>
      </div>

      <div class="wrap">
        <div class="facts">
          ${facts.map(([n, t]) => `<div class="fact"><div class="fact__n">${esc(n)}</div><div class="fact__t">${esc(t)}</div></div>`).join("")}
        </div>
      </div>

      <div class="wrap section">
        <div class="two two--wide">
          <div>
            <div class="eyebrow"><span class="label">${esc(T("home.figSub"))}</span></div>
            <h2 class="h2">${esc(T("home.figTitle"))}</h2>
            <p class="lead mt16">${esc(T("result.interpretation"))}</p>
          </div>
          <div class="figure">
            <div class="figure__title">${esc(T("home.figSub"))}</div>
            <div class="figure__sub">${esc(T("common.illustrative"))} · <bdi dir="ltr">${AI.USUAL_RANGE.point}</bdi> ${esc(T("common.ms"))} · ${esc(T("common.ciShort"))} <bdi dir="ltr">${AI.USUAL_RANGE.lo}–${AI.USUAL_RANGE.hi}</bdi></div>
            ${cibar({ point: AI.USUAL_RANGE.point, lo: AI.USUAL_RANGE.lo, hi: AI.USUAL_RANGE.hi, min: 0, max: 200 })}
          </div>
        </div>
      </div>

      <div class="wrap section">
        <div class="two two--wide">
          <div>
            <div class="eyebrow"><span class="label">${esc(T("results.eyebrow"))}</span></div>
            <h2 class="h2">${esc(T("home.runsTitle"))}</h2>
            <p class="lead mt16">${esc(T("home.runsLead"))}</p>
            <p class="mt24"><a class="btn btn--ghost" href="#/results">${esc(T("home.runsCta"))}</a></p>
          </div>
          <div id="home-runs"><p class="small muted">${esc(T("results.loading"))}</p></div>
        </div>
      </div>

      <div class="wrap section">
        <div class="eyebrow"><span class="label">${esc(T("home.whyTitle"))}</span></div>
        <div class="two">
          <h2 class="h2">${esc(T("home.whyLead"))}</h2>
          <div class="prose">
            ${T("home.why").map((p) => `<p>${esc(p)}</p>`).join("")}
            <p class="mt24"><a class="btn btn--ghost" href="#/why">${esc(T("home.ctaMethod"))}</a></p>
          </div>
        </div>
      </div>
    </div>`;
  }

  function start(mapping) {
    const pairSize = (key, value, label) => `
      <div class="pair">
        <kbd>${esc(key)}</kbd>
        <span class="swatch" style="background:var(--ink);transform:scale(${value === "small" ? 0.55 : 1})"></span>
        <span>${esc(label)}</span>
      </div>`;
    const pair = (key, kind, value, label) => `
      <div class="pair">
        <kbd>${esc(key)}</kbd>
        ${kind === "shape"
          ? `<span class="swatch swatch--${value === "square" ? "square" : ""}" style="background:var(--ink)"></span>`
          : `<span class="swatch" style="background:${value === "blue" ? "var(--blue)" : "var(--orange)"}"></span>`}
        <span>${esc(label)}</span>
      </div>`;
    return `
    <div class="view">
      <div class="wrap section">
        <div class="eyebrow"><span class="label">${esc(T("start.eyebrow"))}</span></div>
        <h1 class="h1">${esc(T("start.title"))}</h1>
        <p class="lead mt16" style="max-width:56ch">${esc(T("start.lead"))}</p>

        <div class="mt48">
          <div class="label">${esc(T("start.rulesTitle"))}</div>
          <div class="rules mt16">
            <div class="rulecard">
              <div class="rulecard__top">
                <div class="h3">${esc(T("start.shapeTitle"))}</div>
                <span class="chip">${esc(I18N.lang === "ar" ? "الشكل" : "SHAPE")}</span>
              </div>
              <div class="rulecard__pairs">
                ${pair(mapping.shape.circle, "shape", "circle", T("start.pairShapeCircle"))}
                ${pair(mapping.shape.square, "shape", "square", T("start.pairShapeSquare"))}
              </div>
            </div>
            <div class="rulecard">
              <div class="rulecard__top">
                <div class="h3">${esc(T("start.colourTitle"))}</div>
                <span class="chip">${esc(I18N.lang === "ar" ? "اللون" : "COLOUR")}</span>
              </div>
              <div class="rulecard__pairs">
                ${pair(mapping.colour.blue, "colour", "blue", T("start.pairColourBlue"))}
                ${pair(mapping.colour.orange, "colour", "orange", T("start.pairColourOrange"))}
              </div>
            </div>
            <div class="rulecard">
              <div class="rulecard__top">
                <div class="h3">${esc(T("start.sizeTitle"))}</div>
                <span class="chip">${esc(I18N.lang === "ar" ? "الحجم" : "SIZE")}</span>
              </div>
              <div class="rulecard__pairs">
                ${pairSize(mapping.size.small, "small", T("start.pairSizeSmall"))}
                ${pairSize(mapping.size.large, "large", T("start.pairSizeLarge"))}
              </div>
            </div>
          </div>
          <p class="small muted mt16" style="max-width:62ch">${esc(T("start.rulesNote"))}</p>
          <p class="small muted mt8" style="max-width:62ch">${esc(T("start.accessNote"))}</p>
        </div>

        <div class="honesty mt48" style="max-width:760px">
          <div class="label">${esc(T("start.honestyTitle"))}</div>
          <ul class="mt16">
            ${T("start.honesty").map(([b, t]) => `<li><strong>${esc(b)}</strong> ${esc(t)}</li>`).join("")}
          </ul>
        </div>

        <p class="small muted mt24">${esc(T("start.practiceNote"))}</p>
        <p class="small muted mt8">${esc(T("start.inputNote"))}</p>
        <div class="btn-row mt24">
          <button type="button" class="btn btn--primary" id="begin">${esc(T("start.begin"))}</button>
          <button type="button" class="btn btn--ghost" id="skip-practice">${esc(T("start.skipPractice"))}</button>
        </div>
      </div>
    </div>`;
  }

  function why() {
    return `
    <div class="view">
      <div class="wrap section">
        <div class="eyebrow"><span class="label">${esc(T("why.eyebrow"))}</span></div>
        <h1 class="h1">${esc(T("why.title"))}</h1>
        <p class="lead mt16" style="max-width:52ch">${esc(T("why.lead"))}</p>
      </div>
      <div class="wrap">
        ${T("why.sections").map(([h, p], i) => `
          <section class="reveal" style="padding-block:32px;border-block-start:1px solid var(--rule)">
            <div class="two">
              <div><span class="num mono label">0${i + 1}</span><h2 class="h3 mt8">${esc(h)}</h2></div>
              <p class="prose">${esc(p)}</p>
            </div>
          </section>`).join("")}
        <section class="reveal" style="padding-block:32px;border-block-start:1px solid var(--rule)">
          <div class="two">
            <div><span class="num mono label">04</span><h2 class="h3 mt8">${esc(T("home.mechanismTitle"))}</h2></div>
            <div>
              <p class="prose">${esc(T("home.mechanism"))}</p>
              <p class="small muted mt16">${esc(T("home.sourcesLabel"))} <a href="#/method">${esc(T("home.sourcesLink"))}</a></p>
            </div>
          </div>
        </section>
        ${T("why.impact").map(([h, p], i) => `
          <section class="reveal" style="padding-block:32px;border-block-start:1px solid var(--rule)">
            <div class="two">
              <div><span class="num mono label">0${i + 5}</span><h2 class="h3 mt8">${esc(h)}</h2></div>
              <p class="prose">${esc(p)}</p>
            </div>
          </section>`).join("")}
      </div>
      <div class="wrap section">
        <div class="btn-row">
          <a class="btn btn--primary" href="#/start">${esc(T("common.start"))}</a>
          <a class="btn btn--ghost" href="#/method">${esc(T("common.method"))}</a>
        </div>
      </div>
    </div>`;
  }

  function timeline() {
    const rows = [
      ["+", "500", 18],
      [I18N.lang === "ar" ? "إشارة" : "CUE", "500", 22],
      [I18N.lang === "ar" ? "محفّز" : "STIM", "≤2500", 100],
      [I18N.lang === "ar" ? "فراغ" : "BLANK", "350", 12]
    ];
    return `
      <div class="timeline">
        ${rows.map(([n, ms, w]) => `
          <div class="timeline__row">
            <span>${esc(n)}</span>
            <span class="timeline__bar" style="width:${w}%"></span>
            <span><bdi dir="ltr">${esc(ms)}</bdi> ${esc(T("common.ms"))}</span>
          </div>`).join("")}
      </div>`;
  }

  function method() {
    const sections = T("method.sections");
    const ids = ["task", "blocks", "calc", "limits", "confounds", "ai", "credits"];
    return `
    <div class="view">
      <div class="wrap section" style="padding-block-end:24px">
        <div class="eyebrow"><span class="label">${esc(T("method.eyebrow"))}</span></div>
        <h1 class="h1">${esc(T("method.title"))}</h1>
        <p class="lead mt16" style="max-width:54ch">${esc(T("method.lead"))}</p>
      </div>
      <div class="wrap">
        <hr class="rule">
        <div class="method mt32">
          <aside class="toc">
            <div class="label">${esc(T("method.toc"))}</div>
            <ol class="mt16">
              ${sections.map(([h], i) => `<li><a href="#/method" data-scroll="${ids[i]}">${esc(h)}</a></li>`).join("")}
            </ol>
          </aside>
          <div class="method__body">
            ${sections.map(([h, p], i) => `
              <section id="${ids[i]}">
                <span class="num">0${i + 1}</span>
                <h2>${esc(h)}</h2>
                <p>${esc(p)}</p>
                ${i === 0 ? `
                  <table class="data mt24" style="max-width:520px">
                    <thead><tr><th>${esc(I18N.lang === "ar" ? "القاعدة" : "Rule")}</th><th>F</th><th>J</th></tr></thead>
                    <tbody>
                      <tr><td>${esc(T("start.shapeTitle"))}</td><td>${esc(T("start.pairShapeCircle"))}</td><td>${esc(T("start.pairShapeSquare"))}</td></tr>
                      <tr><td>${esc(T("start.colourTitle"))}</td><td>${esc(T("start.pairColourBlue"))}</td><td>${esc(T("start.pairColourOrange"))}</td></tr>
                      <tr><td>${esc(T("start.sizeTitle"))}</td><td>${esc(T("start.pairSizeSmall"))}</td><td>${esc(T("start.pairSizeLarge"))}</td></tr>
                    </tbody>
                  </table>
                  <p class="small muted mt8">${esc(T("method.tableNote"))}</p>
                  <p class="small muted mt16">${esc(T("method.digitsNote"))}</p>` : ""}
                ${i === 1 ? timeline() : ""}
                ${i === 5 ? `
                  <details class="jsonbox mt24">
                    <summary>${esc(T("method.aiPrompt"))}</summary>
                    <pre class="json mt16">${esc("1. " + T("method.promptChoose") + "\n\n" + AI.CHOOSE_PROMPT + "\n\n2. " + T("method.promptPredict") + "\n\n" + AI.PREDICT_PROMPT)}</pre>
                  </details>` : ""}
                ${i === 6 ? `
                  <h3 class="h3 mt32">${esc(T("method.citationsTitle"))}</h3>
                  <ul class="mt16">${T("method.citations").map((c) => `<li class="cite">${esc(c)}</li>`).join("")}</ul>
                  <p class="small muted mt16">${esc(T("method.citationsNote"))}</p>` : ""}
              </section>`).join("")}
          </div>
        </div>
      </div>
    </div>`;
  }

  function about() {
    return `
    <div class="view">
      <div class="wrap section">
        <div class="eyebrow"><span class="label">${esc(T("about.eyebrow"))}</span></div>
        <h1 class="h1">${esc(T("about.title"))}</h1>
        <p class="lead mt16" style="max-width:52ch">${esc(T("about.lead"))}</p>
        <div class="two mt48">
          <div class="prose">
            ${T("about.body").map((p) => `<p>${esc(p)}</p>`).join("")}
            <p class="mt24 small muted">${esc(T("about.builder"))}</p>
            <p class="mt16"><a class="btn btn--ghost" href="https://github.com/Minahany/switchlab" rel="noopener">${esc(T("about.repo"))}</a></p>
          </div>
          <div class="figure">
            <div class="figure__title">${esc(T("about.stackTitle"))}</div>
            <ul class="mt16" style="padding-inline-start:18px">
              ${T("about.stack").map((s) => `<li class="small muted">${esc(s)}</li>`).join("")}
            </ul>
          </div>
        </div>
      </div>
    </div>`;
  }

  function results() {
    return `
    <div class="view">
      <div class="wrap section" style="padding-block-end:24px">
        <div class="eyebrow"><span class="label">${esc(T("results.eyebrow"))}</span></div>
        <h1 class="h1">${esc(T("results.title"))}</h1>
        <p class="lead mt16" style="max-width:58ch">${esc(T("results.lead"))}</p>
      </div>
      <div class="wrap section" style="padding-block-start:0">
        <div id="runs-block"><p class="small muted">${esc(T("results.loading"))}</p></div>
      </div>
    </div>`;
  }

  return { home, start, why, method, about, results, cibar, esc };
})();
