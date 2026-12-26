/* Statistics, all client side. No library, no server. */
window.Stats = (function () {
  function mean(a) {
    if (!a.length) return null;
    let s = 0;
    for (const x of a) s += x;
    return s / a.length;
  }
  function sd(a) {
    if (a.length < 2) return null;
    const m = mean(a);
    let s = 0;
    for (const x of a) s += (x - m) * (x - m);
    return Math.sqrt(s / (a.length - 1));
  }
  function median(a) {
    if (!a.length) return null;
    const b = a.slice().sort((x, y) => x - y);
    const mid = Math.floor(b.length / 2);
    return b.length % 2 ? b[mid] : (b[mid - 1] + b[mid]) / 2;
  }
  function quantile(sorted, q) {
    if (!sorted.length) return null;
    const pos = (sorted.length - 1) * q;
    const lo = Math.floor(pos), hi = Math.ceil(pos);
    if (lo === hi) return sorted[lo];
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
  }

  /* Percentile bootstrap over the difference of two means.
     Resamples trials with replacement inside each condition, 1000 times. */
  function bootstrapDiff(a, b, reps = 1000) {
    if (!a.length || !b.length) return null;
    const point = mean(a) - mean(b);
    const draws = new Float64Array(reps);
    for (let r = 0; r < reps; r++) {
      let sa = 0;
      for (let i = 0; i < a.length; i++) sa += a[(Math.random() * a.length) | 0];
      let sb = 0;
      for (let i = 0; i < b.length; i++) sb += b[(Math.random() * b.length) | 0];
      draws[r] = sa / a.length - sb / b.length;
    }
    const sorted = Array.from(draws).sort((x, y) => x - y);
    return { point, lo: quantile(sorted, 0.025), hi: quantile(sorted, 0.975) };
  }

  function r(x) { return x == null || !isFinite(x) ? null : Math.round(x); }
  function r1(x) { return x == null || !isFinite(x) ? null : Math.round(x * 10) / 10; }

  return { mean, sd, median, quantile, bootstrapDiff, r, r1 };
})();
