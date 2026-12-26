/* A badged sample session, so a reader can reach the result screens in seconds.
   Every number here is simulated in the page and labelled as such. */
(function () {
  const S = window.App.S;

  function noise(sd) {
    let u = 0, v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v) * sd;
  }

  function simulate(trials, opts) {
    for (const t of trials) {
      const base = t.condition === "switch" ? opts.switchMean : t.condition === "repeat" ? opts.repeatMean : opts.repeatMean;
      const err = Math.random() > opts.accuracy;
      const rt = Math.max(180, Math.min(1900, base + noise(opts.sd)));
      t.rt = Math.round(rt * 10) / 10;
      t.onset = 0;
      t.response = err ? (t.correctKey === "F" ? "J" : "F") : t.correctKey;
      t.correct = !err;
      t.tooSlow = false;
    }
    return trials;
  }

  function sample() {
    window.App.resetSession();
    S.mapping = Experiment.makeMapping();
    S.startedAt = new Date();
    S.blocks = [];
    for (let b = 0; b < 3; b++) {
      const trials = Experiment.buildBlock({ n: 17, switchRate: 0.5, mapping: S.mapping, blockIndex: b });
      simulate(trials, { switchMean: 642, repeatMean: 538, sd: 92, accuracy: 0.93 });
      S.blocks.push({ index: b, trials, params: { cueMs: 500, switchRate: 0.5 } });
    }
    S.analysis = Experiment.analyse(S.blocks.flatMap((x) => x.trials));
    S.sample = true;
    S.stage = "result";
    location.hash = "#/result";
    if (location.hash === "#/result") window.App.render();
  }

  window.Flow.sample = sample;
})();
