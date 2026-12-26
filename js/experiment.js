/* The experiment: trial generation, timing, and the exclusion pipeline.
   Timings come from performance.now() on requestAnimationFrame, and the
   actual stimulus onset is logged on every trial. */
window.Experiment = (function () {
  const TIMING = { fix: 500, cue: 500, max: 2500, blank: 350, feedback: 650, tooSlow: 120 };
  const SHAPES = ["circle", "square"];
  const COLOURS = ["blue", "orange"];
  const SIZES = ["small", "large"];
  const RULES = ["shape", "colour", "size"];
  const COMBOS = [];
  for (const shape of SHAPES) for (const colour of COLOURS) for (const size of SIZES) COMBOS.push({ shape, colour, size });

  let aborted = false;
  let responseHandler = null;

  /* Key mapping: randomised once per session, then fixed.
     shape -> which key answers "circle"; colour -> which key answers "blue". */
  function makeMapping() {
    const flip = () => (Math.random() < 0.5 ? { a: "F", b: "J" } : { a: "J", b: "F" });
    const s = flip(), c = flip(), z = flip();
    return {
      shape: { circle: s.a, square: s.b },
      colour: { blue: c.a, orange: c.b },
      size: { small: z.a, large: z.b }
    };
  }

  function keyFor(mapping, cue, stim) {
    if (cue === "shape") return mapping.shape[stim.shape];
    if (cue === "colour") return mapping.colour[stim.colour];
    return mapping.size[stim.size];
  }

  /* Congruent means all three dimensions point to the same key. Two of the
     eight combinations are congruent, so balancing the combinations balances
     congruency exactly. */
  function congruent(mapping, stim) {
    const k = [mapping.shape[stim.shape], mapping.colour[stim.colour], mapping.size[stim.size]];
    return k[0] === k[1] && k[1] === k[2];
  }

  function shuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /* A sequence of cue types with exactly `switches` changes and no run of
     one transition type longer than 3. */
  function cueSequence(n, switches, startRule) {
    const repeats = n - 1 - switches;
    let events = [];
    for (let i = 0; i < switches; i++) events.push("S");
    for (let i = 0; i < repeats; i++) events.push("R");
    let guard = 0;
    do {
      events = shuffle(events);
      guard++;
    } while (guard < 200 && hasLongRun(events, 3));
    const cues = [RULES.includes(startRule) ? startRule : RULES[(Math.random() * 3) | 0]];
    for (const e of events) {
      const prev = cues[cues.length - 1];
      if (e === "S") {
        const others = RULES.filter((r) => r !== prev);
        cues.push(others[(Math.random() * others.length) | 0]);
      } else {
        cues.push(prev);
      }
    }
    return cues;
  }

  function hasLongRun(events, max) {
    let run = 1;
    for (let i = 1; i < events.length; i++) {
      run = events[i] === events[i - 1] ? run + 1 : 1;
      if (run > max) return true;
    }
    return false;
  }

  /* A block: `n` presented trials. The first is unclassified (no predecessor).
     Stimulus combinations are balanced within each condition, which also
     balances congruency: exactly 2 of the 4 combinations are congruent. */
  function buildBlock({ n, switchRate = 0.5, mapping, blockIndex = 0, startRule = null }) {
    const switches = Math.round((n - 1) * switchRate);
    const cues = cueSequence(n, switches, startRule);
    const classified = cues.length - 1;
    const nSwitch = cues.slice(1).filter((c, i) => c !== cues[i]).length;
    const nRepeat = classified - nSwitch;

    const stimFor = (count) => {
      const out = [];
      const perCombo = Math.floor(count / COMBOS.length);
      for (let i = 0; i < perCombo; i++) for (const c of COMBOS) out.push(c);
      let rest = count - out.length;
      const extras = shuffle(COMBOS);
      for (let i = 0; i < rest; i++) out.push(extras[i]);
      return shuffle(out);
    };

    const switchStims = stimFor(nSwitch);
    const repeatStims = stimFor(nRepeat);

    const trials = [];
    let si = 0, ri = 0;
    for (let i = 0; i < n; i++) {
      const cue = cues[i];
      const prevCue = i === 0 ? null : cues[i - 1];
      const condition = i === 0 ? "initial" : cue === prevCue ? "repeat" : "switch";
      const stim = condition === "switch" ? switchStims[si++] : condition === "repeat" ? repeatStims[ri++] : COMBOS[(Math.random() * COMBOS.length) | 0];
      trials.push({
        blockIndex, index: i + 1, cue, prevCue, condition,
        shape: stim.shape, colour: stim.colour, size: stim.size,
        congruent: congruent(mapping, stim),
        correctKey: keyFor(mapping, cue, stim),
        response: null, correct: null, rt: null,
        onset: null, cueOnset: null, fixOnset: null, blankOnset: null,
        tooSlow: false, drop: null
      });
    }
    return trials;
  }

  /* ---- rendering ---- */
  const el = {};
  function cache() {
    el.field = document.getElementById("field");
    el.fix = document.getElementById("field-fix");
    el.cue = document.getElementById("field-cue");
    el.stim = document.getElementById("field-stim");
    el.note = document.getElementById("field-note");
    el.progText = document.getElementById("field-progress");
    el.params = document.getElementById("field-params");
    el.legend = document.getElementById("field-legend");
    el.stage = document.getElementById("field-stage");
    if (!el.field.querySelector(".field__progress")) {
      const bar = document.createElement("div");
      bar.className = "field__progress";
      bar.innerHTML = "<i></i>";
      el.field.appendChild(bar);
      el.progBar = bar.querySelector("i");
    } else {
      el.progBar = el.field.querySelector(".field__progress i");
    }
  }

  let paused = false;
  const resumeWaiters = [];
  function pauseTrial() { paused = true; }
  function resumeTrial() { paused = false; resumeWaiters.splice(0).forEach((f) => f()); }

  /* Waits that respect the pause: while the exit dialog is open nothing on the
     clock moves, so a paused trial cannot turn into a missed response. */
  function wait(ms) {
    return new Promise((res) => {
      let end = Date.now() + ms;
      const tick = () => {
        if (paused) {
          const left = end - Date.now();
          resumeWaiters.push(() => { end = Date.now() + Math.max(0, left); tick(); });
          return;
        }
        const left = end - Date.now();
        if (left <= 0) { res(); return; }
        setTimeout(tick, Math.min(left, 50));
      };
      tick();
    });
  }

  function paintStim(trial) {
    el.stim.className = "field__stim field__stim--" + trial.shape + (trial.size === "small" ? " field__stim--small" : "");
    el.stim.style.background = trial.colour === "blue" ? "var(--blue)" : "var(--orange)";
    el.stim.hidden = false;
  }

  const WORD = {
    circle: ["دائرة", "circle"], square: ["مربع", "square"],
    blue: ["أزرق", "blue"], orange: ["برتقالي", "orange"],
    small: ["صغير", "small"], large: ["كبير", "large"]
  };

  /* The legend is fixed for the session and lists all three rules, so it never
     gives away which rule the current cue is asking for. */
  function paintRules(mapping, elId) {
    const host = document.getElementById(elId || "field-rules");
    if (!host || !mapping) return;
    const L = I18N.lang === "ar" ? 0 : 1;
    const row = (dim, a, b) => {
      const fa = WORD[a][L], jb = WORD[b][L];
      const fw = mapping[dim][a] === "F" ? fa : jb;
      const jw = mapping[dim][a] === "F" ? jb : fa;
      return `<span class="rule-pair"><b>F</b> ${fw} <i>/</i> <b>J</b> ${jw}</span>`;
    };
    host.innerHTML = [
      row("shape", "circle", "square"),
      row("colour", "blue", "orange"),
      row("size", "small", "large")
    ].join("");
  }

  function paintLegend(mapping, cue) {
    if (!mapping || !el.legend) return;
    const L = I18N.lang === "ar" ? 0 : 1;
    const dim = cue === "size" ? "size" : cue === "colour" ? "colour" : "shape";
    const pairs = dim === "shape" ? ["circle", "square"] : dim === "colour" ? ["blue", "orange"] : ["small", "large"];
    const map = mapping[dim];
    const f = document.getElementById("legend-f");
    const j = document.getElementById("legend-j");
    const fw = pairs.find((p) => map[p] === "F");
    const jw = pairs.find((p) => map[p] === "J");
    if (f && fw) f.textContent = WORD[fw][L];
    if (j && jw) j.textContent = WORD[jw][L];
  }

  function clearStage() {
    el.fix.hidden = true;
    el.cue.hidden = true;
    el.stim.hidden = true;
  }

  function note(text, isError) {
    if (!text) { el.note.hidden = true; return; }
    el.note.textContent = text;
    el.note.className = "field__note" + (isError ? " field__note--err" : "");
    el.note.hidden = false;
  }

  /* Wait for a response or the deadline. Resolves with {key, at} or null. */
  function awaitResponse(deadlineMs) {
    return new Promise((resolve) => {
      let done = false;
      const finish = (val) => {
        if (done) return;
        done = true;
        responseHandler = null;
        document.removeEventListener("keydown", onKey, true);
        el.legend.querySelectorAll(".key").forEach((b) => b.removeEventListener("pointerdown", onTap));
        resolve(val);
      };
      const onKey = (e) => {
        if (e.repeat || paused) return;
        const k = e.key ? e.key.toUpperCase() : "";
        if (k === "F" || k === "J") {
          e.preventDefault();
          finish({ key: k, at: performance.now() });
        }
      };
      const onTap = (e) => {
        const k = e.currentTarget.getAttribute("data-key");
        e.preventDefault();
        finish({ key: k, at: performance.now() });
      };
      responseHandler = finish;
      document.addEventListener("keydown", onKey, true);
      el.legend.querySelectorAll(".key").forEach((b) => b.addEventListener("pointerdown", onTap));
      (async () => {
        let end = Date.now() + deadlineMs;
        while (!done) {
          if (paused) { await new Promise((r) => resumeWaiters.push(() => { end = Date.now() + Math.max(0, end - Date.now()); r(); })); continue; }
          const left = end - Date.now();
          if (left <= 0) break;
          await new Promise((r) => setTimeout(r, Math.min(left, 50)));
        }
        if (!done) finish(null);
      })();
    });
  }

  /* Play one trial. Returns the trial object, mutated with what happened. */
  async function playTrial(trial, opts) {
    if (trial.index > 1 || opts.blankFirst) {
      el.blankOnset = performance.now();
      clearStage();
      await wait(TIMING.blank);
      if (aborted) return trial;
    }
    /* fixation */
    clearStage();
    note("");
    el.fix.hidden = false;
    trial.fixOnset = performance.now();
    await wait(TIMING.fix);
    if (aborted) return trial;
    /* cue */
    el.fix.hidden = true;
    el.cue.textContent = opts.cueLabel[trial.cue];
    el.cue.hidden = false;
    paintLegend(opts.mapping || (window.SL && window.SL.mapping), trial.cue);
    trial.cueOnset = performance.now();
    await wait(opts.cueMs || TIMING.cue);
    if (aborted) return trial;
    /* the cue has done its work after the preparation window; the stimulus is
       then classified from the rule the participant has just read. */
    el.cue.hidden = true;
    await new Promise((res) => requestAnimationFrame(() => {
      paintStim(trial);
      trial.onset = performance.now();
      res();
    }));
    const resp = await awaitResponse(TIMING.max);
    if (aborted) return trial;
    trial.response = resp ? resp.key : null;
    trial.rt = resp ? resp.at - trial.onset : null;
    trial.correct = resp ? resp.key === trial.correctKey : false;
    trial.tooSlow = !resp;
    clearStage();
    if (opts.practice) {
      note(resp ? (trial.correct ? opts.feedbackCorrect : opts.feedbackWrong) : opts.feedbackSlow, !trial.correct);
      await wait(TIMING.feedback);
      if (aborted) return trial;
      note("");
    } else if (!resp) {
      note(opts.feedbackSlow, true);
      await wait(TIMING.tooSlow);
      note("");
    }
    return trial;
  }

  async function runBlock(trials, opts) {
    aborted = false;
    if (!el.field) cache();
    const total = trials.length;
    el.field.hidden = false;
    document.body.style.overflow = "hidden";
    paintRules(opts.mapping || (window.SL && window.SL.mapping));
    wireExit();
    const xb = document.getElementById("exit-run");
    if (xb) { xb.textContent = I18N.t("run.exit"); xb.hidden = false; }
    for (const trial of trials) {
      if (aborted) break;
      const done = trials.indexOf(trial);
      if (opts.onProgress) opts.onProgress(done, total, trial);
      el.progText.textContent = `${opts.label} · ${Math.min(done + 1, total)} / ${total}`;
      if (el.params) el.params.textContent = opts.paramsLabel || "";
      if (el.progBar) el.progBar.style.width = `${(done / total) * 100}%`;
      await playTrial(trial, opts);
    }
    clearStage();
    note("");
    el.field.hidden = true;
    document.body.style.overflow = "";
    return { trials, aborted };
  }

  /* In-page confirm, used by the Exit control and by Escape. */
  function askExit() {
    const box = document.getElementById("exit-dialog");
    if (!box) { abort(); return; }
    document.getElementById("exit-dialog-title").textContent = I18N.t("run.exitTitle");
    document.getElementById("exit-dialog-body").textContent = I18N.t("run.exitConfirm");
    const yes = document.getElementById("exit-yes");
    const no = document.getElementById("exit-no");
    yes.textContent = I18N.t("run.exitYes");
    no.textContent = I18N.t("run.exitNo");
    box.hidden = false;
    const close = (go) => {
      box.hidden = true;
      resumeTrial();
      yes.removeEventListener("click", onYes);
      no.removeEventListener("click", onNo);
      document.removeEventListener("keydown", onKey, true);
      if (go) abort();
    };
    const onYes = () => close(true);
    const onNo = () => close(false);
    const onKey = (e) => {
      if (e.key === "Escape") { e.preventDefault(); close(false); }
      if (e.key === "Enter") { e.preventDefault(); close(true); }
    };
    yes.addEventListener("click", onYes);
    no.addEventListener("click", onNo);
    document.addEventListener("keydown", onKey, true);
    pauseTrial();
  }

  function wireExit() {
    const btn = document.getElementById("exit-run");
    if (!btn || btn.dataset.wired) return;
    btn.dataset.wired = "1";
    btn.addEventListener("click", askExit);
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (document.getElementById("field").hidden) return;
      if (!document.getElementById("exit-dialog").hidden) return;
      e.preventDefault();
      e.stopPropagation();
      askExit();
    }, true);
  }

  /* One place that takes the experiment off the screen: used by Exit, by Escape
     and by any route change that leaves the run. */
  function teardownOverlay() {
    const field = document.getElementById("field");
    if (field) field.hidden = true;
    const brk = document.getElementById("break");
    if (brk) brk.hidden = true;
    const dlg = document.getElementById("exit-dialog");
    if (dlg) dlg.hidden = true;
    document.body.style.overflow = "";
    try { sessionStorage.removeItem("sl.running"); } catch (e) {}
    resumeTrial();
    abort();
  }

  function abort() {
    aborted = true;
    if (responseHandler) responseHandler(null);
  }

  /* ---- exclusion pipeline ---- */
  const FAST = 150, SLOW = 2000;
  function analyse(trials) {
    const counts = {
      presented: trials.length, correct: 0, wrong: 0, miss: 0,
      dropWrong: 0, dropMiss: 0, dropFast: 0, dropSlow: 0, dropFirst: 0, dropAfterError: 0
    };
    const DROP_KEY = { wrong: "dropWrong", miss: "dropMiss", fast: "dropFast", slow: "dropSlow", first: "dropFirst", afterError: "dropAfterError" };
    const usable = [];
    let prevError = false;
    for (const t of trials) {
      t.drop = null;
      if (t.condition === "initial") t.drop = "first";
      else if (t.response == null) t.drop = "miss";
      else if (!t.correct) t.drop = "wrong";
      else if (t.rt < FAST) t.drop = "fast";
      else if (t.rt > SLOW) t.drop = "slow";
      else if (prevError) t.drop = "afterError";
      if (t.response != null && t.correct) counts.correct++;
      if (t.response != null && !t.correct) counts.wrong++;
      if (t.response == null) counts.miss++;
      if (t.drop) counts[DROP_KEY[t.drop]] += 1;
      else usable.push(t);
      prevError = !t.correct;
    }
    /* the three response rows must add up to the presented total exactly */
    counts.miss = counts.presented - counts.correct - counts.wrong;
    const sw = usable.filter((t) => t.condition === "switch").map((t) => t.rt);
    const rp = usable.filter((t) => t.condition === "repeat").map((t) => t.rt);
    const ci = Stats.bootstrapDiff(sw, rp, 1000);
    const all = trials.filter((t) => t.condition !== "initial");
    const accSw = accOf(trials.filter((t) => t.condition === "switch"));
    const accRp = accOf(trials.filter((t) => t.condition === "repeat"));
    return {
      counts,
      usableCount: usable.length,
      usable,
      switchRT: sw, repeatRT: rp,
      meanSwitch: Stats.mean(sw), meanRepeat: Stats.mean(rp),
      sdSwitch: Stats.sd(sw), sdRepeat: Stats.sd(rp),
      ci,
      accuracy: accOf(all), accuracySwitch: accSw, accuracyRepeat: accRp,
      accuracyCost: accSw != null && accRp != null ? accSw - accRp : null,
      speedAccuracyFlag: ci && ci.point > 0 && accSw != null && accRp != null && accSw < accRp,
      byRule: byRule(usable),
      lowAccuracy: (accSw != null && accSw < 0.8) || (accRp != null && accRp < 0.8),
      enough: sw.length >= 15 && rp.length >= 15
    };
  }

  function byRule(usable) {
    const out = {};
    for (const r of RULES) {
      const rts = usable.filter((t) => t.cue === r).map((t) => t.rt);
      out[r] = { n: rts.length, mean: Stats.mean(rts) };
    }
    return out;
  }

  function accOf(trials) {
    const answered = trials.filter((t) => t.response != null || t.response === null);
    if (!answered.length) return null;
    return trials.filter((t) => t.correct).length / trials.length;
  }

  return { TIMING, wireExit, paintLegend, paintRules, pauseTrial, resumeTrial, teardownOverlay, makeMapping, keyFor, congruent, buildBlock, runBlock, abort, analyse, SHAPES, COLOURS, SIZES, RULES, COMBOS };
})();
