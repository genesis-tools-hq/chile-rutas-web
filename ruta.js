/* Chile Rutas — parte 3/5: Mi ruta.
   Paradas guardadas solo en este dispositivo. Orden por cercanía (vecino más cercano), ruta en el mapa, bencineras y
   campings a menos de 15 km de cada parada, calendario .ics, hoja para imprimir y enlace a Google Maps (sin API ni datos
   de Google). Sin Pase funciona en la región gratis; fuera de ella invita a desbloquear. */
(function () {
  "use strict";
  var CR = window.CR = window.CR || {};
  CR.modulos = CR.modulos || [];
  var CLAVE = "cr_ruta", MAX = 25, RADIO_KM = 15;

  function leer() { try { var r = JSON.parse(localStorage.getItem(CLAVE) || "null"); return r && Array.isArray(r.paradas) ? r : { paradas: [] }; } catch (e) { return { paradas: [] }; } }
  function guardar(r) { try { localStorage.setItem(CLAVE, JSON.stringify(r)); } catch (e) {} document.dispatchEvent(new CustomEvent("cr:ruta")); }
  function km(a, b) { return CR.util.distanciaKm(a.lat, a.lon, b.lat, b.lon); }

  // ---------- lógica pura (probada por ejecutar.py) ----------
  function vecinoMasCercano(paradas, origen) {
    var resto = paradas.slice(), out = [], actual = origen || null;
    if (!actual && resto.length) { actual = resto.shift(); out.push(actual); }
    while (resto.length) {
      var mejor = 0, dMejor = Infinity;
      for (var i = 0; i < resto.length; i++) { var d = km(actual, resto[i]); if (d < dMejor) { dMejor = d; mejor = i; } }
      actual = resto.splice(mejor, 1)[0];
      out.push(actual);
    }
    return out;
  }
  function largoKm(paradas) { var t = 0; for (var i = 1; i < paradas.length; i++) t += km(paradas[i - 1], paradas[i]); return t; }

  function escICS(s) { return String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n"); }
  function plegar(linea) { // RFC 5545: líneas de máx. 75 octetos, continuación con un espacio
    var out = [], bytes = new TextEncoder().encode(linea);
    if (bytes.length <= 75) return linea;
    var actual = "", n = 0;
    for (var i = 0; i < linea.length; i++) {
      var c = linea[i], b = new TextEncoder().encode(c).length;
      if (n + b > (out.length ? 74 : 75)) { out.push(actual); actual = ""; n = 0; }
      actual += c; n += b;
    }
    out.push(actual);
    return out.join("\r\n ");
  }
  function fechaICS(d) { return d.getFullYear() + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0"); }
  function generarICS(paradas, inicio, unDiaPorParada) {
    var base = inicio ? new Date(inicio + "T12:00:00") : new Date();
    var ahora = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
    var l = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Chile Rutas//Mi ruta//ES", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:Mi ruta Chile Rutas"];
    paradas.forEach(function (p, i) {
      var d = new Date(base); d.setDate(d.getDate() + (unDiaPorParada ? i : 0));
      var fin = new Date(d); fin.setDate(fin.getDate() + 1);
      l.push("BEGIN:VEVENT",
        "UID:" + escICS(String(p.id).replace(/[^\w.-]/g, "_")) + "-" + i + "@chilerutas.app",
        "DTSTAMP:" + ahora,
        "DTSTART;VALUE=DATE:" + fechaICS(d),
        "DTEND;VALUE=DATE:" + fechaICS(fin),
        "SUMMARY:" + escICS((i + 1) + ". " + (p.nombre || "Parada")),
        "LOCATION:" + escICS(p.lat.toFixed(6) + ", " + p.lon.toFixed(6)),
        "GEO:" + p.lat.toFixed(6) + ";" + p.lon.toFixed(6),
        "DESCRIPTION:" + escICS("Parada " + (i + 1) + " de " + paradas.length + " en Mi ruta de Chile Rutas.\nCómo llegar: https://www.google.com/maps/dir/?api=1&destination=" + CR.destinoLlegar(p)),
        "END:VEVENT");
    });
    l.push("END:VCALENDAR");
    return l.map(plegar).join("\r\n") + "\r\n";
  }
  function enlaceGoogle(paradas) {
    if (!paradas.length) return null;
    var f = function (p) { return p.llegar ? p.llegar : p.lat.toFixed(6) + "," + p.lon.toFixed(6); };
    var u = "https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=" + encodeURIComponent(f(paradas[paradas.length - 1]));
    if (paradas.length > 1) u += "&origin=" + encodeURIComponent(f(paradas[0]));
    var medio = paradas.slice(1, -1).slice(0, 9);
    if (medio.length) u += "&waypoints=" + encodeURIComponent(medio.map(f).join("|"));
    return u;
  }

  // ---------- operaciones ----------
  function regionLibre(slug) { return CR.desbloqueada ? CR.desbloqueada(slug) : true; }
  function toast(msg) {
    var t = document.getElementById("cr-toast");
    if (!t) { t = document.createElement("div"); t.id = "cr-toast"; t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.hidden = true; }, 2600);
  }
  CR.toast = CR.toast || toast;

  function agregar(p, capa) {
    var region = p._region || p.region_slug;
    if (region && !regionLibre(region)) { CR.avisoPase(); return false; }
    var r = leer();
    if (r.paradas.some(function (x) { return x.id === p._id; })) { CR.toast("«" + (p.nombre || "Parada") + "» ya está en tu ruta."); return false; }
    if (r.paradas.length >= MAX) { CR.toast("Tu ruta ya tiene " + MAX + " paradas."); return false; }
    r.paradas.push({ id: p._id, nombre: p.nombre || (capa && capa.nombre) || "Parada", capa: p._capa || (capa && capa.clave), region: region, lat: p.lat, lon: p.lon, tipo: p.tipo || "", llegar: p.llegar || undefined });
    guardar(r);
    CR.toast("Agregado a Mi ruta (" + r.paradas.length + (r.paradas.length === 1 ? " parada)" : " paradas)"));
    return true;
  }
  function quitar(id) { var r = leer(); r.paradas = r.paradas.filter(function (x) { return x.id !== id; }); guardar(r); }
  function mover(i, delta) {
    var r = leer(), j = i + delta;
    if (j < 0 || j >= r.paradas.length) return;
    var x = r.paradas[i]; r.paradas[i] = r.paradas[j]; r.paradas[j] = x; guardar(r);
  }
  function ordenar(origen) { var r = leer(); r.paradas = vecinoMasCercano(r.paradas, origen); guardar(r); }

  function cercanos(parada, clave, n) {
    var out = [];
    Object.keys(CR.datos).forEach(function (s) {
      (CR.datos[s][clave] || []).forEach(function (q) {
        if (typeof q.lat !== "number") return;
        var d = km(parada, q);
        if (d <= RADIO_KM) out.push({ q: q, d: d });
      });
    });
    return out.sort(function (a, b) { return a.d - b.d; }).slice(0, n || 2);
  }

  // ---------- mapa ----------
  var capaRuta = null;
  function mostrarEnMapa() {
    var r = leer();
    if (!r.paradas.length) return;
    location.hash = "#mapa";
    setTimeout(function () {
      if (!CR.mapa) return;
      if (capaRuta) CR.mapa.removeLayer(capaRuta);
      capaRuta = L.layerGroup();
      var puntos = r.paradas.map(function (p) { return [p.lat, p.lon]; });
      L.polyline(puntos, { color: "#E39A2D", weight: 4, opacity: .9, dashArray: "8 8" }).addTo(capaRuta);
      r.paradas.forEach(function (p, i) {
        L.marker([p.lat, p.lon], { icon: L.divIcon({ className: "", iconSize: [28, 28], html: '<div class="num-ruta">' + (i + 1) + "</div>" }), title: p.nombre, zIndexOffset: 1000 })
          .bindPopup(function () { var d = document.createElement("div"); d.className = "ficha"; var h = document.createElement("h3"); h.textContent = (i + 1) + ". " + p.nombre; d.appendChild(h); return d; })
          .addTo(capaRuta);
      });
      capaRuta.addTo(CR.mapa);
      CR.mapa.fitBounds(L.latLngBounds(puntos).pad(0.15), { maxZoom: 13 });
    }, 200);
  }

  // ---------- vista ----------
  var cargando = {};
  function asegurarRegiones(paradas) {
    var faltan = [];
    paradas.forEach(function (p) {
      if (p.region && !CR.datos[p.region] && !cargando[p.region] && regionLibre(p.region)) { cargando[p.region] = true; faltan.push(p.region); }
    });
    if (!faltan.length) return;
    // Carga sin mover la vista del usuario.
    Promise.all(faltan.map(function (s) { return (CR.cargarDatos || CR.cargarRegion)(s).catch(function () {}); })).then(function () {
      if (location.hash === "#ruta") pintar(document.getElementById("contenido-ruta"));
    });
  }

  function pintar(cont) {
    var el = CR.util.el, r = leer(), ps = r.paradas;
    cont.textContent = "";
    if (!ps.length) {
      cont.appendChild(el("div", { clase: "tarjeta vacia" }, [
        el("p", { clase: "grande", texto: "🧭" }),
        el("p", {}, [el("b", { texto: "Arma tu ruta." }), " Abre un lugar en el mapa o en el buscador y toca «+ Mi ruta». Aquí verás el orden, las distancias y, cerca de cada parada, dónde cargar bencina, acampar, dormir y comer."]),
        el("a", { clase: "boton primario", href: "#mapa", texto: "Ir al mapa" })
      ]));
      if (!(CR.acceso && CR.acceso.tienePase && CR.acceso.tienePase())) cont.appendChild(el("p", { clase: "nota centro", texto: "Sin Pase, Mi ruta funciona en Los Ríos. Con el Pase, en todo Chile." }));
      return;
    }
    asegurarRegiones(ps);
    var total = largoKm(ps);
    cont.appendChild(el("p", { clase: "resumen-ruta" }, [el("b", { texto: ps.length + (ps.length === 1 ? " parada" : " paradas") }), ps.length > 1 ? " · " + CR.util.fmtKm(total) + " en línea recta (por camino es más)" : ""]));

    var acciones = el("div", { clase: "acciones-ruta no-imprimir" }, [
      el("button", { clase: "boton primario", type: "button", texto: "🗺️ Ver en el mapa", onclick: mostrarEnMapa }),
      el("a", { clase: "boton secundario", href: enlaceGoogle(ps), target: "_blank", rel: "noopener", texto: "Abrir en Google Maps" }),
      ps.length > 2 ? el("button", { clase: "boton secundario", type: "button", texto: "Ordenar por cercanía", onclick: function () { ordenar(null); CR.toast("Ordenada desde la primera parada."); } }) : null,
      ps.length > 1 ? el("button", { clase: "boton secundario", type: "button", texto: "Ordenar desde mi ubicación", onclick: function () {
        if (!("geolocation" in navigator)) { CR.toast("Este navegador no entrega ubicación."); return; }
        navigator.geolocation.getCurrentPosition(function (pos) { ordenar({ lat: pos.coords.latitude, lon: pos.coords.longitude }); CR.toast("Ordenada desde donde estás. Tu ubicación no se guardó."); },
          function () { CR.toast("No pudimos obtener tu ubicación."); }, { timeout: 12000, maximumAge: 300000 });
      } }) : null
    ].filter(Boolean));
    cont.appendChild(acciones);
    if (ps.length > 11) cont.appendChild(el("p", { clase: "nota", texto: "Google Maps abre hasta 10 paradas intermedias: las demás quedan fuera del enlace." }));

    var ol = el("ol", { clase: "lista-ruta" });
    ps.forEach(function (p, i) {
      var reg = CR.region(p.region);
      var info = el("div", { clase: "cerca-parada" });
      [["bencineras", "⛽"], ["camping", "⛺"], ["alojamiento", "🛏️"], ["comida", "🍽️"]].forEach(function (c) {
        if (!CR.datos[p.region]) return;
        var cs = cercanos(p, c[0], 2);
        info.appendChild(el("p", { texto: c[1] + " " + (cs.length ? cs.map(function (x) { return (x.q.nombre || CR.util.etiquetaTipo(x.q.tipo)) + " (" + CR.util.fmtKm(x.d) + ")"; }).join(" · ") : "Ninguno a menos de " + RADIO_KM + " km en nuestros datos") }));
      });
      if (!CR.datos[p.region]) info.appendChild(el("p", { clase: "nota", texto: regionLibre(p.region) ? "Cargando lo cercano…" : "🔒 Lo cercano se ve con el Pase." }));
      var tramo = i > 0 ? el("span", { clase: "tramo", texto: "+" + CR.util.fmtKm(km(ps[i - 1], p)) }) : null;
      ol.appendChild(el("li", { clase: "parada" }, [
        el("div", { clase: "cabeza-parada" }, [
          el("span", { clase: "num-ruta", texto: String(i + 1) }),
          el("span", { clase: "nombre-parada" }, [el("b", { texto: p.nombre }), el("span", { clase: "sub", texto: [CR.util.etiquetaTipo(p.tipo), reg && reg.nombre].filter(Boolean).join(" · ") })]),
          tramo
        ]),
        info,
        el("div", { clase: "mini-acciones no-imprimir" }, [
          el("button", { type: "button", clase: "boton secundario", "aria-label": "Subir " + p.nombre, texto: "↑", disabled: i === 0 ? "disabled" : null, onclick: function () { mover(i, -1); } }),
          el("button", { type: "button", clase: "boton secundario", "aria-label": "Bajar " + p.nombre, texto: "↓", disabled: i === ps.length - 1 ? "disabled" : null, onclick: function () { mover(i, 1); } }),
          el("a", { clase: "boton secundario", href: "https://www.google.com/maps/dir/?api=1&destination=" + CR.destinoLlegar(p), target: "_blank", rel: "noopener", texto: "Cómo llegar" }),
          el("button", { type: "button", clase: "boton secundario", "aria-label": "Quitar " + p.nombre, texto: "Quitar", onclick: function () { quitar(p.id); } })
        ])
      ]));
    });
    cont.appendChild(ol);

    var hoy = new Date(); hoy.setMinutes(hoy.getMinutes() - hoy.getTimezoneOffset());
    var fecha = el("input", { type: "date", id: "fecha-ruta", value: r.inicio || hoy.toISOString().slice(0, 10), "aria-label": "Fecha de inicio" });
    var porDia = el("input", { type: "checkbox", id: "dia-parada" }); porDia.checked = r.unDia !== false;
    cont.appendChild(el("div", { clase: "tarjeta no-imprimir" }, [
      el("h2", { texto: "Llévala contigo" }),
      el("div", { clase: "fila-form" }, [el("label", { "for": "fecha-ruta", texto: "Empiezo el" }), fecha]),
      el("div", { clase: "fila-form" }, [porDia, el("label", { "for": "dia-parada", texto: "Una parada por día" })]),
      el("div", { clase: "acciones-ruta" }, [
        el("button", { clase: "boton primario", type: "button", texto: "📅 Agregar al calendario", onclick: function () {
          var rr = leer(); rr.inicio = fecha.value; rr.unDia = porDia.checked; try { localStorage.setItem(CLAVE, JSON.stringify(rr)); } catch (e) {}
          var blob = new Blob([generarICS(rr.paradas, fecha.value, porDia.checked)], { type: "text/calendar;charset=utf-8" });
          var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "mi-ruta-chile-rutas.ics";
          document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
        } }),
        el("button", { clase: "boton secundario", type: "button", texto: "🖨️ Imprimir", onclick: function () { document.body.classList.add("imprimir-ruta"); window.print(); } }),
        el("button", { clase: "boton secundario", type: "button", texto: "Vaciar ruta", onclick: function () { if (confirm("¿Vaciar tu ruta? Se quitan todas las paradas.")) guardar({ paradas: [] }); } })
      ])
    ]));
    cont.appendChild(el("p", { clase: "nota centro", texto: "Tu ruta se guarda solo en este teléfono." }));
  }

  window.addEventListener("afterprint", function () { document.body.classList.remove("imprimir-ruta"); });

  CR.ruta = {
    agregar: agregar, quitar: quitar, lista: function () { return leer().paradas; }, mostrarEnMapa: mostrarEnMapa,
    _vecinoMasCercano: vecinoMasCercano, _largoKm: largoKm, _generarICS: generarICS, _enlaceGoogle: enlaceGoogle
  };

  CR.modulos.push({
    nombre: "ruta",
    iniciar: function () {
      CR.registrarVista("ruta", pintar);
      document.addEventListener("cr:ruta", function () { if (location.hash === "#ruta") pintar(document.getElementById("contenido-ruta")); });
      document.addEventListener("cr:pase", function () { if (location.hash === "#ruta") pintar(document.getElementById("contenido-ruta")); });
    }
  });
})();
