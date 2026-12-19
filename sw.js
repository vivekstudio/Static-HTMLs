/* static serves: keeps the pages working without a connection.
 *
 * Network first, so a change on the server shows on the next visit; the
 * cached copy is used only when the network fails. Same-site GET requests
 * only. Bump VERSION when the list of files changes. */
"use strict";

var VERSION = "static-htmls-v1";
var FILES = [
  "./",
  "./index.html",
  "./static-serves.js",
  "./links.json",
  "./vic-fhb-calculator.html"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(VERSION)
      .then(function (cache) {
        /* One missing file shouldn't stop the rest being cached. */
        return Promise.all(FILES.map(function (f) {
          return cache.add(new Request(f, { cache: "reload" })).catch(function () {});
        }));
      })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.filter(function (k) { return k !== VERSION; })
          .map(function (k) { return caches.delete(k); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(req)
      .then(function (res) {
        if (res && res.ok && res.type === "basic") {
          var copy = res.clone();
          caches.open(VERSION).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      })
      .catch(function () {
        return caches.match(req, { ignoreSearch: true })
          .then(function (hit) {
            if (hit || req.mode !== "navigate") return hit;
            return caches.match("./index.html");
          })
          .then(function (hit) {
            return hit || new Response("You're offline, and this page hasn't been saved for offline use yet.", {
              status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" }
            });
          });
      })
  );
});
