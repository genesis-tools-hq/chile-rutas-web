/* Chile Rutas — parte 5/5: service worker.
   - App, Leaflet, índice y región gratis: se guardan al instalar (versión fe1de37f2e).
   - Datos de regiones: se guardan cuando el usuario las abre (las pagadas, cifradas tal como vienen).
   - Teselas del mapa (OpenFreeMap y, de respaldo, OpenStreetMap): solo las que el usuario YA vio, con tope; nunca se
     descargan por adelantado (condiciones de ambos servicios). Sin conexión, las teselas no vistas quedan vacías. */
"use strict";
var VERSION = "fe1de37f2e";
var NUCLEO = "cr-nucleo-" + VERSION, DATOS = "cr-datos", TESELAS = "cr-teselas";
var ARCHIVOS = ["./", "index.html", "idioma.js", "estilos.css", "app.js", "acceso.js", "ruta.js", "fichas.js", "portada.js", "explorar.js", "explorar.css", "iconos.js", "premium.css", "instalar.js", "panoramas.js", "planificador.js", "icono-180.png", "fuentes/inter.woff2", "fuentes/fraunces.woff2", "manifest.webmanifest", "icono-192.png", "icono-512.png", "icono-maskable-512.png", "logo-chilerutas.png", "vendor/leaflet.js", "vendor/leaflet.css", "vendor/leaflet.markercluster.js", "vendor/MarkerCluster.css", "vendor/MarkerCluster.Default.css", "vendor/maplibre-gl.js", "vendor/leaflet-maplibre-gl.js", "vendor/images/layers.png", "vendor/images/layers-2x.png", "vendor/images/marker-icon.png", "vendor/images/marker-icon-2x.png", "vendor/images/marker-shadow.png", "vendor/estilo-mapa.json", "datos/cr_regiones.json", "datos/cr_llaves.json", "datos/cr_los-rios.json"];
var MAX_TESELAS = 2500;

self.addEventListener("install", function (e) {
  // cache: "reload" evita guardar copias viejas del caché HTTP justo después de publicar una versión nueva.
  e.waitUntil(caches.open(NUCLEO).then(function (c) {
    return c.addAll(ARCHIVOS.map(function (u) { return new Request(u, { cache: "reload" }); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf("cr-nucleo-") === 0 && k !== NUCLEO; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function recortar(nombre, max) {
  return caches.open(nombre).then(function (c) {
    return c.keys().then(function (ks) {
      if (ks.length <= max) return;
      return Promise.all(ks.slice(0, ks.length - max).map(function (k) { return c.delete(k); }));
    });
  });
}

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);

  if (url.hostname === "tile.openstreetmap.org" || url.hostname === "tiles.openfreemap.org") {
    e.respondWith(caches.open(TESELAS).then(function (c) {
      return c.match(req).then(function (r) {
        if (r) return r;
        return fetch(req).then(function (resp) {
          // Solo respuestas CORS completas (las opacas ocupan mucha cuota en el teléfono).
          if (resp.ok) { c.put(req, resp.clone()); recortar(TESELAS, MAX_TESELAS); }
          return resp;
        });
      });
    }));
    return;
  }
  if (url.origin !== self.location.origin) return;

  // Datos: red primero (para tener lo último) y copia local si no hay conexión.
  if (url.pathname.indexOf("/datos/") >= 0) {
    e.respondWith(fetch(req).then(function (resp) {
      if (resp.ok) { var copia = resp.clone(); caches.open(DATOS).then(function (c) { c.put(req.url.split("?")[0], copia); }); }
      return resp;
    }).catch(function () {
      return caches.match(req.url.split("?")[0], { ignoreSearch: true }).then(function (r) { return r || Response.error(); });
    }));
    return;
  }

  // App: copia local primero; navegación sin conexión vuelve a index.html.
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(function (r) {
    if (r) return r;
    return fetch(req).catch(function () {
      if (req.mode === "navigate") return caches.match("./index.html");
      return Response.error();
    });
  }));
});
