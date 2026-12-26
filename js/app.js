/* Router, session state, and the screens that need state. */
(function () {
  const T = (p) => I18N.t(p);
  const F = (p, ...a) => I18N.fmt(p, ...a);
  const esc = Views.esc;
  const main = document.getElementById("main");
  const nav = document.getElementById("nav");
  const foot = document.getElementById("foot");

  const S = {
    mapping: null,
    startedAt: null,
    practice: [],
    blocks: [],
    analysis: null,
    ai: null,
    plan: null,
    prediction: null,
    check: null,
    stage: "idle",
    blockIndex: 0,
    busy: false,
    aborted: false
  };
  window.SL = S;

  function ensureSession() {
    if (!S.mapping) {
      S.mapping = Experiment.makeMapping();
      S.startedAt = new Date();
      S.practice = []; S.blocks = []; S.analysis = null; S.ai = null; S.plan = null; S.prediction = null; S.check = null;
      S.blockIndex = 0; S.stage = "idle";
    }
    return S;
  }

  function resetSession() {
    S.mapping = null; S.practice = []; S.blocks = []; S.analysis = null;
    S.ai = null; S.plan = null; S.prediction = null; S.check = null;
    S.blockIndex = 0; S.stage = "idle"; S.busy = false;
    ensureSession();
  }

  function toast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    /* The toast sits at the bottom of the screen, where the apparatus puts its
       two key buttons. If it would land on them, lift it above that row so a
       tap on F or J is never covered. Desktop is left where it is. */
    el.style.insetBlockEnd = "";
    const bar = window.innerWidth < 720 ? (document.querySelector(".field__legend") || document.querySelector(".key")) : null;
    if (bar) {
      const r = bar.getBoundingClientRect();
      const t = el.getBoundingClientRect();
      if (t.bottom > r.top && t.top < r.bottom) {
        el.style.insetBlockEnd = Math.round(window.innerHeight - r.top + 12) + "px";
      }
    }
    el.setAttribute("data-show", "1");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.setAttribute("data-show", "0"), 2600);
  }

  function setChrome(visible) {
    nav.hidden = !visible;
    foot.hidden = !visible;
  }

  /* ---------------- home mini trial ---------------- */
  function mountHome() {
    const run = document.getElementById("ha-run");
    const hint = document.getElementById("ha-hint");
    const cue = document.getElementById("ha-cue");
    const stim = document.getElementById("ha-stim");
    if (!run) return;
    /* the home demo must show the same mapping as the session */
    const mapping = S.mapping || (S.mapping = Experiment.makeMapping());
    Experiment.paintRules(mapping, "app-rules");
    let busy = false;

    function trial() {
      if (busy) return;
      busy = true;
      hint.hidden = true;
      stim.hidden = true;
      cue.hidden = true;
      const rule = Experiment.RULES[(Math.random() * 3) | 0];
      const shape = Math.random() < 0.5 ? "circle" : "square";
      const colour = Math.random() < 0.5 ? "blue" : "orange";
      const size = Math.random() < 0.5 ? "small" : "large";
      const key = Experiment.keyFor(mapping, rule, { shape, colour, size });
      const fix = document.createElement("div");
      fix.className = "field__fix";
      fix.textContent = "+";
      fix.style.fontSize = "26px";
      fix.style.color = "var(--field-dim)";
      document.getElementById("ha-hint").parentElement.appendChild(fix);
      setTimeout(() => {
        fix.remove();
        const LABEL = { shape: ["SHAPE", "الشكل"], colour: ["COLOUR", "اللون"], size: ["SIZE", "الحجم"] };
        cue.textContent = (LABEL[rule] || LABEL.shape)[I18N.lang === "ar" ? 1 : 0];
        cue.hidden = false;
        setTimeout(() => {
          cue.hidden = true;
          stim.className = "app__stim app__stim--" + shape + (size === "small" ? " app__stim--small" : "");
          stim.style.background = colour === "blue" ? "var(--blue)" : "var(--orange)";
          stim.hidden = false;
          const onset = performance.now();
          let done = false;
          const finish = (got) => {
            if (done) return;
            done = true;
            document.removeEventListener("keydown", onKey, true);
            stim.removeEventListener("pointerdown", onTap);
            const rt = got ? Math.round(performance.now() - onset) : null;
            stim.hidden = true;
            cue.hidden = true;
            hint.hidden = false;
            hint.innerHTML = `<p style="max-width:30ch;color:var(--field-ink)">${esc(rt ? F("home.appReadout", rt) : T("run.tooSlow"))}</p>
              <button type="button" id="ha-run2">${esc(T("home.appHint"))}</button>`;
            busy = false;
            const again = document.getElementById("ha-run2");
            if (again) again.addEventListener("click", () => { hint.innerHTML = ""; trial(); });
          };
          const onKey = (e) => {
            const k = e.key ? e.key.toUpperCase() : "";
            if (k === "F" || k === "J") { e.preventDefault(); finish(true); }
          };
          const onTap = () => finish(true);
          document.addEventListener("keydown", onKey, true);
          stim.addEventListener("pointerdown", onTap);
          setTimeout(() => finish(false), 2500);
        }, 500);
      }, 500);
    }
    run.addEventListener("click", trial);
    Results.fillHome();
  }

  /* ---------------- routes ---------------- */
  const routes = {};

  routes["/"] = function () {
    main.innerHTML = Views.home();
    mountHome();
  };
  routes["/start"] = function () {
    ensureSession();
    main.innerHTML = Views.start(S.mapping);
    S.mappingShown = JSON.stringify(S.mapping);
    document.getElementById("begin").addEventListener("click", () => Flow.start(false));
    document.getElementById("skip-practice").addEventListener("click", () => Flow.start(true));
  };
  routes["/why"] = function () { main.innerHTML = Views.why(); revealOnScroll(); };
  routes["/method"] = function () {
    main.innerHTML = Views.method();
    main.querySelectorAll("[data-scroll]").forEach((a) => {
      a.addEventListener("click", (e) => {
        e.preventDefault();
        const t = document.getElementById(a.getAttribute("data-scroll"));
        if (t) t.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
  };
  routes["/about"] = function () { main.innerHTML = Views.about(); };
  routes["/run"] = function () { Flow.run(); };
  routes["/result"] = function () { Flow.result(); };
  routes["/ai"] = function () { Flow.ai(); };
  routes["/results"] = function () { main.innerHTML = Views.results(); Results.fill(); };
  routes["/sample"] = function () { Flow.sample(); };

  function currentPath() {
    const h = location.hash.replace(/^#/, "");
    if (!h || h === "/") return "/";
    return h.split("?")[0];
  }


  /* Numbers carry their own direction: wrap every numeric token in a bdi so a
     signed value cannot flip inside Arabic text, and the Arabic unit next to it
     still shapes and joins normally. */
  function isolateNumbers(root) {
    if (I18N.lang !== "ar" || !root) return;
    const SKIP = /^(SCRIPT|STYLE|BDI|KBD|PRE|CODE|svg)$/;
    const RE = /([-+±]?\d[\d.,]*(?:\s?%|\s?ms)?)/g;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        if (!n.nodeValue || !/\d/.test(n.nodeValue)) return NodeFilter.FILTER_REJECT;
        for (let p = n.parentNode; p && p !== root; p = p.parentNode) {
          if (SKIP.test(p.nodeName) || p.getAttribute && p.getAttribute("dir") === "ltr") return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      const text = node.nodeValue;
      if (!RE.test(text)) continue;
      RE.lastIndex = 0;
      const frag = document.createDocumentFragment();
      let last = 0, m;
      while ((m = RE.exec(text))) {
        if (m.index > last) frag.appendChild(document.createTextNode(text.slice(last, m.index)));
        const b = document.createElement("bdi");
        b.setAttribute("dir", "ltr");
        b.textContent = m[1];
        frag.appendChild(b);
        last = m.index + m[1].length;
      }
      if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
      node.parentNode.replaceChild(frag, node);
    }
  }

  /* A session must not be silently broken by the browser. A hash change during
     a run is refused; a reload is reported on the start screen. */
  function guardSession() {
    const RUN = sessionStorage.getItem("sl.running");
    if (RUN === "1" && !S.analysis && !S.ai) {
      sessionStorage.removeItem("sl.running");
      setTimeout(() => toast(I18N.t("run.reloadNote")), 600);
    } else if (S.analysis) {
      sessionStorage.removeItem("sl.running");
    }
    const cleanOverlay = (path) => {
      const field = document.getElementById("field");
      if (!field || field.hidden) return;
      if (path === "/run") return;
      window.Experiment.teardownOverlay();
      S.busy = false;
      S.stage = "idle";
      toast(I18N.t("run.discarded"));
    };
    window.addEventListener("hashchange", () => cleanOverlay(currentPath()));
    window.addEventListener("popstate", () => cleanOverlay(currentPath()));
    window.__cleanOverlay = cleanOverlay;
  }

  function stampBuild() {
    const el = document.getElementById("build-stamp");
    if (!el || !window.BUILD) return;
    el.textContent = "build " + window.BUILD;
    /* A stale asset cache is the usual reason a visitor sees an older build:
       clicking the stamp reloads this page past the cache. */
    if (!el.dataset.wired) {
      el.dataset.wired = "1";
      el.addEventListener("click", (e) => {
        e.preventDefault();
        const u = new URL(location.href);
        u.search = "?v=" + window.BUILD;
        location.replace(u.toString());
        location.reload();
      });
    }
  }

  function render() {
    stampBuild();
    const path = currentPath();
    const fn = routes[path] || routes["/"];
    main.classList.remove("view");
    void main.offsetWidth;
    main.classList.add("view");
    window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
    setChrome(true);
    if (window.__cleanOverlay) window.__cleanOverlay(path);
    fn();
    isolateNumbers(main);
    document.querySelectorAll(".nav__links a").forEach((a) => {
      const active = a.getAttribute("href") === "#" + path || (path === "/" && a.getAttribute("href") === "#/");
      if (active) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
  }

  function revealOnScroll() {
    const items = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window) || !items.length) {
      items.forEach((i) => i.classList.add("in"));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { rootMargin: "-10% 0px" });
    items.forEach((i) => io.observe(i));
  }

  /* ---------------- chrome wiring ---------------- */
  function wireChrome() {
    document.querySelectorAll(".pill__btn").forEach((b) => {
      b.addEventListener("click", () => {
        if (S.busy) { toast(T("toast.langLocked")); return; }
        I18N.setLang(b.getAttribute("data-lang"));
        syncLangPill();
        render();
      });
    });
    document.getElementById("theme-toggle").addEventListener("click", () => {
      if (S.busy) { toast(T("toast.themeLocked")); return; }
      Theme.toggle();
    });
    window.addEventListener("hashchange", render);
    document.addEventListener("sl:lang", syncLangPill);
  }

  function syncLangPill() {
    document.querySelectorAll(".pill__btn").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-lang") === I18N.lang));
    });
  }

  function boot() {
    I18N.boot();
    Theme.syncMarks();
    wireChrome();
    syncLangPill();
    guardSession();
    render();
  }
  if (document.readyState === "complete") boot();
  else window.addEventListener("load", boot);

  /* exposed for js/flow.js, which owns the run, result and AI screens */
  window.App = { S, render, guardSession, toast, setChrome, ensureSession, resetSession, revealOnScroll, syncLangPill, isolateNumbers };
})();
