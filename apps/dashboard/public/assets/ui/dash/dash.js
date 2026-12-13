// Plays the dashboard pictures once, when each scrolls into view: rows rise, bars grow,
// lines draw and numbers count up. With reduced motion, or without this script, the final
// state shows straight away (see dash.css).
(() => {
  const root = document.documentElement;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (still || !("IntersectionObserver" in window)) return;
  root.classList.add("dx-js");

  const count = (el) => {
    const to = Number(el.dataset.dxCount);
    const fmt = el.dataset.dxFormat || "{n}";
    const t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, (t - t0) / 1100);
      el.textContent = fmt.replace("{n}", String(Math.round(to * (1 - Math.pow(1 - k, 3)))));
      if (k < 1) requestAnimationFrame(step);
    };
    el.textContent = fmt.replace("{n}", "0");
    requestAnimationFrame(step);
  };

  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add("is-in");
      e.target.querySelectorAll("[data-dx-count]").forEach(count);
      io.unobserve(e.target);
    }
  }, { threshold: 0.25 });

  const start = () => document.querySelectorAll(".dx-anim").forEach((el) => io.observe(el));
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
