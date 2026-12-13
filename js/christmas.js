/* Christmas decorations: a Santa hat on the logo and snowfall.
   - Runs only in the festive season (Dec 1 - Jan 6), so it switches itself off.
   - The hat always shows in season; the snow is skipped for visitors
     who ask for reduced motion.
   - Snow ignores clicks and pauses while the tab is hidden. */
(function () {
  var now = new Date();
  var month = now.getMonth(); // 0 = Jan, 11 = Dec
  var inSeason = month === 11 || (month === 0 && now.getDate() <= 6);
  if (!inSeason) return;

  var HAT_SVG =
    '<svg class="santa-hat" viewBox="0 0 100 80" aria-hidden="true">' +
    '<path d="M14 62 C20 34 38 10 62 8 C78 7 90 18 92 36 C88 30 82 27 76 30 C70 38 72 50 74 62 Z" fill="#d6001c"/>' +
    '<path d="M62 8 C76 7 88 16 92 36 C88 30 82 27 76 30 C74 22 70 14 62 8 Z" fill="#a80016"/>' +
    '<rect x="6" y="56" width="76" height="16" rx="8" fill="#fff"/>' +
    '<circle cx="88" cy="40" r="9" fill="#fff"/>' +
    "</svg>";

  function addHat() {
    var logos = document.querySelectorAll(".brand .logo");
    for (var i = 0; i < logos.length; i++) {
      var img = logos[i];
      if (img.parentNode.classList.contains("logo-wrap")) continue;
      var wrap = document.createElement("span");
      wrap.className = "logo-wrap";
      img.parentNode.insertBefore(wrap, img);
      wrap.appendChild(img);
      wrap.insertAdjacentHTML("beforeend", HAT_SVG);
    }
  }

  function startSnow() {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText =
      "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9000;";
    document.body.appendChild(canvas);
    var ctx = canvas.getContext("2d");
    if (!ctx) return;

    var w = 0, h = 0, dpr = 1, flakes = [], running = true, last = 0, wind = 0, windT = 0;

    function makeFlake(anywhere) {
      var r = Math.random() * 2.4 + 0.8; // radius in px
      return {
        x: Math.random() * w,
        y: anywhere ? Math.random() * h : -r - Math.random() * 40,
        r: r,
        vy: 20 + r * 14 + Math.random() * 15, // bigger flakes fall faster (px/s)
        sway: Math.random() * Math.PI * 2,
        swaySpeed: 0.6 + Math.random() * 1.2,
        swayAmp: 8 + Math.random() * 18,
        alpha: 0.45 + Math.random() * 0.5,
      };
    }

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // Density scales with screen area; fewer flakes on phones.
      var target = Math.round(Math.min(160, Math.max(40, (w * h) / 9000)));
      while (flakes.length < target) flakes.push(makeFlake(true));
      if (flakes.length > target) flakes.length = target;
    }

    function frame(t) {
      if (!running) return;
      var dt = last ? Math.min((t - last) / 1000, 0.05) : 0;
      last = t;
      windT += dt * 0.15;
      wind = Math.sin(windT) * 15 + Math.sin(windT * 2.3) * 6; // gentle gusts

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "#fff";
      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        f.sway += f.swaySpeed * dt;
        f.y += f.vy * dt;
        f.x += (wind * (f.r / 2) + Math.cos(f.sway) * f.swayAmp * 0.5) * dt;
        if (f.y - f.r > h) flakes[i] = f = makeFlake(false);
        if (f.x > w + 10) f.x = -10;
        else if (f.x < -10) f.x = w + 10;
        ctx.globalAlpha = f.alpha;
        ctx.beginPath();
        ctx.arc(f.x + Math.sin(f.sway) * f.swayAmp * 0.3, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      requestAnimationFrame(frame);
    }

    var resizeTimer;
    window.addEventListener("resize", function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(resize, 150);
    });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        running = false;
      } else if (!running) {
        running = true;
        last = 0;
        requestAnimationFrame(frame);
      }
    });

    resize();
    requestAnimationFrame(frame);
  }

  function start() {
    addHat();
    startSnow();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
