/* Language + theme runtime. Both live in localStorage and never reload the page. */
window.I18N = (function () {
  const DICTS = { en: window.EN, ar: window.AR };
  let lang = "en";

  function get(path) {
    const parts = path.split(".");
    let node = DICTS[lang];
    for (const p of parts) {
      if (node == null) return "";
      node = node[p];
    }
    return node == null ? "" : node;
  }

  // t("key") -> string | array | function
  function t(path) { return get(path); }

  function fmt(path, ...args) {
    const v = get(path);
    return typeof v === "function" ? v(...args) : v;
  }

  function setLang(next, opts) {
    lang = next === "ar" ? "ar" : "en";
    const html = document.documentElement;
    html.lang = lang;
    html.dir = lang === "ar" ? "rtl" : "ltr";
    try { localStorage.setItem("sl.lang", lang); } catch (e) {}
    applyStatic();
    document.dispatchEvent(new CustomEvent("sl:lang", { detail: { lang } }));
  }

  function applyStatic() {
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const v = get(el.getAttribute("data-i18n"));
      if (typeof v === "string") el.textContent = v;
    });
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", document.documentElement.dataset.theme === "dark" ? "#0E1116" : "#F7F5F1");
  }

  function boot() {
    let saved = "en";
    try { saved = localStorage.getItem("sl.lang") || "en"; } catch (e) {}
    const theme = (function () {
      try { return localStorage.getItem("sl.theme"); } catch (e) { return null; }
    })();
    const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.dataset.theme = theme || (prefersDark ? "dark" : "light");
    setLang(saved);
  }

  return { t, fmt, setLang, applyStatic, boot, get lang() { return lang; } };
})();

/* Theme */
window.Theme = (function () {
  function current() { return document.documentElement.dataset.theme || "light"; }
  function set(next) {
    document.documentElement.dataset.theme = next === "dark" ? "dark" : "light";
    try { localStorage.setItem("sl.theme", current()); } catch (e) {}
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", current() === "dark" ? "#0E1116" : "#F7F5F1");
    document.querySelectorAll("img[data-mark]").forEach((img) => {
      img.src = current() === "dark" ? "img/mark-dark.svg" : "img/mark.svg";
    });
    document.dispatchEvent(new CustomEvent("sl:theme", { detail: { theme: current() } }));
  }
  function toggle() { set(current() === "dark" ? "light" : "dark"); }
  function syncMarks() {
    document.querySelectorAll("img[data-mark]").forEach((img) => {
      img.src = current() === "dark" ? "img/mark-dark.svg" : "img/mark.svg";
    });
  }
  return { current, set, toggle, syncMarks };
})();
