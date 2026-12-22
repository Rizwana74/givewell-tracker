// [JavaScript] Subtle pastel galaxy cursor canvas effect
// Pauses automatically when the tab is hidden and respects prefers-reduced-motion.
(function () {
  "use strict";

  var cv = document.getElementById("galaxy");
  if (!cv || !cv.getContext) {
    return;
  }

  var ctx = cv.getContext("2d");
  var W = 0, H = 0;
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  var mouse = { x: -999, y: -999, tx: -999, ty: -999, active: false };
  var last = { x: 0, y: 0 };
  var particles = [];
  var stars = [];
  var rafId = null;
  var t = 0;

  // Soft pastel RGB palette matching the design system
  var palette = [
    "205,180,219", // lavender #CDB4DB
    "255,175,204", // rose #FFAFCC
    "162,210,255", // blue #A2D2FF
    "205,234,192", // mint #CDEAC0
    "255,214,165"  // peach #FFD6A5
  ];

  var reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  var reduce = reduceQuery.matches;

  function resize() {
    W = window.innerWidth;
    H = window.innerHeight;
    cv.width = W * dpr;
    cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    stars = [];
    var count = W < 600 ? 45 : 85; // Keep mobile light and smooth
    for (var i = 0; i < count; i++) {
      stars.push({
        x: Math.random() * W,
        y: Math.random() * H,
        z: 1 + Math.floor(Math.random() * 2),
        r: Math.random() * 1.3 + 0.5,
        phase: Math.random() * Math.PI * 2,
        c: palette[i % palette.length]
      });
    }
  }

  function spawn(n, burst) {
    for (var i = 0; i < n && particles.length < 110; i++) {
      particles.push({
        a: Math.random() * Math.PI * 2,
        d: 6 + Math.random() * 12,
        s: (Math.random() * 0.05 + 0.025) * (Math.random() < 0.5 ? -1 : 1),
        o: burst ? 3 + Math.random() * 2.5 : 0.3 + Math.random() * 0.35,
        life: 1,
        r: Math.random() * 1.9 + 0.9,
        c: palette[i % palette.length],
        cx: mouse.x,
        cy: mouse.y
      });
    }
  }

  function drawGlow(px, py, r, c, a) {
    var g = ctx.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, "rgba(" + c + "," + a + ")");
    g.addColorStop(1, "rgba(" + c + ",0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function frame() {
    if (document.hidden || reduce) {
      rafId = null;
      return;
    }
    rafId = window.requestAnimationFrame(frame);
    t += 0.016;
    ctx.clearRect(0, 0, W, H);

    mouse.x += (mouse.tx - mouse.x) * 0.12;
    mouse.y += (mouse.ty - mouse.y) * 0.12;
    var px = mouse.active ? (mouse.x - W / 2) / W : 0;
    var py = mouse.active ? (mouse.y - H / 2) / H : 0;

    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var sx = s.x - px * s.z * 12;
      var sy = s.y - py * s.z * 12;
      var alpha = 0.25 + 0.25 * Math.sin(t * 1.1 + s.phase);
      drawGlow(sx, sy, s.r * 3.1, s.c, alpha * 0.65);
    }

    if (!mouse.active) {
      return;
    }

    var hovering = document.querySelector("button:hover, a:hover, .card:hover") ? 1.25 : 1;
    drawGlow(mouse.x, mouse.y, 72 * hovering, "205,180,219", 0.16);
    drawGlow(mouse.x, mouse.y, 28, "255,175,204", 0.19);

    for (var j = particles.length - 1; j >= 0; j--) {
      var p = particles[j];
      p.a += p.s;
      p.d += p.o;
      p.life -= 0.018;
      if (p.life <= 0) {
        particles.splice(j, 1);
        continue;
      }
      p.cx += (mouse.x - p.cx) * 0.08;
      p.cy += (mouse.y - p.cy) * 0.08;
      drawGlow(
        p.cx + Math.cos(p.a) * p.d,
        p.cy + Math.sin(p.a) * p.d,
        p.r * 3.6,
        p.c,
        p.life * 0.55
      );
    }
  }

  function start() {
    if (!rafId && !document.hidden && !reduce) {
      rafId = window.requestAnimationFrame(frame);
    }
  }

  function onMove(e) {
    var pt = e.touches ? e.touches[0] : e;
    if (!pt) { return; }
    mouse.tx = pt.clientX;
    mouse.ty = pt.clientY;
    mouse.active = true;
    var dx = pt.clientX - last.x;
    var dy = pt.clientY - last.y;
    last = { x: pt.clientX, y: pt.clientY };
    if (!reduce && !document.hidden) {
      spawn(1 + Math.min(2, Math.floor(Math.hypot(dx, dy) / 30)), false);
    }
  }

  resize();
  window.addEventListener("resize", resize);
  window.addEventListener("mousemove", onMove, { passive: true });
  window.addEventListener("touchmove", onMove, { passive: true });
  window.addEventListener("click", function () {
    if (!reduce && !document.hidden && mouse.active) {
      spawn(10, true);
    }
  });

  // Pause animation completely when tab is hidden
  document.addEventListener("visibilitychange", function () {
    if (document.hidden && rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    } else if (!document.hidden && !reduce) {
      start();
    }
  });

  // Respect dynamic changes to prefers-reduced-motion
  if (typeof reduceQuery.addEventListener === "function") {
    reduceQuery.addEventListener("change", function (ev) {
      reduce = ev.matches;
      if (reduce) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        particles = [];
        ctx.clearRect(0, 0, W, H);
      } else {
        start();
      }
    });
  }

  // Draw one subtle static frame when reduced-motion is preferred
  if (reduce) {
    for (var k = 0; k < stars.length; k++) {
      var st = stars[k];
      drawGlow(st.x, st.y, st.r * 2.8, st.c, 0.25);
    }
  } else {
    start();
  }
})();
