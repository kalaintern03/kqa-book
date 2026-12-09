/* Kala Quantum AI digital book: page set-up, page turning (StPageFlip, bundled locally), controls and kiosk reset. */
(function () {
  "use strict";
  var PW = 800, PH = 900;              // design size of one page; a spread is 1600 x 900 (16:9)
  var IDLE_MS = 90 * 1000;             // back to the opening spread after this long without a touch
  var book = document.getElementById("book"), wrap = document.getElementById("bookwrap");
  var stage = document.getElementById("stage"), bar = document.getElementById("bar"), ui = document.getElementById("ui");
  var hint = document.getElementById("hint"), ind = document.getElementById("ind"), fade = document.getElementById("fade");
  var btnPrev = document.getElementById("prev"), btnNext = document.getElementById("next");
  var btnHome = document.getElementById("home"), btnFs = document.getElementById("fs"), fsSep = document.getElementById("fssep");
  var pf = null, pages = [], lastTouch = Date.now(), resetting = false;

  /* ---------------------------------------------------------------- size the book to the screen */
  function layout() {
    var vw = window.innerWidth, vh = window.innerHeight;
    /* full screen: the book fills the whole screen. On a screen taller than 16:9 (iPad 4:3) the pages get
       taller paper and the 800 x 900 page design sits centred on it, so nothing is cut or stretched. */
    var W = vw, gap = 0;
    if (vw / vh > 16 / 9) W = vh * 16 / 9;
    W = Math.floor(W / 2) * 2;
    var H = Math.min(vh, Math.round(W * 9 / 16 * 1.6));
    if (H < Math.round(W * 9 / 16)) H = Math.round(W * 9 / 16);
    if (!pf) PH = Math.max(900, Math.round(PW * 2 * H / W));
    document.documentElement.style.setProperty("--pgtop", ((PH - 900) / 2).toFixed(1));
    var top = Math.max(gap, Math.round((vh - H) / 2));
    wrap.style.width = W + "px"; wrap.style.height = H + "px"; wrap.style.top = top + "px";
    document.documentElement.style.setProperty("--k", (W / 2 / PW).toFixed(5));
    var under = document.querySelector("#under .block"); under.style.left = "0"; under.style.right = "0";
    var eL = document.querySelector("#under .edgeL"), eR = document.querySelector("#under .edgeR");
    eL.style.left = "-5px"; eR.style.right = "-5px";
    var gapB = vh - top - H;
    ui.style.top = "auto"; ui.style.bottom = Math.max(8, Math.round(gapB / 2)) + "px";
    hint.style.top = "auto"; hint.style.bottom = Math.max(2, Math.round(gapB / 2) - 26) + "px";
  }

  /* ---------------------------------------------------------------- build the page list */
  function fitNames() {
    var els = document.querySelectorAll(".tname[data-fit]");
    for (var i = 0; i < els.length; i++) {
      var el = els[i], max = +el.getAttribute("data-fit"), fs = parseFloat(el.style.fontSize) || 200;
      el.style.display = "inline-block";
      while (el.offsetWidth > max && fs > 60) { fs -= 2; el.style.fontSize = fs + "px"; }
    }
  }
  function addFurniture(p, side) {
    p.classList.add(side);
    var g = document.createElement("div"); g.className = "gut"; p.appendChild(g);
    var e = document.createElement("div"); e.className = "edge"; p.appendChild(e);
    p.setAttribute("data-density", "soft");
  }
  function splitPages() {
    var kids = Array.prototype.slice.call(book.children);
    kids.forEach(function (el) {
      if (el.classList.contains("spread")) {
        var sp = el.querySelector(".sp");
        ["L", "R"].forEach(function (side) {
          var p = document.createElement("div"); p.className = "page"; p.setAttribute("data-label", el.getAttribute("data-label"));
          var pc = document.createElement("div"); pc.className = "pc";
          pc.appendChild(side === "L" ? sp : sp.cloneNode(true)); p.appendChild(pc); pages.push(p);
        });
        el.parentNode.removeChild(el);
      } else if (el.classList.contains("page")) {
        var pg = el.querySelector(".pg"), pc = document.createElement("div"); pc.className = "pc";
        el.insertBefore(pc, pg); pc.appendChild(pg); pages.push(el); el.parentNode.removeChild(el);
      }
    });
    pages.forEach(function (p, i) { addFurniture(p, i % 2 === 0 ? "L" : "R"); book.appendChild(p); });
  }

  /* figure callouts: data-l = [[anchorX%, anchorY%, number, text], ...]; a numbered brass marker on the figure
     and the same number in the legend under it */
  function leaders() {
    var ns = "http://www.w3.org/2000/svg";
    var figs = document.querySelectorAll(".lf[data-l]");
    for (var f = 0; f < figs.length; f++) {
      var fig = figs[f], img = fig.querySelector("img"), W = img.clientWidth, H = img.clientHeight;
      var legend = fig.parentNode.querySelector(".legend");
      var sv = document.createElementNS(ns, "svg"); sv.setAttribute("width", W); sv.setAttribute("height", H); fig.appendChild(sv);
      JSON.parse(fig.getAttribute("data-l")).forEach(function (d) {
        var X = d[0] / 100 * W, Y = d[1] / 100 * H;
        [[19, "rgba(245,248,252,.55)", "#A8874A", 1.1], [13, "#A8874A", "none", 0]].forEach(function (c) {
          var ci = document.createElementNS(ns, "circle"); ci.setAttribute("cx", X); ci.setAttribute("cy", Y); ci.setAttribute("r", c[0]);
          ci.setAttribute("fill", c[1]); ci.setAttribute("stroke", c[2]); ci.setAttribute("stroke-width", c[3]); sv.appendChild(ci);
        });
        var tx = document.createElementNS(ns, "text"); tx.setAttribute("x", X); tx.setAttribute("y", Y + 5); tx.setAttribute("text-anchor", "middle");
        tx.setAttribute("font-family", "Switzer, sans-serif"); tx.setAttribute("font-weight", "600"); tx.setAttribute("font-size", "14"); tx.setAttribute("fill", "#fff");
        tx.textContent = d[2]; sv.appendChild(tx);
        if (legend) { var it = document.createElement("div"); it.innerHTML = "<b>" + d[2] + "</b>" + d[3]; legend.appendChild(it); }
      });
    }
  }

  /* ---------------------------------------------------------------- controls */
  function spreadCount() { return Math.ceil(pages.length / 2); }
  function current() { return pf ? pf.getCurrentPageIndex() : 0; }
  function updateUi(idx) {
    if (idx === undefined) idx = current();
    var s = Math.floor(idx / 2) + 1, n = spreadCount();
    var label = pages[Math.min(idx + 1, pages.length - 1)].getAttribute("data-label") || "";
    ind.innerHTML = "<b>" + (s < 10 ? "0" : "") + s + "</b>of " + n + " &nbsp;.&nbsp; <span>" + label + "</span>";
    btnPrev.disabled = s <= 1; btnNext.disabled = s >= n; btnHome.disabled = s <= 1;
    hint.classList.toggle("off", s > 1);
  }
  var hideT = null;
  function showBar() { ui.classList.remove("hid"); clearTimeout(hideT); hideT = setTimeout(function () { ui.classList.add("hid"); }, 4000); }
  function touched() { lastTouch = Date.now(); showBar(); }
  document.addEventListener("touchstart", function () { showBar(); }, { passive: true });
  document.addEventListener("mousemove", function () { showBar(); });
  function goNext() { touched(); if (pf) pf.flipNext("bottom"); }
  function goPrev() { touched(); if (pf) pf.flipPrev("bottom"); }
  function goHome() {
    touched(); if (!pf || current() === 0) return;
    if (current() <= 2) { pf.flipPrev("bottom"); return; }
    pf.flip(0, "bottom");
  }
  function idleReset() {
    if (!pf || resetting || current() === 0) return;
    resetting = true; fade.classList.add("on");
    setTimeout(function () { pf.turnToPage(0); updateUi(0); fade.classList.remove("on"); resetting = false; }, 500);
  }

  /* full screen: standard API, or the webkit one on iPad Safari */
  function fsElement() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
  function fsSupported() {
    var d = document.documentElement;
    return !!(d.requestFullscreen || d.webkitRequestFullscreen) && (document.fullscreenEnabled !== false || document.webkitFullscreenEnabled);
  }
  function standalone() {
    return window.navigator.standalone === true || (window.matchMedia && (matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: fullscreen)").matches));
  }
  function updateFs() {
    var hide = !!fsElement() || standalone() || !fsSupported();
    btnFs.classList.toggle("hide", hide); fsSep.style.display = hide ? "none" : "";
  }
  function goFs() {
    touched(); var d = document.documentElement;
    try {
      if (d.requestFullscreen) { var r = d.requestFullscreen({ navigationUI: "hide" }); if (r && r.catch) r.catch(function () { if (d.webkitRequestFullscreen) d.webkitRequestFullscreen(); }); }
      else if (d.webkitRequestFullscreen) d.webkitRequestFullscreen();
    } catch (e) { if (d.webkitRequestFullscreen) d.webkitRequestFullscreen(); }
  }

  function bind() {
    btnNext.addEventListener("click", goNext); btnPrev.addEventListener("click", goPrev);
    btnHome.addEventListener("click", goHome); btnFs.addEventListener("click", goFs);
    document.addEventListener("fullscreenchange", function () { updateFs(); setTimeout(layout, 60); });
    document.addEventListener("webkitfullscreenchange", function () { updateFs(); setTimeout(layout, 60); });
    ["pointerdown", "touchstart", "mousedown", "keydown", "wheel"].forEach(function (ev) { window.addEventListener(ev, touched, { passive: true }); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") { e.preventDefault(); goNext(); }
      else if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); goPrev(); }
      else if (e.key === "Home") goHome();
    });
    // a quick tap on a page turns it (the library itself only reacts to touches held longer than 250 ms)
    var bx = null, by = 0, bt = 0;
    book.addEventListener("touchstart", function (e) {
      if (e.touches.length !== 1) { bx = null; return; } bx = e.touches[0].clientX; by = e.touches[0].clientY; bt = Date.now();
    }, { passive: true });
    book.addEventListener("touchend", function (e) {
      if (bx === null || !pf) return; var t = e.changedTouches[0], d = Math.abs(t.clientX - bx) + Math.abs(t.clientY - by), dt = Date.now() - bt; bx = null;
      if (d < 14 && dt < 240 && pf.getState() === "read") { var r = book.getBoundingClientRect(); if (t.clientX > r.left + r.width / 2) goNext(); else goPrev(); }
    }, { passive: true });
    // swipe anywhere on the table around the book (the book itself handles its own drags and swipes)
    var sx = null, sy = 0, st = 0;
    stage.addEventListener("touchstart", function (e) {
      if (book.contains(e.target) || bar.contains(e.target) || e.touches.length !== 1) { sx = null; return; }
      sx = e.touches[0].clientX; sy = e.touches[0].clientY; st = Date.now();
    }, { passive: true });
    stage.addEventListener("touchend", function (e) {
      if (sx === null) return; var t = e.changedTouches[0], dx = t.clientX - sx, dy = Math.abs(t.clientY - sy); sx = null;
      if (Math.abs(dx) > 40 && dy < Math.abs(dx) && Date.now() - st < 800) { dx < 0 ? goNext() : goPrev(); }
    }, { passive: true });
    document.addEventListener("gesturestart", function (e) { e.preventDefault(); });
    document.addEventListener("dblclick", function (e) { e.preventDefault(); });
    window.addEventListener("resize", layout);
    window.addEventListener("orientationchange", function () { setTimeout(function () { layout(); if (pf) pf.update(); }, 300); });
    setInterval(function () { if (Date.now() - lastTouch > IDLE_MS) { idleReset(); lastTouch = Date.now(); } }, 3000);
  }

  function whenReady(cb) {
    var fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    var imgs = Array.prototype.slice.call(document.images);
    var imgsReady = Promise.all(imgs.map(function (im) {
      var p = im.complete ? Promise.resolve() : new Promise(function (r) { im.addEventListener("load", r); im.addEventListener("error", r); });
      return p.then(function () { return im.decode ? im.decode().catch(function () {}) : null; });
    }));
    var both = Promise.all([fontsReady, imgsReady]);
    var timeout = new Promise(function (r) { setTimeout(r, 8000); });
    Promise.race([both, timeout]).then(cb);
  }

  function start() {
    layout();
    fitNames();
    splitPages();
    leaders();
    pf = new St.PageFlip(book, {
      width: PW, height: PH, size: "stretch", minWidth: 100, maxWidth: 4000, minHeight: 100, maxHeight: 4000,
      showCover: false, usePortrait: false, autoSize: true, drawShadow: true, maxShadowOpacity: 0.6,
      flippingTime: 900, mobileScrollSupport: false, swipeDistance: 24, showPageCorners: true,
      disableFlipByClick: false, clickEventForward: false, useMouseEvents: true, startPage: 0, startZIndex: 2
    });
    pf.loadFromHTML(pages);
    pf.on("flip", function (e) { touched(); updateUi(e.data); });
    pf.on("changeState", function () { touched(); });
    bind(); updateUi(0); updateFs(); showBar();
    window.KQABOOK = { pf: pf, pages: pages, layout: layout, idleReset: idleReset };
    var ld = document.getElementById("loading"); ld.classList.add("gone");
    setTimeout(function () { if (ld.parentNode) ld.parentNode.removeChild(ld); }, 900);
  }

  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js").catch(function () {}); });
    /* when a new version of the book has been cached, show it straight away (once) */
    var hadCtl = !!navigator.serviceWorker.controller, reloaded = false;
    navigator.serviceWorker.addEventListener("controllerchange", function () {
      if (hadCtl && !reloaded) { reloaded = true; location.reload(); }
    });
    window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(function (r) { r.update(); }).catch(function () {}); });
  }
  layout();
  whenReady(start);
})();
