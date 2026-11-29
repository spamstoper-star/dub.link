/*
 * qrfreaks-fx.js — QRfreaks look and motion layer for the agency portal (Dub fork).
 * Plain JavaScript, no dependencies. Load once on every page, then call QRFX.init().
 *
 * Global (automatic after init):
 *   - light-only QR-module dot background that ripples under the pointer
 *   - QR-finder cursor + trailing dot, ONLY for the first 60 s of a browser session, then fades out
 *   - page reveal: orange flood from the last click point, call QRFX.reveal() after each route change
 *   - [data-qrfx-title]  text slams in and gets three QR finder corners (on mount and on text change)
 *   - [data-qrfx-count="N"] EMPTY element; the script writes N, counting up on mount and from the old value on change
 *   - [data-qrfx-bar]    bar grows from the left on mount
 *   - [data-qrfx-spot]   orange glow follows the pointer inside the element
 *   - [data-qrfx-tilt]   card tilts in 3D after the pointer, with a light sweep over [data-qrfx-tilt-art]
 * Widgets (call explicitly):
 *   - QRFX.hero(el, { count, items, poll, pollMs })   scanner + odometer + live feed
 *   - QRFX.dotMap(canvas, cities)                      dot map with city circles; QRFX.ping(cityName)
 *   - QRFX.donut(svg, parts)                           animated ring
 * Everything respects prefers-reduced-motion (no motion, final values shown).
 */
(function () {
  "use strict";
  if (window.QRFX) return;

  var HOT = "#ff4a03", INK = "#141414", LINE = "#e8e6e2", MUTE = "#77736c", HOT_SOFT = "#fff1ea";
  var FX_SECONDS = 60;
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var lastClick = { x: innerWidth / 2, y: innerHeight / 2 };
  var sessionStart = (function () {
    try {
      var v = sessionStorage.getItem("qrfx-start");
      if (!v) { v = String(Date.now()); sessionStorage.setItem("qrfx-start", v); }
      return +v;
    } catch (e) { return Date.now(); }
  })();
  function fxActive() { return !reduce && Date.now() - sessionStart < FX_SECONDS * 1000; }
  function fmt(n) { return Math.round(n).toLocaleString("en-US"); }
  function num(text) { var n = parseFloat(String(text).replace(/[^\d.\-]/g, "")); return isFinite(n) ? n : null; }

  /* ------------------------------------------------------------------ CSS */
  var CSS = [
    ":root{color-scheme:light only}",
    "#qrfx-dots{position:fixed;inset:0;z-index:0;pointer-events:none}",
    "#qrfx-flood{position:fixed;z-index:9998;left:0;top:0;width:30px;height:30px;margin:-15px 0 0 -15px;border-radius:50%;background:" + HOT + ";pointer-events:none;transform:scale(0)}",
    "html.qrfx-cursor,html.qrfx-cursor *{cursor:none!important}",
    "#qrfx-cur{position:fixed;z-index:9999;left:0;top:0;width:18px;height:18px;pointer-events:none;transform:translate(-50%,-50%);transition:width .2s,height .2s,opacity .6s}",
    "#qrfx-cur::before{content:'';position:absolute;inset:0;border:3px solid " + INK + "}",
    "#qrfx-cur::after{content:'';position:absolute;inset:5px;background:" + HOT + ";transition:inset .2s}",
    "#qrfx-cur.big{width:38px;height:38px}#qrfx-cur.big::after{inset:9px}",
    "#qrfx-trail{position:fixed;z-index:9999;left:0;top:0;width:6px;height:6px;background:" + HOT + ";pointer-events:none;transform:translate(-50%,-50%);opacity:.6;transition:opacity .6s}",
    "[data-qrfx-title]{position:relative;display:inline-block}",
    ".qrfx-fc{position:absolute;width:12px;height:12px;opacity:0;pointer-events:none}",
    ".qrfx-fc::before{content:'';position:absolute;inset:0;border:3px solid " + INK + "}",
    ".qrfx-fc::after{content:'';position:absolute;inset:4px;background:" + HOT + "}",
    ".qrfx-fc.a{left:-12px;top:-8px}.qrfx-fc.b{right:-14px;top:-8px}.qrfx-fc.c{left:-12px;bottom:-6px}",
    "[data-qrfx-spot]{position:relative}",
    "[data-qrfx-spot]::after{content:'';position:absolute;inset:0;pointer-events:none;border-radius:inherit;background:radial-gradient(260px circle at var(--qrfx-sx,-999px) var(--qrfx-sy,-999px),rgba(255,74,3,.10),transparent 60%)}",
    "[data-qrfx-tilt]{transform-style:preserve-3d;transition:transform .15s ease-out,box-shadow .2s}",
    "[data-qrfx-tilt]:hover{box-shadow:0 24px 40px -20px rgba(0,0,0,.35)}",
    "[data-qrfx-tilt-art]{position:relative;overflow:hidden;transform:translateZ(30px)}",
    "[data-qrfx-tilt-art]::after{content:'';position:absolute;inset:0;pointer-events:none;background:linear-gradient(115deg,transparent 35%,rgba(255,255,255,.55) 50%,transparent 65%);transform:translateX(var(--qrfx-shine,-120%));transition:transform .2s}",
    ".qrfx-bit{position:fixed;z-index:9997;left:0;top:0;width:8px;height:8px;background:" + HOT + ";pointer-events:none}",
    ".qrfx-bit.k{background:" + INK + "}",
    /* hero widget */
    ".qrfx-hero{display:grid;grid-template-columns:230px 1.1fr 1fr;gap:16px}",
    "@media (max-width:1100px){.qrfx-hero{grid-template-columns:1fr}}",
    ".qrfx-box{position:relative;border:1px solid " + LINE + ";border-radius:18px;background:#fff;overflow:hidden}",
    ".qrfx-scan{padding:14px}",
    ".qrfx-code{position:relative;border-radius:12px;overflow:hidden;aspect-ratio:1;background:#f7f6f4}",
    ".qrfx-code img{width:100%;height:100%;display:block}",
    ".qrfx-beam{position:absolute;left:-10%;right:-10%;height:46px;top:-46px;background:linear-gradient(to bottom,transparent,rgba(255,74,3,0) 20%,rgba(255,74,3,.35) 85%," + HOT + " 100%);animation:qrfx-beam 2.2s cubic-bezier(.6,0,.4,1) infinite;mix-blend-mode:multiply}",
    "@keyframes qrfx-beam{0%{top:-46px}100%{top:100%}}",
    ".qrfx-br{position:absolute;width:22px;height:22px;border:3px solid " + HOT + "}",
    ".qrfx-br.b1{left:8px;top:8px;border-right:0;border-bottom:0}.qrfx-br.b2{right:8px;top:8px;border-left:0;border-bottom:0}.qrfx-br.b3{left:8px;bottom:8px;border-right:0;border-top:0}.qrfx-br.b4{right:8px;bottom:8px;border-left:0;border-top:0}",
    ".qrfx-cap{font-size:12px;color:" + MUTE + ";margin-top:10px;display:flex;justify-content:space-between;gap:8px}.qrfx-cap b{color:" + INK + "}",
    ".qrfx-big{padding:22px 26px 20px}",
    ".qrfx-big small{color:" + MUTE + ";font-size:12px;display:flex;align-items:center;gap:8px}",
    ".qrfx-big small::before{content:'';width:8px;height:8px;border-radius:50%;background:" + HOT + ";animation:qrfx-pulse 1.6s infinite}",
    "@keyframes qrfx-pulse{0%{box-shadow:0 0 0 0 rgba(255,74,3,.5)}100%{box-shadow:0 0 0 10px rgba(255,74,3,0)}}",
    ".qrfx-num{position:relative;display:inline-block;margin:14px 0 10px 14px;padding:6px 14px}",
    ".qrfx-num .f{position:absolute;width:22px;height:22px}",
    ".qrfx-num .f::before{content:'';position:absolute;inset:0;border:4px solid " + INK + "}",
    ".qrfx-num .f::after{content:'';position:absolute;inset:7px;background:" + HOT + "}",
    ".qrfx-num .tl{left:-14px;top:-12px}.qrfx-num .tr{right:-14px;top:-12px}.qrfx-num .bl{left:-14px;bottom:-12px}",
    ".qrfx-odo{display:flex;font-weight:700;font-size:92px;line-height:1;letter-spacing:-.05em;font-variant-numeric:tabular-nums}",
    ".qrfx-odo .d{display:inline-block;height:1em;overflow:hidden}",
    ".qrfx-odo .d i{display:block;font-style:normal;transition:transform .9s cubic-bezier(.2,.9,.2,1)}",
    ".qrfx-odo .d i div,.qrfx-odo .s{display:block;height:1em;line-height:1em}.qrfx-odo .s{display:inline-block;width:.28em}",
    ".qrfx-foot{display:flex;gap:22px;color:" + MUTE + ";font-size:12px;flex-wrap:wrap}.qrfx-foot b{color:" + INK + ";font-size:16px;display:block;font-variant-numeric:tabular-nums}",
    ".qrfx-feed{padding:16px 16px 6px}",
    ".qrfx-feed h3{font-size:13px;font-weight:600;margin:0 0 10px;display:flex;justify-content:space-between}.qrfx-feed h3 span{color:" + MUTE + ";font-weight:400}",
    ".qrfx-feed ul{list-style:none;margin:0;padding:0;display:grid;gap:8px;height:190px;overflow:hidden;-webkit-mask-image:linear-gradient(#000 70%,transparent);mask-image:linear-gradient(#000 70%,transparent)}",
    ".qrfx-feed li{display:grid;grid-template-columns:38px 1fr auto;gap:10px;align-items:center;padding:6px;border-radius:10px;animation:qrfx-drop .6s cubic-bezier(.2,.9,.2,1) both}",
    ".qrfx-feed li:first-child{background:" + HOT_SOFT + "}",
    ".qrfx-feed li img{width:38px;height:38px;border-radius:8px;display:block;background:#f7f6f4}",
    ".qrfx-feed li b{font-weight:600;font-size:13px}.qrfx-feed li small{display:block;color:" + MUTE + ";font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    ".qrfx-feed li em{font-style:normal;font-size:11px;color:" + MUTE + "}.qrfx-feed li em.q{color:" + HOT + ";font-weight:600}",
    "@keyframes qrfx-drop{from{opacity:0;transform:translateY(-16px) scale(.96)}to{opacity:1;transform:none}}",
    "@media (prefers-reduced-motion:reduce){.qrfx-beam,.qrfx-big small::before,.qrfx-feed li{animation:none!important}.qrfx-odo .d i{transition:none!important}}"
  ].join("\n");

  function injectCss() {
    if (document.getElementById("qrfx-css")) return;
    var s = document.createElement("style"); s.id = "qrfx-css"; s.textContent = CSS; document.head.appendChild(s);
  }

  /* ------------------------------------------------------------ background */
  function dots() {
    if (document.getElementById("qrfx-dots")) return;
    var c = document.createElement("canvas"); c.id = "qrfx-dots"; document.body.prepend(c);
    var x = c.getContext("2d"), W, H, mx = -1e4, my = -1e4, t = 0, S = 22, dpr = 1;
    function size() { dpr = devicePixelRatio || 1; W = c.width = innerWidth * dpr; H = c.height = innerHeight * dpr; c.style.width = innerWidth + "px"; c.style.height = innerHeight + "px"; }
    size(); addEventListener("resize", size);
    addEventListener("pointermove", function (e) { mx = e.clientX * dpr; my = e.clientY * dpr; }, { passive: true });
    function seed(i, j) { var n = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453; return n - Math.floor(n); }
    function draw() {
      t += .016; x.clearRect(0, 0, W, H); var s = S * dpr;
      for (var j = 0; j * s < H + s; j++) for (var i = 0; i * s < W + s; i++) {
        var r0 = seed(i, j); if (r0 < .55) continue;
        var px = i * s, py = j * s, near = Math.max(0, 1 - Math.hypot(px - mx, py - my) / (220 * dpr));
        var wave = reduce ? .5 : .5 + .5 * Math.sin(t * 1.4 + (i + j) * .35 + r0 * 6);
        var sz = s * (.12 + .1 * wave + .38 * near);
        x.fillStyle = near > .05 ? "rgba(255,74,3," + (.10 + .45 * near) + ")" : "rgba(20,20,20," + (.035 + .03 * wave) + ")";
        x.fillRect(px - sz / 2, py - sz / 2, sz, sz);
      }
      if (!document.hidden) requestAnimationFrame(draw); else setTimeout(draw, 500);
    }
    draw();
  }

  /* ---------------------------------------------------------------- cursor */
  function cursor() {
    if (!fxActive() || !matchMedia("(pointer: fine)").matches) return;
    var cur = document.createElement("div"), tr = document.createElement("div");
    cur.id = "qrfx-cur"; tr.id = "qrfx-trail"; document.body.append(cur, tr);
    document.documentElement.classList.add("qrfx-cursor");
    var x = -99, y = -99, tx = -99, ty = -99, alive = true;
    function move(e) { x = e.clientX; y = e.clientY; cur.style.left = x + "px"; cur.style.top = y + "px";
      cur.classList.toggle("big", !!(e.target.closest && e.target.closest("a,button,input,textarea,select,[role=button],[data-qrfx-spot],[data-qrfx-tilt]"))); }
    addEventListener("pointermove", move, { passive: true });
    (function loop() { if (!alive) return; tx += (x - tx) * .18; ty += (y - ty) * .18; tr.style.left = tx + "px"; tr.style.top = ty + "px"; requestAnimationFrame(loop); })();
    setTimeout(function () {
      cur.style.opacity = 0; tr.style.opacity = 0;
      setTimeout(function () { alive = false; removeEventListener("pointermove", move); cur.remove(); tr.remove(); document.documentElement.classList.remove("qrfx-cursor"); }, 650);
    }, Math.max(0, FX_SECONDS * 1000 - (Date.now() - sessionStart)));
  }

  /* ---------------------------------------------------------- page reveal */
  function reveal() {
    if (reduce) return;
    var f = document.getElementById("qrfx-flood");
    if (!f) { f = document.createElement("div"); f.id = "qrfx-flood"; document.body.appendChild(f); }
    f.style.left = lastClick.x + "px"; f.style.top = lastClick.y + "px";
    var r = Math.hypot(innerWidth, innerHeight) / 15 * 1.1;
    f.getAnimations().forEach(function (a) { a.cancel(); });
    f.animate([{ transform: "scale(0)", opacity: 1 }, { transform: "scale(" + r + ")", opacity: 1, offset: .55 }, { transform: "scale(" + r + ")", opacity: 0 }],
      { duration: 700, easing: "cubic-bezier(.7,0,.3,1)" });
  }

  /* ------------------------------------------------------ attribute hooks */
  function slam(el) {
    if (!el.querySelector(":scope > .qrfx-fc")) ["a", "b", "c"].forEach(function (k) { var i = document.createElement("i"); i.className = "qrfx-fc " + k; el.appendChild(i); });
    var fcs = el.querySelectorAll(":scope > .qrfx-fc");
    if (reduce) { fcs.forEach(function (f) { f.style.opacity = 1; }); return; }
    el.animate([{ transform: "translateX(60px) scale(1.6)", filter: "blur(10px)", opacity: 0 }, { transform: "scale(.96)", filter: "blur(0)", opacity: 1, offset: .6 }, { transform: "none", opacity: 1 }],
      { duration: 520, easing: "cubic-bezier(.2,.9,.2,1)" });
    fcs.forEach(function (f, i) { f.animate([{ opacity: 0, transform: "scale(2.4) rotate(45deg)" }, { opacity: 1, transform: "none" }], { duration: 380, delay: 320 + i * 70, easing: "cubic-bezier(.2,.9,.2,1)", fill: "forwards" }); });
  }
  // [data-qrfx-count="1234"] must be an EMPTY element (React renders no children into it): the script writes the text.
  function countUp(el) {
    var to = num(el.getAttribute("data-qrfx-count"));
    if (to === null) return;
    var from = el.__qrfxShown || 0; el.__qrfxShown = to;
    if (reduce) { el.textContent = fmt(to); return; }
    var t0 = performance.now(), id = (el.__qrfxRun = (el.__qrfxRun || 0) + 1);
    (function step(t) { if (id !== el.__qrfxRun) return; var p = Math.min(1, (t - t0) / 1100), e = 1 - Math.pow(1 - p, 3); el.textContent = fmt(from + (to - from) * e); if (p < 1) requestAnimationFrame(step); })(t0);
  }
  function grow(el, i) {
    if (reduce) return;
    el.style.transformOrigin = "left";
    el.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 900, delay: (i || 0) * 60, easing: "cubic-bezier(.2,.9,.2,1)", fill: "backwards" });
  }
  function spot(el) {
    el.addEventListener("pointermove", function (e) { var r = el.getBoundingClientRect(); el.style.setProperty("--qrfx-sx", (e.clientX - r.left) + "px"); el.style.setProperty("--qrfx-sy", (e.clientY - r.top) + "px"); }, { passive: true });
    el.addEventListener("pointerleave", function () { el.style.setProperty("--qrfx-sx", "-999px"); });
  }
  function tilt(el) {
    if (reduce) return;
    var art = el.querySelector("[data-qrfx-tilt-art]");
    el.addEventListener("pointermove", function (e) { var r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5;
      el.style.transform = "perspective(900px) rotateY(" + px * 18 + "deg) rotateX(" + -py * 18 + "deg)"; if (art) art.style.setProperty("--qrfx-shine", ((px + .5) * 240 - 120) + "%"); });
    el.addEventListener("pointerleave", function () { el.style.transform = ""; if (art) art.style.setProperty("--qrfx-shine", "-120%"); });
  }
  var HOOKS = [
    ["[data-qrfx-title]", slam],
    ["[data-qrfx-count]", countUp],
    ["[data-qrfx-bar]", function (el) { var sib = el.parentElement ? [].indexOf.call(el.parentElement.querySelectorAll("[data-qrfx-bar]"), el) : 0; grow(el, sib); }],
    ["[data-qrfx-spot]", spot],
    ["[data-qrfx-tilt]", tilt]
  ];
  function scan(root) {
    HOOKS.forEach(function (h) {
      var list = root.matches && root.matches(h[0]) ? [root] : [];
      if (root.querySelectorAll) list = list.concat([].slice.call(root.querySelectorAll(h[0])));
      list.forEach(function (el) { var key = "__qrfx" + h[0]; if (el[key]) return; el[key] = true; h[1](el); });
    });
  }
  function watch() {
    scan(document.body);
    new MutationObserver(function (muts) {
      muts.forEach(function (m) {
        if (m.type === "childList") m.addedNodes.forEach(function (n) { if (n.nodeType === 1) scan(n); });
        var el = m.target.nodeType === 1 ? m.target : m.target.parentElement;
        if (!el || !el.closest) return;
        var t = el.closest("[data-qrfx-title]"); if (t && m.type === "characterData") slam(t);
        if (m.type === "attributes" && m.attributeName === "data-qrfx-count") countUp(m.target);
      });
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["data-qrfx-count"] });
  }

  /* ------------------------------------------------------------- burst */
  function burst(from, to) {
    if (!fxActive() || !from || !to) return;
    var a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
    for (var i = 0; i < 14; i++) (function (i) {
      var d = document.createElement("i"); d.className = "qrfx-bit" + (i % 3 ? "" : " k"); document.body.appendChild(d);
      var sx = a.left + Math.random() * a.width, sy = a.top + Math.random() * a.height, ex = b.left + b.width * (.2 + Math.random() * .7), ey = b.top + b.height * (.3 + Math.random() * .5);
      var mx = (sx + ex) / 2 + (Math.random() - .5) * 120, my = Math.min(sy, ey) - 60 - Math.random() * 80;
      d.animate([{ transform: "translate(" + sx + "px," + sy + "px)" }, { transform: "translate(" + mx + "px," + my + "px) scale(1.4) rotate(90deg)", offset: .45 }, { transform: "translate(" + ex + "px," + ey + "px) scale(.2) rotate(180deg)", opacity: .2 }],
        { duration: 700 + Math.random() * 300, delay: i * 18, easing: "cubic-bezier(.3,.7,.4,1)" }).finished.then(function () { d.remove(); });
    })(i);
  }

  /* ----------------------------------------------------------- odometer */
  function odometer(el) {
    var cur = null;
    return function set(n) {
      var str = fmt(n);
      if (el.childElementCount !== str.length) {
        el.innerHTML = str.split("").map(function (ch) { return ch === "," ? '<span class="s">,</span>' : '<span class="d"><i>' + [0,1,2,3,4,5,6,7,8,9].map(function (k) { return "<div>" + k + "</div>"; }).join("") + "</i></span>"; }).join("");
      }
      str.split("").forEach(function (ch, k) { var c = el.children[k]; if (ch !== ",") c.firstChild.style.transform = "translateY(-" + (+ch) + "em)"; });
      cur = n;
    };
  }

  /* ------------------------------------------------------------- hero */
  // items: [{ id, title, image, city, client, trigger: "qr"|"click" }], newest first.
  // poll(): Promise of NEW items since the last call (newest first). count: today's scans+clicks.
  function hero(el, opts) {
    opts = opts || {};
    el.classList.add("qrfx-hero");
    el.innerHTML =
      '<div class="qrfx-box qrfx-scan"><div class="qrfx-code"><img alt=""><div class="qrfx-beam"></div><i class="qrfx-br b1"></i><i class="qrfx-br b2"></i><i class="qrfx-br b3"></i><i class="qrfx-br b4"></i></div><div class="qrfx-cap"><span class="n"></span><b class="c"></b></div></div>' +
      '<div class="qrfx-box qrfx-big"><small>' + (opts.label || "Scans today · live") + '</small><div class="qrfx-num"><i class="f tl"></i><i class="f tr"></i><i class="f bl"></i><div class="qrfx-odo"></div></div><div class="qrfx-foot"></div></div>' +
      '<div class="qrfx-box qrfx-feed"><h3>' + (opts.feedTitle || "Just scanned") + ' <span>live</span></h3><ul></ul></div>';
    var img = el.querySelector(".qrfx-code img"); img.onerror = function () { img.style.visibility = "hidden"; }; img.onload = function () { img.style.visibility = ""; };
    var nm = el.querySelector(".qrfx-cap .n"), ct = el.querySelector(".qrfx-cap .c");
    var odoEl = el.querySelector(".qrfx-odo"), setOdo = odometer(odoEl), ul = el.querySelector(".qrfx-feed ul");
    var count = opts.count || 0;
    if (opts.foot) el.querySelector(".qrfx-foot").innerHTML = opts.foot.map(function (f) { return "<div><b>" + f[0] + "</b>" + f[1] + "</div>"; }).join("");
    setOdo(0); setTimeout(function () { setOdo(count); }, reduce ? 0 : 60);
    function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
    function show(it) { if (it.image) img.src = it.image; nm.textContent = it.title || ""; ct.textContent = it.city || ""; }
    function add(it, live) {
      ul.insertAdjacentHTML("afterbegin", '<li><img alt="" src="' + esc(it.image) + '"><div><b>' + esc(it.city || "Unknown") + "</b><small>" + esc(it.client ? it.client + " · " : "") + esc(it.title) + '</small></div><em class="' + (it.trigger === "qr" ? "q" : "") + '">' + (it.trigger === "qr" ? "QR scan" : "click") + "</em></li>");
      var im = ul.firstElementChild.querySelector("img"); im.onerror = function () { im.style.visibility = "hidden"; };
      while (ul.children.length > 6) ul.lastChild.remove();
      if (!live) return;
      show(it); burst(img, odoEl);
      setTimeout(function () { count++; setOdo(count); }, fxActive() ? 650 : 0);
      if (opts.onItem) opts.onItem(it);
      if (it.city) ping(it.city);
    }
    (opts.items || []).slice(0, 6).reverse().forEach(function (it) { add(it, false); });
    if (opts.items && opts.items[0]) show(opts.items[0]);
    var timer = 0;
    if (opts.poll) {
      var busy = false;
      timer = setInterval(function () {
        if (!el.isConnected) { clearInterval(timer); return; }
        if (busy || document.hidden) return; busy = true;
        Promise.resolve(opts.poll()).then(function (items) { (items || []).slice().reverse().forEach(function (it, i) { setTimeout(function () { add(it, true); }, i * 900); }); })
          .catch(function () {}).then(function () { busy = false; });
      }, opts.pollMs || 5000);
    }
    return { add: function (it) { add(it, true); }, setCount: function (n) { count = n; setOdo(n); }, stop: function () { clearInterval(timer); } };
  }

  /* -------------------------------------------------------------- map */
  var CZ = [[50.87,14.82],[51.06,14.32],[50.86,14.05],[50.7,13.55],[50.5,12.97],[50.32,12.4],[50.21,12.1],[50.03,12.26],[49.79,12.46],[49.5,12.57],[49.33,12.93],[49.04,13.3],[48.77,13.73],[48.56,14.05],[48.61,14.33],[48.6,14.7],[48.78,15.0],[48.97,15.17],[48.85,15.57],[48.73,16.03],[48.73,16.5],[48.62,16.94],[48.78,17.19],[48.97,17.6],[49.31,18.1],[49.5,18.55],[49.68,18.85],[49.92,18.55],[50.06,18.03],[50.21,17.72],[50.32,17.37],[50.45,16.9],[50.66,16.33],[50.68,16.0],[50.79,15.53],[50.97,14.99]];
  function inPoly(poly, lat, lon) { var ins = false; for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) { var yi = poly[i][0], xi = poly[i][1], yj = poly[j][0], xj = poly[j][1]; if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) ins = !ins; } return ins; }
  var pings = [], mapCities = [];
  function ping(name) { var c = mapCities.filter(function (c) { return c.name === name; })[0]; if (c) pings.push({ c: c, t: 0 }); }
  // cities: [{ name, lat, lon, value }]. If every city lies in Czechia the country is drawn as dots, otherwise a plain dot field.
  function dotMap(canvas, cities) {
    mapCities = cities || [];
    var x = canvas.getContext("2d"), dpr = devicePixelRatio || 1;
    var allCz = mapCities.length && mapCities.every(function (c) { return inPoly(CZ, c.lat, c.lon); });
    var lat0, lat1, lon0, lon1;
    if (allCz || !mapCities.length) { lat0 = 48.5; lat1 = 51.1; lon0 = 12.0; lon1 = 18.95; }
    else { lat0 = Math.min.apply(0, mapCities.map(function (c) { return c.lat; })) - 1; lat1 = Math.max.apply(0, mapCities.map(function (c) { return c.lat; })) + 1;
           lon0 = Math.min.apply(0, mapCities.map(function (c) { return c.lon; })) - 1.5; lon1 = Math.max.apply(0, mapCities.map(function (c) { return c.lon; })) + 1.5; }
    var maxV = Math.max.apply(0, mapCities.map(function (c) { return c.value; }).concat([1]));
    function frame() {
      var W = canvas.clientWidth * dpr, H = canvas.clientHeight * dpr; if (canvas.width !== W) canvas.width = W; if (canvas.height !== H) canvas.height = H;
      var inset = allCz ? 0 : Math.min(24 * dpr, W / 4, H / 4);
      var k = Math.cos((lat0 + lat1) / 2 * Math.PI / 180);
      var s = Math.min((W - 2 * inset) / ((lon1 - lon0) * k), (H - 2 * inset) / (lat1 - lat0));
      var ox = (W - (lon1 - lon0) * k * s) / 2, oy = (H - (lat1 - lat0) * s) / 2;
      function P(lat, lon) { return [ox + (lon - lon0) * k * s, oy + (lat1 - lat) * s]; }
      x.clearRect(0, 0, W, H);
      var step = 9 * dpr;
      x.fillStyle = "#e4e1dc";
      function dot(px, py) {
        x.fillRect(px - 1.6 * dpr, py - 1.6 * dpr, 3.2 * dpr, 3.2 * dpr);
      }
      if (allCz) {
        for (var py = oy; py < H - oy; py += step) {
          for (var px = ox; px < W - ox; px += step) {
            var lon = lon0 + (px - ox) / (k * s), lat = lat1 - (py - oy) / s;
            if (inPoly(CZ, lat, lon)) dot(px, py);
          }
        }
      } else {
        for (var rowY = step / 2; rowY < H; rowY += step) {
          for (var colX = step / 2; colX < W; colX += step) dot(colX, rowY);
        }
      }
      mapCities.forEach(function (c) { var p = P(c.lat, c.lon), r = (3 + 9 * Math.sqrt(c.value / maxV)) * dpr;
        x.fillStyle = "rgba(255,74,3,.18)"; x.beginPath(); x.arc(p[0], p[1], r * 1.8, 0, 7); x.fill();
        x.fillStyle = HOT; x.beginPath(); x.arc(p[0], p[1], r * .55, 0, 7); x.fill();
      });
      var labels = [], gap = 4 * dpr, line = 16 * dpr;
      x.font = "600 " + 11 * dpr + "px Moderna, sans-serif";
      x.fillStyle = INK;
      mapCities.forEach(function (city) {
        if (city.value < maxV * .15 || W <= 2 * gap || H < line + 2 * gap) return;
        var point = P(city.lat, city.lon);
        var offset = (7 + 9 * Math.sqrt(city.value / maxV)) * dpr;
        var width = Math.min(x.measureText(city.name).width, W - 2 * gap);
        var left = point[0] + offset;
        if (left + width > W - gap) left = point[0] - offset - width;
        left = Math.max(gap, Math.min(left, W - gap - width));
        var center = Math.max(gap, Math.min(point[1] - line / 2, H - gap - line));
        var top = center;
        for (var row = 0; row < 2 * Math.ceil(H / line) + 1; row++) {
          var shift = Math.ceil(row / 2) * line * (row % 2 ? -1 : 1);
          var candidate = center + shift;
          if (candidate < gap || candidate + line > H - gap) continue;
          var overlaps = labels.some(function (box) {
            return left < box.right + gap && left + width + gap > box.left &&
              candidate < box.bottom && candidate + line > box.top;
          });
          if (!overlaps) { top = candidate; break; }
        }
        labels.push({ left: left, right: left + width, top: top, bottom: top + line });
        x.fillText(city.name, left, top + 12 * dpr, W - 2 * gap);
      });
      pings.forEach(function (pg) { pg.t += .02; var p = P(pg.c.lat, pg.c.lon); x.strokeStyle = "rgba(255,74,3," + (1 - pg.t) + ")"; x.lineWidth = 2 * dpr; x.beginPath(); x.arc(p[0], p[1], (6 + 40 * pg.t) * dpr, 0, 7); x.stroke(); });
      while (pings.length && pings[0].t >= 1) pings.shift();
      if (!reduce && canvas.isConnected) requestAnimationFrame(frame);
    }
    frame();
  }

  /* ------------------------------------------------------------ donut */
  // parts: [[label, value, color]]
  function donut(svg, parts, legend) {
    var tot = parts.reduce(function (s, p) { return s + p[1]; }, 0) || 1, C = 2 * Math.PI * 46, off = 0;
    svg.setAttribute("viewBox", "0 0 120 120"); svg.style.transform = "rotate(-90deg)";
    svg.innerHTML = '<circle cx="60" cy="60" r="46" fill="none" stroke-width="16" stroke="#f0efed"/>' + parts.map(function (p) { var l = p[1] / tot * C, s = '<circle cx="60" cy="60" r="46" fill="none" stroke-width="16" stroke="' + p[2] + '" stroke-dasharray="' + (reduce ? l : 0) + " " + C + '" stroke-dashoffset="' + -off + '" data-l="' + l + '"/>'; off += l; return s; }).join("");
    if (!reduce) [].forEach.call(svg.querySelectorAll("[data-l]"), function (el, i) { el.animate([{ strokeDasharray: "0 " + C }, { strokeDasharray: el.getAttribute("data-l") + " " + C }], { duration: 1000, delay: i * 300, easing: "cubic-bezier(.2,.9,.2,1)", fill: "forwards" }); });
    if (legend) legend.innerHTML = parts.map(function (p) { return '<div style="display:flex;align-items:center;gap:8px;margin:6px 0"><i style="width:10px;height:10px;border-radius:3px;background:' + p[2] + '"></i>' + p[0] + '<b style="margin-left:auto;padding-left:14px">' + Math.round(p[1] / tot * 100) + "%</b></div>"; }).join("");
  }

  /* -------------------------------------------------------------- init */
  var started = false;
  function init() {
    if (started) return; started = true;
    injectCss(); dots(); cursor(); watch();
    addEventListener("pointerdown", function (e) { lastClick = { x: e.clientX, y: e.clientY }; }, { capture: true, passive: true });
  }

  window.QRFX = { init: init, reveal: reveal, hero: hero, dotMap: dotMap, ping: ping, donut: donut, burst: burst, version: "3" };
})();
