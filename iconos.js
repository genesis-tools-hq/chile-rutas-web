/* Chile Rutas — íconos de línea propios (24×24, trazo) que reemplazan los emojis en la interfaz.
   CR.icono(nombre | emoji, tam) -> <svg>;  CR.iconoHTML(nombre, tam) -> texto SVG (para marcadores del mapa).
   Los elementos con data-ico="nombre" se rellenan solos al cargar. Si un nombre no existe, se devuelve null. */
(function () {
  "use strict";
  var CR = window.CR = window.CR || {};
  var P = {
    inicio: "M3.5 10.5 12 4l8.5 6.5M5.5 9v10.5h4.5v-6h4v6h4.5V9",
    mapa: "M9 4.5 3.5 6.5v13l5.5-2 6 2 5.5-2v-13l-5.5 2-6-2zM9 4.5v13M15 6.5v13",
    explorar: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15.8 8.2l-2.1 5.5-5.5 2.1 2.1-5.5 5.5-2.1z",
    ruta: "M6 19.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 8.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 17.5h7.5a3 3 0 0 0 0-6h-7a3 3 0 0 1 0-6H16",
    descuentos: "M3.5 12.6V4.5h8.1l8.9 8.9-8.1 8.1-8.9-8.9zM8.2 9.2h.01",
    buscar: "M10.5 17.5a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20.5 20.5l-5-5",
    cerca: "M12 21s-6.5-5.8-6.5-11a6.5 6.5 0 0 1 13 0c0 5.2-6.5 11-6.5 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
    viaje: "M4 7.5h16v11H4zM4 11h16M8 7.5V5.5h8v2M7.5 15h3",
    destinos: "M12 3.5l2.6 5.3 5.9.9-4.2 4.1 1 5.8-5.3-2.8-5.3 2.8 1-5.8-4.2-4.1 5.9-.9z",
    naturaleza: "M2.5 19.5 9 8.5l3.5 5.5 2.5-3.5 6.5 9zM9 8.5l1.8 2.9",
    pesca: "M3 12c3-4.5 8.5-5.5 13 0-4.5 5.5-10 4.5-13 0zM16 12l4.5-3.5v7zM8.5 11.2h.01",
    camping: "M3 20 12 5l9 15zM12 5v15M9 20l3-5 3 5M2 20h20",
    trekking: "M13.5 5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM10 21l2-6.5 2.5 2V21M12 14.5l.5-5.5 3 2.5h3M12.5 9 9 10.5 8 14M17 7v14",
    alojamiento: "M3 18.5v-11M3 14.5h18v4M21 14.5v-3a2.5 2.5 0 0 0-2.5-2.5H11v5.5M7 12a1.8 1.8 0 1 0 0-3.6A1.8 1.8 0 0 0 7 12z",
    hoteles: "M4.5 21V4h10v17M14.5 9h5v12M3 21h18M7.5 7.5h1M11 7.5h1M7.5 11h1M11 11h1M7.5 14.5h1M11 14.5h1M8.5 21v-3h2.5v3",
    cabanas: "M3 11 12 4l9 7M5 9.5V20h14V9.5M10 20v-5.5h4V20",
    hostales: "M3 18.5v-11M3 14.5h18v4M21 14.5v-3a2.5 2.5 0 0 0-2.5-2.5H11v5.5M7 12a1.8 1.8 0 1 0 0-3.6A1.8 1.8 0 0 0 7 12z",
    refugios: "M2.5 20 12 4.5 21.5 20zM9.5 20v-4.5h5V20",
    comida: "M6 3v7.5a2 2 0 0 0 2 2V21M10 3v7.5a2 2 0 0 1-2 2M8 3v5.5M17 21V3c-2.2 1.2-3 3.6-3 6.5v4h3",
    bencineras: "M5 20.5V5a1.5 1.5 0 0 1 1.5-1.5h6A1.5 1.5 0 0 1 14 5v15.5M3.5 20.5h12M5 10.5h9M14 8.5l3.5 3v6.2a1.3 1.3 0 0 0 2.6 0V9l-2.6-3",
    servicios: "M5 8h14l-1 12.5H6zM9 8V6.5a3 3 0 0 1 6 0V8",
    tiendas: "M5 8h14l-1 12.5H6zM9 8V6.5a3 3 0 0 1 6 0V8",
    patrimonio: "M3 9.5 12 4l9 5.5zM5 9.5v8.5M9.5 9.5v8.5M14.5 9.5v8.5M19 9.5v8.5M3 20.5h18",
    cascada: "M12 3.5S6 10.1 6 14a6 6 0 0 0 12 0c0-3.9-6-10.5-6-10.5zM9.5 14.5a2.5 2.5 0 0 0 2.5 2.5",
    termas: "M8 12c-1.5-2 1.5-3.5 0-5.5M12 12c-1.5-2 1.5-3.5 0-5.5M16 12c-1.5-2 1.5-3.5 0-5.5M3.5 15.5c2.8 2.6 14.2 2.6 17 0M5 19.5h14",
    volcan: "M2.5 20 9 9.5h6L21.5 20zM9 9.5l1.5 2 1.5-1.5 1.5 1.5 1.5-2M12 6.5V3M9 5 7.5 3.5M15 5l1.5-1.5",
    mirador: "M5 14a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 14a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8 11h8M12 14v7M9 21h6",
    playa: "M2.5 15c2.4 1.6 4.8 1.6 7.2 0s4.8-1.6 7.2 0 3.6 1.2 4.6.6M2.5 19.5c2.4 1.6 4.8 1.6 7.2 0s4.8-1.6 7.2 0 3.6 1.2 4.6.6M15.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z",
    parque: "M12 3 6.5 11h3L5 17h14l-4.5-6h3zM12 17v4",
    lago: "M2.5 17c2.4 1.6 4.8 1.6 7.2 0s4.8-1.6 7.2 0 3.6 1.2 4.6.6M6 13.5l4-6 3 4 2-2.5 3.5 4.5",
    esqui: "M2.5 19 9 8.5l3 4.5 2-3 7.5 9M4 21.5l16-6M15.5 5.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z",
    zoo: "M7 9.5a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6zM17 9.5a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6zM10.2 6a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2zM13.8 6a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2zM12 11c-3 0-5.5 3.5-5.5 6.2 0 2 1.8 2.8 3.2 2.3 1.5-.5 3.1-.5 4.6 0 1.4.5 3.2-.3 3.2-2.3C17.5 14.5 15 11 12 11z",
    pase: "M7.5 15.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM11.5 11.5H21M18 11.5v3M15 11.5v2.5",
    estrella: "M12 3.5l2.6 5.3 5.9.9-4.2 4.1 1 5.8-5.3-2.8-5.3 2.8 1-5.8-4.2-4.1 5.9-.9z",
    flecha: "M5 12h14M13 6l6 6-6 6",
    candado: "M6 11h12v9.5H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
    lista: "M8.5 6.5H20M8.5 12H20M8.5 17.5H20M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01",
    compartir: "M12 3.5v11M8 7.5l4-4 4 4M6.5 11H5.5v9.5h13V11h-1",
    agregar: "M4.5 4.5h15v15h-15zM12 8.5v7M8.5 12h7",
    instalar: "M12 3.5v11M7.5 10l4.5 4.5 4.5-4.5M4.5 16.5v3h15v-3",
    menu: "M11 6a1 1 0 1 0 2 0 1 1 0 1 0-2 0M11 12a1 1 0 1 0 2 0 1 1 0 1 0-2 0M11 18a1 1 0 1 0 2 0 1 1 0 1 0-2 0",
    telefono: "M7.5 3h9a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM10.5 18h3",
    whatsapp:"M4.5 19.5l1.2-3.6A8 8 0 1 1 8.6 18.6zM9 9.5c0 3 2.5 5.5 5.5 5.5l1.2-1.3-1.9-1-1 .8a4 4 0 0 1-2.3-2.3l.8-1-1-1.9z"
  };
  P.lagos = P.lago; P.montana = P.esqui; P.parques = P.parque; P.familia = P.zoo; // claves de categorías de Explorar
  // Emojis usados en los módulos -> ícono de línea equivalente.
  var EMOJI = { "🏠": "inicio", "🗺️": "mapa", "🗂️": "explorar", "🧭": "ruta", "🏷️": "descuentos", "🔍": "buscar", "📍": "cerca", "💰": "viaje",
    "★": "destinos", "🎣": "pesca", "⛺": "camping", "🥾": "trekking", "🛏️": "alojamiento", "🍽️": "comida", "⛽": "bencineras", "🛍️": "servicios",
    "🏨": "hoteles", "🏡": "cabanas", "🌋": "volcan", "🏛️": "patrimonio", "🏔️": "refugios", "💦": "cascada", "♨️": "termas", "🔭": "mirador",
    "🌊": "playa", "🌲": "parque" };
  var NS = "http://www.w3.org/2000/svg";
  function nombreDe(x) { return P[x] ? x : EMOJI[x] || null; }
  CR.icono = function (x, tam) {
    var n = nombreDe(x);
    if (!n) return null;
    var s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("width", tam || 22); s.setAttribute("height", tam || 22);
    s.setAttribute("aria-hidden", "true"); s.setAttribute("class", "ico-svg ico-" + n);
    var p = document.createElementNS(NS, "path");
    p.setAttribute("d", P[n]); p.setAttribute("fill", "none"); p.setAttribute("stroke", "currentColor");
    p.setAttribute("stroke-width", "1.7"); p.setAttribute("stroke-linecap", "round"); p.setAttribute("stroke-linejoin", "round");
    s.appendChild(p);
    return s;
  };
  // Nodo listo para insertar: el ícono si existe, si no el texto original.
  CR.iconoNodo = function (x, tam) { return CR.icono(x, tam) || document.createTextNode(x || ""); };
  CR.iconoHTML = function (x, tam) {
    var n = nombreDe(x);
    if (!n) return x || "";
    return '<svg viewBox="0 0 24 24" width="' + (tam || 16) + '" height="' + (tam || 16) + '" aria-hidden="true"><path d="' + P[n] +
      '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  };
  function rellenar(raiz) {
    (raiz || document).querySelectorAll("[data-ico]").forEach(function (e) {
      if (e.firstChild && e.firstChild.nodeName.toLowerCase() === "svg") return;
      var s = CR.icono(e.getAttribute("data-ico"), Number(e.getAttribute("data-tam")) || 22);
      if (s) { e.textContent = ""; e.appendChild(s); }
    });
  }
  CR.rellenarIconos = rellenar;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { rellenar(); });
  else rellenar();
})();
