/* premium-web-microinteractions runtime. No dependencies (Lenis optional). Include once at the end of <body>.
 *  .mi-reveal            -> gets .in when it scrolls into view (also triggers ghost, sparkline, terminal, counters inside)
 *  [data-count-to]       -> counts up once visible. data-dec, data-prefix, data-suffix
 *  .mi-spot              -> pointer spotlight (--mx/--my)
 *  .mi-nav[data-after]   -> shows once the element in data-after is ~90% scrolled; .solid after it; underlines active link
 *  a[href^="#"]          -> smooth anchor scroll through Lenis when present
 */
(function () {
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };

  // Smooth scroll (optional)
  var lenis = null;
  if (window.Lenis && !reduce) {
    lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
    (function raf(t) { lenis.raf(t); requestAnimationFrame(raf); })(0);
  }
  $$('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var id = a.getAttribute('href'), el = id.length > 1 && document.querySelector(id); if (!el) return;
      e.preventDefault();
      if (lenis) lenis.scrollTo(el, { offset: -40, duration: 1.6 }); else el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
    });
  });

  // Counters
  var countUp = function (el) {
    if (el.__done) return; el.__done = true;
    var to = parseFloat(el.dataset.countTo), dec = +(el.dataset.dec || 0), pre = el.dataset.prefix || '', suf = el.dataset.suffix || '';
    if (reduce) { el.textContent = pre + to.toFixed(dec) + suf; return; }
    var t0 = performance.now();
    (function step(t) { var k = Math.min(1, (t - t0) / 1600), e = k === 1 ? 1 : 1 - Math.pow(2, -10 * k);
      el.textContent = pre + (to * e).toFixed(dec) + suf; if (k < 1) requestAnimationFrame(step); })(t0);
  };
  window.miCountUp = countUp;

  // Reveal
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add('in');
      $$('[data-count-to]', e.target).forEach(countUp);
      if (e.target.matches('[data-count-to]')) countUp(e.target);
      io.unobserve(e.target);
    });
  }, { threshold: 0.18, rootMargin: '0px 0px -8% 0px' });
  $$('.mi-reveal, [data-count-to]').forEach(function (el) { io.observe(el); });

  // Spotlight
  var pend = 0, last;
  document.addEventListener('pointermove', function (e) {
    last = e; if (pend) return;
    pend = requestAnimationFrame(function () {
      pend = 0; var el = last.target.closest && last.target.closest('.mi-spot'); if (!el) return;
      var r = el.getBoundingClientRect();
      el.style.setProperty('--mx', (last.clientX - r.left) + 'px'); el.style.setProperty('--my', (last.clientY - r.top) + 'px');
    });
  }, { passive: true });

  // Nav
  var nav = document.querySelector('.mi-nav');
  if (nav) {
    var after = nav.dataset.after && document.querySelector(nav.dataset.after);
    var links = $$('a[href^="#"]', nav).filter(function (a) { return a.getAttribute('href').length > 1; });
    var secs = links.map(function (a) { return document.querySelector(a.getAttribute('href')); });
    (function tick() {
      if (after) {
        var r = after.getBoundingClientRect(), span = Math.max(1, r.height - innerHeight), p = -r.top / span;
        nav.classList.toggle('show', p > 0.9 || r.bottom <= 80); nav.classList.toggle('solid', r.bottom <= 80);
      } else nav.classList.add('show', 'solid');
      var mid = innerHeight * 0.4, act = -1, best = -Infinity;
      secs.forEach(function (s, i) { if (!s) return; var t = s.getBoundingClientRect().top; if (t <= mid && t > best) { best = t; act = i; } });
      links.forEach(function (a, i) { a.classList.toggle('active', i === act); });
      requestAnimationFrame(tick);
    })();
  }
})();

/* ---- additions: rail, builder, stepper, in-page form confirmation ----
 *  .mi-rail-host > .mi-rail-sticky > .mi-rail        vertical scroll → horizontal travel
 *  [data-mi-builder] with .mi-opt[data-price][data-name][aria-pressed], [data-mi-base-price], [data-mi-total], [data-mi-chips]
 *  .mi-stepper[data-min][data-max] > button[data-step="-1|1"] + output[data-unit="persona|personas"]
 *  form[data-mi-confirm="Listo, {nombre}: {guests} × {ramen} a las {hora}."] + [role=status]
 */
(function () {
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var rails = $$('.mi-rail-host').map(function (h) { return { h: h, r: h.querySelector('.mi-rail') }; });
  if (rails.length) (function tick() {
    rails.forEach(function (o) { var b = o.h.getBoundingClientRect(), span = b.height - innerHeight, q = span > 0 ? Math.min(1, Math.max(0, -b.top / span)) : 0;
      o.r.style.setProperty('--x', (q * Math.max(0, o.r.scrollWidth - innerWidth)).toFixed(1)); });
    requestAnimationFrame(tick);
  })();
  $$('[data-mi-builder]').forEach(function (b) {
    var render = function () {
      var sum = +(b.querySelector('[data-mi-base-price]') || { dataset: { miBasePrice: 0 } }).dataset.miBasePrice, chips = '';
      $$('.mi-opt', b).forEach(function (o) { if (o.getAttribute('aria-pressed') === 'true') { sum += +o.dataset.price; chips += '<span>' + o.dataset.name + '</span>'; } });
      $$('[data-mi-total]', b).forEach(function (t) { t.textContent = (t.dataset.miTotal || '$') + sum; });
      $$('[data-mi-chips]', b).forEach(function (c) { c.innerHTML = chips || '<span>' + (c.dataset.miChips || '—') + '</span>'; });
    };
    $$('.mi-opt', b).forEach(function (o) { o.addEventListener('click', function () { o.setAttribute('aria-pressed', o.getAttribute('aria-pressed') === 'true' ? 'false' : 'true'); render(); }); });
    render();
  });
  $$('.mi-stepper').forEach(function (s) {
    var out = s.querySelector('output'), min = +(s.dataset.min || 1), max = +(s.dataset.max || 12), units = (out.dataset.unit || '|').split('|');
    var v = parseInt(out.textContent, 10) || min;
    var set = function (n) { v = Math.max(min, Math.min(max, n)); out.textContent = v + ' ' + (v === 1 ? units[0] : units[1]); out.value = v; };
    $$('button[data-step]', s).forEach(function (btn) { btn.addEventListener('click', function () { set(v + +btn.dataset.step); }); });
    set(v);
  });
  $$('form[data-mi-confirm]').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var msg = f.dataset.miConfirm.replace(/\{(\w+)\}/g, function (_, k) {
        var el = f.elements[k]; if (el && el.length && !el.tagName) { var c = [].filter.call(el, function (x) { return x.checked; })[0]; return c ? c.value : ''; }
        if (el) return el.value || el.textContent; var o = f.querySelector('output'); return k === 'guests' && o ? o.textContent : '';
      });
      var st = f.querySelector('[role=status]'); if (st) st.textContent = msg;
    });
  });
})();