/* The run, the result and the AI screens. */
window.Flow = (function () {
  const T = (p) => I18N.t(p);
  const F = (p, ...a) => I18N.fmt(p, ...a);
  const esc = Views.esc;
  const S = window.App.S;

  const BLOCK_N = 17, PRACTICE_N = 10, BASELINE_BLOCKS = 3;

  function cueLabel() {
    return I18N.lang === "ar"
      ? { shape: "الشكل", colour: "اللون", size: "الحجم" }
      : { shape: "SHAPE", colour: "COLOUR", size: "SIZE" };
  }

  function paramsFor(condition) {
    switch (condition) {
      case "cue200": return { cueMs: 200, switchRate: 0.5, label: F("ai.conditionName.cue200") };
      case "cue1000": return { cueMs: 1000, switchRate: 0.5, label: F("ai.conditionName.cue1000") };
      case "switch75": return { cueMs: 500, switchRate: 0.75, label: F("ai.conditionName.switch75") };
      case "switch25": return { cueMs: 500, switchRate: 0.25, label: F("ai.conditionName.switch25") };
      default: return { cueMs: 500, switchRate: 0.5, label: "" };
    }
  }

  function start(skipPractice) {
    /* The mapping the instructions screen showed is the mapping the run must
       use: resetting the session data must not draw a new one. */
    const shown = S.mapping;
    const before = shown ? JSON.stringify(shown) : null;
    window.App.resetSession();
    if (shown) S.mapping = shown;
    const after = JSON.stringify(S.mapping);
    S.mappingCheck = { before, after, ok: before == null || before === after, at: new Date().toISOString() };
    if (!S.mappingCheck.ok) {
      console.error("SWITCHLAB: the run drew a different key mapping from the one the instructions showed", S.mappingCheck);
    }
    S.stage = skipPractice ? "baseline" : "practice";
    location.hash = "#/run";
    if (location.hash === "#/run") window.App.render();
  }

  /* ---------- block break ---------- */
  function breakScreen(i, n, seconds, opts) {
    const o = opts || {};
    return new Promise((resolve) => {
      const box = document.getElementById("break");
      document.getElementById("break-label").textContent = o.label || F("run.breakLabel", i, n);
      document.getElementById("break-title").textContent = o.title || T("run.breakTitle");
      document.getElementById("break-lead").textContent = o.lead || T("run.breakLead");
      const count = document.getElementById("break-count");
      count.hidden = !!o.plain;
      const go = document.getElementById("break-go");
      const skip = document.getElementById("break-skip");
      go.textContent = o.goLabel || T("run.breakGo");
      skip.textContent = o.skipLabel || T("run.breakSkip");
      skip.hidden = false;
      let left = seconds;
      count.textContent = o.plain ? "" : F("run.breakCount", left);
      box.hidden = false;
      const timer = setInterval(() => {
        left -= 1;
        if (!o.plain) count.textContent = F("run.breakCount", Math.max(0, left));
        if (left <= 0) done();
      }, 1000);
      let choice = "go";
      function done() {
        clearInterval(timer);
        box.hidden = true;
        go.removeEventListener("click", done);
        skip.removeEventListener("click", pick);
        resolve(choice);
      }
      function pick() { choice = "skip"; done(); }
      go.addEventListener("click", done);
      skip.addEventListener("click", pick);
    });
  }

  /* ---------- the run ---------- */
  async function run() {
    window.App.ensureSession();
    if (S.stage === "idle" || !S.mapping) { location.hash = "#/start"; return; }
    if (S.busy) return;
    S.busy = true;
    try { sessionStorage.setItem("sl.running", "1"); } catch (e) {}
    window.App.setChrome(false);

    if (S.stage === "practice") {
      const trials = Experiment.buildBlock({ n: PRACTICE_N, switchRate: 0.5, mapping: S.mapping, blockIndex: -1 });
      const res = await Experiment.runBlock(trials, {
        label: T("run.practice"), cueLabel: cueLabel(), mapping: S.mapping, practice: true,
        feedbackCorrect: T("run.correct"), feedbackWrong: T("run.wrong"), feedbackSlow: T("run.tooSlow")
      });
      if (res.aborted) return quitRun();
      S.practice = trials;
      const acc = Math.round((trials.filter((t) => t.correct).length / trials.length) * 100);
      S.practiceAccuracy = acc;
      const pick = await breakScreen(0, 0, 999999, {
        goLabel: T("run.practiceGo"), skipLabel: T("run.practiceAgain"),
        plain: true, label: T("run.practiceDoneTitle"),
        title: T("run.practiceDoneTitle"),
        lead: F("run.practiceAcc", acc)
      });
      if (pick === "skip") { S.busy = false; return run(); }
      S.stage = "baseline";
      S.busy = false;
      window.App.toast(`${T("run.practiceDone")}: ${acc}%`);
      return run();
    }

    if (S.stage === "baseline") {
      while (S.blockIndex < BASELINE_BLOCKS) {
        const trials = Experiment.buildBlock({ n: BLOCK_N, switchRate: 0.5, mapping: S.mapping, blockIndex: S.blockIndex });
        const res = await Experiment.runBlock(trials, {
          label: F("run.blockN", S.blockIndex + 1, BASELINE_BLOCKS), cueLabel: cueLabel(), mapping: S.mapping,
          paramsLabel: T("run.paramsBaseline")
        });
        if (res.aborted) return quitRun();
        S.blocks.push({ index: S.blockIndex, trials, params: { cueMs: 500, switchRate: 0.5 } });
        S.blockIndex += 1;
        if (S.blockIndex < BASELINE_BLOCKS) {
          await breakScreen(S.blockIndex, BASELINE_BLOCKS, 20);
        }
      }
      const all = S.blocks.flatMap((b) => b.trials);
      S.analysis = Experiment.analyse(all);
      try { sessionStorage.removeItem("sl.running"); } catch (e) {}
      S.stage = "result";
      S.busy = false;
      location.hash = "#/result";
      return;
    }

    if (S.stage === "prediction") {
      const p = paramsFor(S.plan.condition);
      const trials = Experiment.buildBlock({ n: BLOCK_N, switchRate: p.switchRate, mapping: S.mapping, blockIndex: 99, startRule: S.plan && S.plan.rule });
      const res = await Experiment.runBlock(trials, {
        label: T("ai.running"), cueLabel: cueLabel(), mapping: S.mapping, paramsLabel: p.label, cueMs: p.cueMs
      });
      if (res.aborted) return quitRun();
      S.prediction = { trials, params: p };
      S.predictionAnalysis = Experiment.analyse(trials);
      S.stage = "check";
      S.busy = false;
      location.hash = "#/ai";
      return;
    }
    S.busy = false;
  }

  function quitRun() {
    const wasRun = (location.hash.replace(/^#/, "") || "/") === "/run";
    Experiment.abort();
    S.busy = false;
    window.App.setChrome(true);
    document.getElementById("field").hidden = true;
    document.body.style.overflow = "";
    window.App.resetSession();
    window.App.toast(T("run.quitDone"));
    if (wasRun) {
      location.hash = "#/";
      if (location.hash === "#/") window.App.render();
    } else {
      window.App.render();
    }
  }

  return { start, run, breakScreen, paramsFor, BLOCK_N, BASELINE_BLOCKS };
})();
