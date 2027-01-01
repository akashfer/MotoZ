/* New Year greeting: a banner above the header and a short confetti burst.
   - Runs only from Jan 1 to Jan 10, so it switches itself off.
   - The year in the message comes from the visitor's clock, so it needs no
     edit next year.
   - The banner can be closed; it stays closed for the rest of that year.
   - Confetti plays once per browser tab session, ignores clicks, and is
     skipped for visitors who ask for reduced motion. */
(function () {
  var now = new Date();
  var inSeason = now.getMonth() === 0 && now.getDate() <= 10;
  if (!inSeason) return;

  var year = now.getFullYear();
  var DISMISS_KEY = "motoz-newyear-closed-" + year;
  var BURST_KEY = "motoz-newyear-burst-" + year;

  function store(kind) {
    try {
      return window[kind];
    } catch (e) {
      return null; // storage blocked (private mode, strict settings)
    }
  }

  function addBanner() {
    var local = store("localStorage");
    if (local && local.getItem(DISMISS_KEY)) return;
    if (document.querySelector(".ny-banner")) return;

    var bar = document.createElement("div");
    bar.className = "ny-banner";
    bar.setAttribute("role", "note");
    bar.innerHTML =
      '<span class="ny-banner__text">' +
      '<span aria-hidden="true">🎉</span> Happy New Year ' + year +
      '! <span class="ny-banner__sub">Thank you for riding with MotoZ. Wishing you a safe, fast year on the trails.</span>' +
      "</span>" +
      '<button type="button" class="ny-banner__close" aria-label="Close New Year greeting">&times;</button>';

    bar.querySelector(".ny-banner__close").addEventListener("click", function () {
      bar.parentNode.removeChild(bar);
      if (local) local.setItem(DISMISS_KEY, "1");
    });

    document.body.insertBefore(bar, document.body.firstChild);
  }

  function confetti() {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var session = store("sessionStorage");
    if (session) {
      if (session.getItem(BURST_KEY)) return;
      session.setItem(BURST_KEY, "1");
    }

    var canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText =
      "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9001;";
    document.body.appendChild(canvas);
    var ctx = canvas.getContext("2d");
    if (!ctx) return;

    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = window.innerWidth;
    var h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    var COLORS = ["#ffc83d", "#e60023", "#ffffff", "#25d366", "#ff8a00"];
    var count = Math.round(Math.min(160, Math.max(70, w / 6)));
    var bits = [];
    for (var i = 0; i < count; i++) {
      // Two cannons, bottom-left and bottom-right, firing up and inward.
      var left = i % 2 === 0;
      var angle = (left ? -60 : -120) + (Math.random() * 30 - 15);
      var speed = 0.9 * h + Math.random() * 0.45 * h;
      var rad = (angle * Math.PI) / 180;
      bits.push({
        x: left ? -10 : w + 10,
        y: h + 10,
        vx: Math.cos(rad) * speed * (0.55 + Math.random() * 0.3),
        vy: Math.sin(rad) * speed,
        size: 5 + Math.random() * 6,
        rot: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 12,
        flip: Math.random() * Math.PI * 2,
        color: COLORS[(Math.random() * COLORS.length) | 0],
      });
    }

    var GRAVITY = 1.1 * h; // px/s^2, scaled so phones and desktops look alike
    var DURATION = 4.5; // seconds
    var start = 0, last = 0;

    function frame(t) {
      if (!start) start = last = t;
      var dt = Math.min((t - last) / 1000, 0.05);
      last = t;
      var age = (t - start) / 1000;

      ctx.clearRect(0, 0, w, h);
      var fade = age > DURATION - 1 ? Math.max(0, DURATION - age) : 1;
      ctx.globalAlpha = fade;
      for (var i = 0; i < bits.length; i++) {
        var b = bits[i];
        b.vy += GRAVITY * dt;
        b.vx *= 1 - 1.2 * dt; // air drag
        b.vy *= 1 - 0.6 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.rot += b.spin * dt;
        b.flip += 8 * dt;
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.rot);
        ctx.scale(1, Math.cos(b.flip)); // paper tumbling
        ctx.fillStyle = b.color;
        ctx.fillRect(-b.size / 2, -b.size / 4, b.size, b.size / 2);
        ctx.restore();
      }

      if (age < DURATION) requestAnimationFrame(frame);
      else canvas.parentNode.removeChild(canvas);
    }

    requestAnimationFrame(frame);
  }

  function begin() {
    addBanner();
    // A short delay so the page has painted before the confetti fires.
    setTimeout(confetti, 400);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", begin);
  else begin();
})();
