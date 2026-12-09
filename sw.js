/* Offline cache for the Kala Quantum AI digital book (version 61d04fcb55). Written by _build/make_sw.py. */
var CACHE = "kqa-book-61d04fcb55";
var FILES = ["./", "css/book.css", "fonts/Switzer-Light.woff2", "fonts/Switzer-Medium.woff2", "fonts/Switzer-Regular.woff2", "fonts/Switzer-Semibold.woff2", "fonts/Zodiak-Bold.woff2", "fonts/Zodiak-Light.woff2", "fonts/Zodiak-Regular.woff2", "img/arcs.svg", "img/band.webp", "img/careersflow.webp", "img/careershero.webp", "img/circuit.svg", "img/count.webp", "img/dotgrid.svg", "img/emblem-bio.svg", "img/emblem-defence.svg", "img/emblem-mfg.svg", "img/emblem-power.svg", "img/grain.webp", "img/growxhero.webp", "img/growxplan.webp", "img/hero.webp", "img/icon-180.png", "img/icon-192.png", "img/icon-512.png", "img/isogrid.svg", "img/kqa-lockup.svg", "img/mark-brass.svg", "img/mark-green.svg", "img/pulse.webp", "img/recallask.webp", "img/recallhero.webp", "img/report.webp", "img/rosette.webp", "img/see.webp", "img/sptitle.webp", "img/think.webp", "img/vaaniflow.webp", "img/vaanihero.webp", "img/wsany.webp", "index.html", "js/book.js", "js/page-flip.browser.js", "manifest.webmanifest"];
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES.map(function (f) { return new Request(f, { cache: "reload" }); })); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET") return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(function (r) {
    return r || fetch(e.request).then(function (res) {
      var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, copy); }); return res;
    });
  }));
});
