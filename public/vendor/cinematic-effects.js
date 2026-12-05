/* Cinematic scroll effects runtime. No dependencies; include once, anywhere.
   Works with server-rendered HTML and with frameworks that mount DOM later (a MutationObserver picks it up).

   Scroll sequence:  <section class="cse-seq" data-seq="seq/hero-" data-seq-count="96"
                       [data-seq-ext="webp"] [data-seq-pad="3"] [data-focus-x="0.58"] [data-mobile-crop="0.6"]>
                       .cse-sticky > canvas.cse-canvas, .cse-stage[data-from][data-to], .cse-rail li[data-at]
   Cursor reveal:    .cse-reveal > .cse-layer (before), .cse-layer.cse-after, .cse-ring
*/
(function () {
  if (window.__cse) return;
  window.__cse = true;
  var root = document.documentElement;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Scroll image sequence (flipbook on a pinned canvas) ----------
  var seqs = [];
  var pad = function (n, w) { var s = String(n); while (s.length < w) s = '0' + s; return s; };

  var initSeq = function (sec) {
    if (sec.__cse) return;
    var canvas = sec.querySelector('.cse-canvas');
    var prefix = sec.getAttribute('data-seq');
    var count = parseInt(sec.getAttribute('data-seq-count'), 10) || 0;
    if (!canvas || !prefix || prefix.indexOf('{{') >= 0 || !count) return;
    var st = {
      sec: sec, canvas: canvas, ctx: canvas.getContext('2d'), frames: new Array(count), count: count, shown: -1, p: 0,
      ext: sec.getAttribute('data-seq-ext') || 'webp', padW: parseInt(sec.getAttribute('data-seq-pad'), 10) || 3,
      focusX: parseFloat(sec.getAttribute('data-focus-x')) || 0.58, mobileCrop: parseFloat(sec.getAttribute('data-mobile-crop')) || 0.6
    };
    sec.__cse = st;
    var load = function (i) {
      if (st.frames[i]) return;
      var img = new Image();
      img.decoding = 'async';
      img.onload = function () { img.ok = true; if (Math.abs(i - Math.round(st.p * (count - 1))) <= 4) { st.shown = -1; queue(); } };
      img.src = prefix + pad(i, st.padW) + '.' + st.ext;
      st.frames[i] = img;
    };
    // Coarse pass first so scrubbing works immediately, then fill in every frame.
    load(0);
    for (var i = 4; i < count; i += 4) load(i);
    setTimeout(function () { for (var j = 0; j < count; j++) load(j); }, 400);
    seqs.push(st);
  };

  var draw = function (st, idx) {
    var img = null;
    for (var d = 0; d < st.count && !img; d++) {
      var a = st.frames[idx - d], b = st.frames[idx + d];
      if (a && a.ok) img = a; else if (b && b.ok) img = b;
    }
    if (!img) return;
    var c = st.canvas, dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = c.clientWidth, h = c.clientHeight;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    var s, dw, dh, x, y;
    if (w < 760) {
      // Phones: the right part of the frame (where the subject sits) across the top; text goes below.
      s = c.width / (img.naturalWidth * st.mobileCrop);
      dw = img.naturalWidth * s; dh = img.naturalHeight * s;
      x = c.width - dw; y = 60 * dpr;
      st.ctx.fillStyle = getComputedStyle(st.sec).backgroundColor || '#000';
      st.ctx.fillRect(0, 0, c.width, c.height);
    } else {
      // Cover, nudged toward the focal point.
      s = Math.max(c.width / img.naturalWidth, c.height / img.naturalHeight);
      dw = img.naturalWidth * s; dh = img.naturalHeight * s;
      x = Math.min(0, Math.max(c.width - dw, c.width / 2 - dw * st.focusX)); y = (c.height - dh) / 2;
    }
    st.ctx.drawImage(img, x, y, dw, dh);
  };

  var tick = false;
  var update = function () {
    tick = false;
    document.querySelectorAll('.cse-seq').forEach(initSeq);
    seqs.forEach(function (st) {
      if (!st.sec.isConnected) return;
      var r = st.sec.getBoundingClientRect(), span = r.height - window.innerHeight;
      var p = span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0;
      st.p = p;
      st.sec.style.setProperty('--p', p.toFixed(4));
      st.sec.classList.toggle('started', p > 0.02);
      var idx = Math.round(p * (st.count - 1));
      if (idx !== st.shown || st.canvas.width === 0) { draw(st, idx); st.shown = idx; }
      st.sec.querySelectorAll('.cse-stage').forEach(function (el) {
        var from = parseFloat(el.getAttribute('data-from')), to = parseFloat(el.getAttribute('data-to'));
        el.classList.toggle('on', p >= from && (p <= to || to >= 1));
        el.classList.toggle('past', p > to && to < 1);
      });
      st.sec.querySelectorAll('.cse-rail li').forEach(function (li) { li.classList.toggle('on', p >= parseFloat(li.getAttribute('data-at'))); });
    });
  };
  var queue = function () { if (!tick) { tick = true; requestAnimationFrame(update); } };
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', function () { seqs.forEach(function (st) { st.shown = -1; }); queue(); });

  // ---------- Cursor reveal (before / after) ----------
  var initReveal = function (el) {
    if (el.__cse) return;
    el.__cse = true;
    var cur = { x: 0.5, y: 0.5, r: 0 }, tgt = { x: 0.5, y: 0.5, r: 0 }, user = false, inside = false, t0 = performance.now();
    var baseR = function () { return Math.max(90, Math.min(190, el.clientWidth * 0.14)); };
    var move = function (e) {
      var b = el.getBoundingClientRect();
      tgt.x = (e.clientX - b.left) / b.width; tgt.y = (e.clientY - b.top) / b.height; tgt.r = baseR();
      user = true; inside = true; el.classList.add('touched');
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerdown', move);
    el.addEventListener('pointerleave', function () { inside = false; });
    var visible = !('IntersectionObserver' in window);
    if (!visible) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }).observe(el);
    var frame = function (now) {
      if (visible) {
        if (!user && !reduce) {
          // Idle drift so the effect is discoverable before anyone touches it.
          var t = (now - t0) / 1000;
          tgt.x = 0.5 + 0.22 * Math.sin(t * 0.55); tgt.y = 0.47 + 0.16 * Math.sin(t * 0.9 + 1); tgt.r = baseR();
        } else if (user && !inside) { tgt.r = 0; }
        var k = reduce ? 1 : 0.14;
        cur.x += (tgt.x - cur.x) * k; cur.y += (tgt.y - cur.y) * k; cur.r += (tgt.r - cur.r) * (reduce ? 1 : 0.1);
        el.style.setProperty('--x', (cur.x * 100).toFixed(2) + '%');
        el.style.setProperty('--y', (cur.y * 100).toFixed(2) + '%');
        el.style.setProperty('--r', cur.r.toFixed(1) + 'px');
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  };

  var scan = function () { queue(); document.querySelectorAll('.cse-reveal').forEach(initReveal); };
  new MutationObserver(scan).observe(root, { childList: true, subtree: true });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scan); else scan();
})();