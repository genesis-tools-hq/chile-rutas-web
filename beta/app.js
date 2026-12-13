/* Chile Rutas — núcleo y mapa (parte 1/5).
   Sin cuentas, sin datos personales, sin servidor: la ubicación se usa solo en el dispositivo.
   Partes siguientes: se registran con window.CR.modulos.push({nombre, iniciar(CR)}) o CR.registrar(m).
   - Acceso (parte 2) define CR.acceso = {desbloqueada(slug) -> bool, pedirCodigo()}.
   - Vistas: CR.registrarVista(nombre, render(contenedor)) reemplaza el contenido de esa vista. */
(function () {
  "use strict";

  var CR = window.CR = window.CR || {};
  CR.modulos = CR.modulos || [];
  CR.version = "1.0.0";
  // App de Google Play (TWA): se abre con ?app=android o con referrer android-app://. Dentro de ella no se muestran
  // precios ni enlaces de compra externos (política de pagos de Google Play); solo se ingresa un código ya obtenido.
  // Se guarda en sessionStorage, no en localStorage: Chrome comparte almacenamiento entre la app y el navegador.
  CR.enPlay = (function () {
    try {
      if (/[?&]app=android(&|$)/.test(location.search) || /^android-app:\/\/cl\.chilerutas\.app/.test(document.referrer || "")) sessionStorage.setItem("cr_play", "1");
      return sessionStorage.getItem("cr_play") === "1";
    } catch (e) { return false; }
  })();
  if (CR.enPlay) document.documentElement.classList.add("en-play");
  CR.regiones = [];          // índice de cr_regiones.json
  CR.indice = null;
  CR.datos = {};             // slug -> datos de la región cargada
  CR.regionActual = null;
  CR.capas = {};             // clave -> L.markerClusterGroup
  CR.marcadores = {};        // id de punto -> marcador

  var CAPAS = [
    { clave: "destinos", nombre: "Atractivos", icono: "★", color: "--c-destinos" },
    { clave: "pesca", nombre: "Pesca", icono: "🎣", color: "--c-pesca" },
    { clave: "camping", nombre: "Camping", icono: "⛺", color: "--c-camping" },
    { clave: "trekking", nombre: "Trekking", icono: "🥾", color: "--c-trekking" },
    { clave: "alojamiento", nombre: "Alojamiento", icono: "🛏️", color: "--c-alojamiento" },
    { clave: "comida", nombre: "Restoranes", icono: "🍽️", color: "--c-comida" },
    { clave: "bencineras", nombre: "Bencineras", icono: "⛽", color: "--c-bencineras" },
    { clave: "servicios", nombre: "Tiendas de pesca y outdoor", icono: "🛍️", color: "--c-servicios" }
  ];
  CR.CAPAS = CAPAS;
  // Proveedor satelital: Esri ArcGIS Location Platform (cuenta gratuita genesis_tools_cr, licencia comercial, 2M teselas/mes;
  // pago por uso apagado: al agotarse se corta hasta el mes siguiente, no cobra). La clave NO vive en el código fuente:
  // T-0360/ejecutar.py reemplaza AAPTa5FKh7JWFApN0gtj5DiHPFA..0TyI8jsh1aB0kS0HAeIJIwk5j53noCMxSRrvRKEC9j9-WUXZSm13Swv-A5CksMdicEpL2xkm7ju49MlY0X5ruWiBXIyIpF3mTSyxIDsHbPc8kS4buwzK1MjgCYqDuZSPwm43RqVu3EaEtjd61RJGidTjnN9PMx1zu8TGDZ8gBAYLcHPQonpS-STCR9qXWL3IVpZlk8tdvdOdoa3VHaBNEgDlb0s2WefHoUq_63C3M7S1n7ISto6b3lNf9S4liMFHBQ..AT1_AUQUU2Xa con config/privado/esri.txt al armar. Sin clave, url queda vacía y el
  // botón abre Google Maps en satélite. Imagen World_Imagery (256 px) + etiquetas del servicio estático (512 px).
  // Sin copia en el teléfono (service worker no las guarda): los términos de Esri no permiten uso sin conexión.
  var SATELITE = {
    url: "https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}?token=AAPTa5FKh7JWFApN0gtj5DiHPFA..0TyI8jsh1aB0kS0HAeIJIwk5j53noCMxSRrvRKEC9j9-WUXZSm13Swv-A5CksMdicEpL2xkm7ju49MlY0X5ruWiBXIyIpF3mTSyxIDsHbPc8kS4buwzK1MjgCYqDuZSPwm43RqVu3EaEtjd61RJGidTjnN9PMx1zu8TGDZ8gBAYLcHPQonpS-STCR9qXWL3IVpZlk8tdvdOdoa3VHaBNEgDlb0s2WefHoUq_63C3M7S1n7ISto6b3lNf9S4liMFHBQ..AT1_AUQUU2Xa",
    etiquetas: "https://static-map-tiles-api.arcgis.com/arcgis/rest/services/static-basemap-tiles-service/v1/arcgis/imagery/labels/static/tile/{z}/{y}/{x}?token=AAPTa5FKh7JWFApN0gtj5DiHPFA..0TyI8jsh1aB0kS0HAeIJIwk5j53noCMxSRrvRKEC9j9-WUXZSm13Swv-A5CksMdicEpL2xkm7ju49MlY0X5ruWiBXIyIpF3mTSyxIDsHbPc8kS4buwzK1MjgCYqDuZSPwm43RqVu3EaEtjd61RJGidTjnN9PMx1zu8TGDZ8gBAYLcHPQonpS-STCR9qXWL3IVpZlk8tdvdOdoa3VHaBNEgDlb0s2WefHoUq_63C3M7S1n7ISto6b3lNf9S4liMFHBQ..AT1_AUQUU2Xa",
    etiquetasTam: 512,
    atribucion: 'Powered by <a href="https://www.esri.com" target="_blank" rel="noopener">Esri</a> · Esri, Maxar, Earthstar Geographics y la comunidad de usuarios GIS',
    maxZoom: 19, maxNativeZoom: 18
  };
  if (SATELITE.url.indexOf("__ESRI" + "_CLAVE__") !== -1) { SATELITE.url = ""; SATELITE.etiquetas = ""; }
  CR.SATELITE = SATELITE;

  var TIPOS = {
    fuel: "Bencinera", camp_site: "Camping", caravan_site: "Camping para casas rodantes", fishing: "Pesca",
    outdoor: "Tienda outdoor", sports: "Tienda deportiva", hotel: "Hotel", hostel: "Hostal", guest_house: "Hospedaje",
    motel: "Motel", chalet: "Cabañas", alpine_hut: "Refugio", wilderness_hut: "Refugio", apartment: "Departamento", restaurant: "Restaurante",
    lago: "Lago", rio: "Río", laguna: "Laguna", embalse: "Embalse", slipway: "Rampa para botes", aguas: "Aguas con pesca autorizada", fishing_shop: "Tienda de pesca", hunting: "Caza y pesca",
    cafe: "Cafetería", ice_cream: "Heladería", pastry: "Pastelería", supermarket: "Supermercado", convenience: "Almacén", hardware: "Ferretería", bicycle: "Bicicletas",
    car_repair: "Taller mecánico", tyres: "Vulcanización", information: "Información turística",
    cascada: "Cascada", volcan: "Volcán", termas: "Termas", playa: "Playa", parque_nacional: "Parque nacional",
    reserva: "Reserva natural", monumento_natural: "Monumento natural", glaciar: "Glaciar", geiser: "Géiser",
    mirador: "Mirador", faro: "Faro", fuerte: "Fuerte histórico", museo: "Museo", salar: "Salar",
    sendero: "Sendero de trekking", inicio_sendero: "Inicio de sendero",
    humedal: "Humedal", cueva: "Cueva", dunas: "Dunas", cerro: "Cerro", formacion: "Formación rocosa", centro_esqui: "Centro de esquí",
    parque_acuatico: "Parque acuático", observatorio: "Observatorio astronómico", vina: "Viña", santuario: "Santuario de la naturaleza",
    area_protegida: "Área protegida", jardin_botanico: "Jardín botánico", sitio_arqueologico: "Sitio arqueológico", castillo: "Castillo",
    ruinas: "Ruinas", naufragio: "Naufragio", mina_historica: "Mina histórica", iglesia: "Iglesia patrimonial", zoologico: "Zoológico",
    acuario: "Acuario", parque_entretenciones: "Parque de entretenciones", plaza: "Plaza", parque: "Parque", isla: "Isla",
    atractivo: "Atractivo turístico"
  };

  // ---------- utilidades ----------
  function $(id) { return document.getElementById(id); }
  function el(tag, attrs, hijos) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (attrs[k] == null) return;
      if (k === "texto") n.textContent = attrs[k];
      else if (k === "clase") n.className = attrs[k];
      else if (k.indexOf("on") === 0) n.addEventListener(k.slice(2), attrs[k]);
      else n.setAttribute(k, attrs[k]);
    });
    (hijos || []).forEach(function (h) { if (h) n.appendChild(typeof h === "string" ? document.createTextNode(h) : h); });
    return n;
  }
  function https(u) { return typeof u === "string" && /^https:\/\//i.test(u) ? u : null; }
  function sinDato(v) { return v == null || v === "" || v === "sin dato"; }
  function num(n) { return Number(n || 0).toLocaleString("es-CL"); }
  function color(capa) { return getComputedStyle(document.documentElement).getPropertyValue(capa.color).trim() || "#888"; }
  function capaDe(clave) { return CAPAS.filter(function (c) { return c.clave === clave; })[0]; }
  function etiquetaTipo(t) {
    if (!t) return "";
    if (TIPOS[t]) return TIPOS[t];
    t = String(t).replace(/_/g, " ");
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  function distanciaKm(a, b, c, d) {
    var R = 6371, r = Math.PI / 180, dl = (c - a) * r, dn = (d - b) * r;
    var x = Math.sin(dl / 2) * Math.sin(dl / 2) + Math.cos(a * r) * Math.cos(c * r) * Math.sin(dn / 2) * Math.sin(dn / 2);
    return 2 * R * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
  }
  function fmtKm(k) { return k < 1 ? Math.round(k * 1000) + " m" : (k < 10 ? k.toFixed(1).replace(".", ",") : Math.round(k)) + " km"; }
  function enlaceSatelite(p) {
    return "https://www.google.com/maps/@?api=1&map_action=map&basemap=satellite&zoom=17&center=" + p.lat + "," + p.lon;
  }
  CR.util = { el: el, https: https, distanciaKm: distanciaKm, fmtKm: fmtKm, etiquetaTipo: etiquetaTipo, enlaceSatelite: enlaceSatelite };

  function cargarJSON(ruta) {
    return fetch(ruta, { cache: "no-cache" }).then(function (r) {
      if (!r.ok) throw new Error(ruta + ": " + r.status);
      return r.json();
    });
  }

  // ---------- acceso ----------
  CR.region = function (slug) { return CR.regiones.filter(function (r) { return r.slug === slug; })[0]; };
  CR.desbloqueada = function (slug) {
    var r = CR.region(slug);
    if (!r) return false;
    if (r.gratis) return true;
    try { return !!(CR.acceso && CR.acceso.desbloqueada && CR.acceso.desbloqueada(slug)); } catch (e) { return false; }
  };

  // ---------- hoja inferior ----------
  var ultimoFoco = null;
  CR.abrirHoja = function (nodos) {
    var c = $("hoja-contenido");
    c.textContent = "";
    nodos.forEach(function (n) { c.appendChild(n); });
    ultimoFoco = document.activeElement;
    $("velo").hidden = false;
    $("hoja").hidden = false;
    $("hoja-cerrar").focus();
  };
  CR.cerrarHoja = function () {
    $("velo").hidden = true;
    $("hoja").hidden = true;
    if (ultimoFoco && ultimoFoco.focus) ultimoFoco.focus();
  };

  CR.avisoPase = function () {
    if (CR.acceso && typeof CR.acceso.pedirCodigo === "function") return CR.acceso.pedirCodigo();
    if (CR.enPlay) return CR.abrirHoja([
      el("h2", { id: "hoja-titulo", texto: "Pase Chile Rutas" }),
      el("p", { texto: "Esta región se abre con un código del Pase. Mientras tanto, Los Ríos es gratis y completo." }),
      el("button", { clase: "boton primario", type: "button", texto: "Seguir en Los Ríos", onclick: function () { CR.cerrarHoja(); CR.cargarRegion(CR.indice.region_gratis); CR.irAInicio(); } })
    ]);
    CR.abrirHoja([
      el("h2", { id: "hoja-titulo", texto: "Pase Chile Rutas" }),
      el("p", { texto: "Desbloquea las 16 regiones, Mi ruta, fichas con audio, uso sin conexión y descuentos en comercios de la red." }),
      el("p", {}, [el("b", { texto: "$2.990 al año" }), " para los primeros 500 socios fundadores. Después, $7.990 al año."]),
      el("p", { clase: "nota", texto: "La venta del Pase abre muy pronto. Mientras tanto, Los Ríos es gratis y completo." }),
      el("div", { clase: "acciones" }, [
        el("a", { clase: "boton primario", href: "https://www.instagram.com/chilerutas.cl/", target: "_blank", rel: "noopener", texto: "Avísame en @chilerutas.cl" }),
        el("button", { clase: "boton secundario", type: "button", texto: "Seguir en Los Ríos", onclick: function () { CR.cerrarHoja(); CR.cargarRegion(CR.indice.region_gratis); CR.irAInicio(); } })
      ])
    ]);
  };

  CR.vistaPrevia = function (r) {
    var cont = r.conteos || {};
    var filas = [["destinos", "atractivos"], ["alojamiento", "alojamientos"], ["comida", "restoranes"], ["camping", "campings"], ["pesca", "lugares de pesca"], ["bencineras", "bencineras"]];
    CR.abrirHoja([
      el("h2", { id: "hoja-titulo", texto: "🔒 " + r.nombre }),
      el("p", { texto: "Esto te espera en " + r.nombre + ":" }),
      el("div", { clase: "conteos" }, filas.filter(function (f) { return cont[f[0]]; }).map(function (f) {
        return el("div", {}, [el("b", { texto: num(cont[f[0]]) }), el("span", { texto: f[1] })]);
      })),
      (r.vista_previa && r.vista_previa.length) ? el("ul", { clase: "vista-previa" }, r.vista_previa.map(function (n) { return el("li", { texto: n }); })) : null,
      el("div", { clase: "acciones" }, [
        el("button", { clase: "boton primario", type: "button", texto: "Desbloquear Chile completo", onclick: CR.avisoPase }),
        el("button", { clase: "boton secundario", type: "button", texto: "Ver Los Ríos gratis", onclick: function () { CR.cerrarHoja(); CR.cargarRegion(CR.indice.region_gratis); CR.irAInicio(); } })
      ])
    ].filter(Boolean));
  };

  CR.elegirRegion = function () {
    CR.abrirHoja([
      el("h2", { id: "hoja-titulo", texto: "Elige una región" }),
      listaRegiones(function (r) { CR.cerrarHoja(); abrirRegion(r); })
    ]);
  };

  // Cambiar de región abre el INICIO de esa región (foto, imperdibles, filas); desde ahí se entra al mapa,
  // que se ajusta solo a la región elegida (pedido del 05-12).
  function abrirRegion(r) {
    if (CR.desbloqueada(r.slug)) { CR.cargarRegion(r.slug); CR.irAInicio(); }
    else CR.vistaPrevia(r);
  }
  CR.irAInicio = function () {
    if (location.hash === "#inicio" || location.hash === "") { window.scrollTo(0, 0); return; }
    location.hash = "#inicio";
  };
  CR.abrirRegion = abrirRegion;

  function listaRegiones(alElegir) {
    var ul = el("ul", { clase: "lista-regiones" });
    // Primero las abiertas (la gratis arriba), luego el resto de norte a sur.
    CR.regiones.slice().sort(function (a, b) {
      return (b.gratis ? 2 : CR.desbloqueada(b.slug) ? 1 : 0) - (a.gratis ? 2 : CR.desbloqueada(a.slug) ? 1 : 0);
    }).forEach(function (r) {
      var abierta = CR.desbloqueada(r.slug), c = r.conteos || {};
      ul.appendChild(el("li", {}, [el("button", { type: "button", onclick: function () { alElegir(r); } }, [
        el("span", {}, [
          el("span", { clase: "nombre", texto: r.nombre }),
          el("span", { clase: "detalle", texto: [[c.destinos, " atractivos"], [c.alojamiento, " alojamientos"], [c.comida, " restoranes"], [c.camping, " campings"], [c.pesca, " de pesca"]]
            .filter(function (x) { return x[0]; }).map(function (x) { return num(x[0]) + x[1]; }).join(" · ") })
        ]),
        el("span", { clase: "etiqueta " + (r.gratis ? "gratis" : abierta ? "ok" : "bloq"), texto: r.gratis ? "Gratis" : abierta ? "Abierta" : "Con Pase" })
      ])]));
    });
    return ul;
  }
  CR.pintarRegiones = function () {
    var ul = $("lista-regiones"), nueva = listaRegiones(abrirRegion);
    ul.replaceWith(nueva);
    nueva.id = "lista-regiones";
  };

  // ---------- mapa ----------
  // Rediseño 06-12 (referencia: Google Maps y Airbnb, con la identidad de Chile Rutas):
  // - Cartografía limpia: estilo propio sobre OpenFreeMap (vector, uso comercial permitido, sin cuenta ni clave).
  //   Si el teléfono no tiene WebGL o el estilo no carga, se usa OpenStreetMap estándar.
  // - Un solo grupo de marcadores pequeños que se agrupan según el zoom; de cerca muestran su ícono.
  // - Categorías de una sola elección en una fila; filtros (radio, foto, WhatsApp, descuento) en una hoja.
  // - Tarjetas inferiores deslizables con foto, nombre, categoría y distancia; botón Lista ⇄ Mapa.
  // - Comercios asociados con descuento: marcador dorado propio, siempre visible y primero en tarjetas y lista.
  var mapa = null, grupo = null, grupoConv = null, base = null;
  var OFM_ATRIB = '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> Datos de <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';
  var OSM_ATRIB = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">colaboradores de OpenStreetMap</a>';
  var CORTO = { destinos: "Atractivos", camping: "Camping", pesca: "Pesca", trekking: "Trekking", alojamiento: "Alojamiento", comida: "Comida", bencineras: "Bencina", servicios: "Tiendas" };
  var RADIOS = [0, 1, 5, 10, 25, 50];
  var filtro = CR.filtroMapa = { cat: "destinos", foto: false, wa: false, desc: false, radio: 0 };

  function tieneFoto(p) { return Array.isArray(p.fotos) && p.fotos.some(function (f) { return f && f.url && f.autor && f.licencia; }); }
  function tieneWA(p) { return !!(CR.fichas && CR.fichas.enlaceWhatsApp && CR.fichas.enlaceWhatsApp(p, p.detalle || {})); }
  function convenioDe(p) { return CR.convenio ? CR.convenio(p) : null; }
  function hayConvenios() { return !!(CR.convenios && CR.convenios.length); }
  function fotoDe(p) {
    var f0 = Array.isArray(p.fotos) ? p.fotos[0] : null;
    return f0 && /^datos\/fotos\/[a-z0-9-]+\.jpg$/.test(f0.url) && f0.autor && f0.licencia ? f0 : null;
  }
  function lugarDe(p) {
    var lg = p.lugar || {};
    return !sinDato(p.comuna) && p.comuna ? p.comuna : (lg.localidad || (lg.cerca_de ? "cerca de " + lg.cerca_de : ""));
  }
  function filtrosActivos() { return (filtro.foto ? 1 : 0) + (filtro.wa ? 1 : 0) + (filtro.desc ? 1 : 0) + (filtro.radio ? 1 : 0); }

  // Ícono según el tipo de atractivo (cascada, termas, volcán…), como en Google Maps.
  function icoTipo(clave, tipo) {
    if (clave !== "destinos") return clave;
    var t = String(tipo || "");
    if (/cascada|salto/.test(t)) return "cascada";
    if (/termas|geiser/.test(t)) return "termas";
    if (/volcan/.test(t)) return "volcan";
    if (/mirador/.test(t)) return "mirador";
    if (/playa|dunas/.test(t)) return "playa";
    if (/lago|laguna|embalse|humedal|rio/.test(t)) return "lago";
    if (/esqui/.test(t)) return "esqui";
    if (/zoologico|acuario/.test(t)) return "zoo";
    if (/parque|reserva|area_protegida|santuario|monumento_natural|jardin/.test(t)) return "parque";
    if (/museo|iglesia|fuerte|ruinas|castillo|arqueolog|mina|faro|plaza|naufragio/.test(t)) return "patrimonio";
    if (/cerro|glaciar|formacion|cueva|isla|salar|valle/.test(t)) return "naturaleza";
    return "destinos";
  }
  var cacheIconos = {};
  function iconoPunto(capa, tipo) {
    var ico = icoTipo(capa.clave, tipo), k = capa.clave + ":" + ico;
    if (!cacheIconos[k]) cacheIconos[k] = L.divIcon({ className: "mk", iconSize: [30, 30], iconAnchor: [15, 15],
      html: '<i class="mk-p" style="--c:' + color(capa) + '">' + (CR.iconoHTML ? CR.iconoHTML(ico, 13) : capa.icono) + "</i>" });
    return cacheIconos[k];
  }
  function iconoConvenio(capa, conv) {
    return L.divIcon({ className: "mk mk-conv", iconSize: [70, 30], iconAnchor: [35, 15],
      html: '<i class="mk-tag">' + (CR.iconoHTML ? CR.iconoHTML(capa.clave, 12) : "") + "<b>−" + Number(conv.descuento) + "%</b></i>" });
  }

  function cargarScript(src) {
    return new Promise(function (ok, mal) {
      var s = document.createElement("script"); s.src = src; s.async = true;
      s.onload = ok; s.onerror = mal; document.head.appendChild(s);
    });
  }
  function webgl() {
    try { var c = document.createElement("canvas"); return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl"))); } catch (e) { return false; }
  }
  function ponerBase() {
    var listo = false;
    function osm() {
      if (base && CR.mapaBase === "osm") return;
      if (base) mapa.removeLayer(base);
      base = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, crossOrigin: "anonymous", attribution: OSM_ATRIB }).addTo(mapa);
      CR.mapaBase = "osm";
      $("mapa").classList.add("base-lista");
    }
    if (!webgl()) { osm(); return; }
    cargarScript("vendor/maplibre-gl.js").then(function () { return cargarScript("vendor/leaflet-maplibre-gl.js"); }).then(function () {
      if (!L.maplibreGL || !window.maplibregl) throw new Error("sin MapLibre");
      var gl = L.maplibreGL({ style: new URL("vendor/estilo-mapa.json", location.href).href, attributionControl: { customAttribution: OFM_ATRIB }, interactive: false });
      gl.addTo(mapa); base = gl; CR.mapaBase = "vector";
      var gm = gl.getMaplibreMap();
      var t = setTimeout(function () { if (!listo) osm(); }, 15000);
      var hecho = function () { if (listo) return; listo = true; clearTimeout(t); $("mapa").classList.add("base-lista"); repintarBase(); };
      if (gm.loaded()) hecho(); else { gm.once("load", hecho); gm.once("idle", hecho); }
    }).catch(osm);
  }

  // El mapa vectorial puede nacer con su contenedor oculto (otra vista a la vista): al mostrarse hay que
  // ajustar su tamaño y volver a dibujarlo, o queda en blanco hasta el primer movimiento.
  function repintarBase() {
    var gm = base && base.getMaplibreMap ? base.getMaplibreMap() : null;
    if (!gm) return;
    [0, 120, 500].forEach(function (ms) { setTimeout(function () { try { gm.resize(); gm.triggerRepaint(); } catch (e) {} }, ms); });
  }
  CR.repintarBase = repintarBase;

  function crearMapa() {
    if (mapa) return mapa;
    var tactil = window.matchMedia && matchMedia("(pointer: coarse)").matches;
    mapa = CR.mapa = L.map("mapa", { zoomControl: false, attributionControl: true, zoomSnap: 0.5, tap: false, minZoom: 4, maxZoom: 19 }).setView([-39.8, -72.6], 8);
    mapa.attributionControl.setPrefix(false);
    ponerBase();
    // Leaflet apila hacia arriba: el último agregado queda más alto. Abajo (al alcance del pulgar) queda «Mi ubicación».
    crearControlUbicacion(mapa);
    if (!tactil) L.control.zoom({ position: "bottomright" }).addTo(mapa);
    crearControlSatelite(mapa);
    mapa.on("click", cerrarTarjeta);
    mapa.on("zoomend", zoomClase);
    mapa.on("moveend", function () { clearTimeout(crearMapa._t); crearMapa._t = setTimeout(function () { refrescarCarrusel(yo.siguiendo); }, 180); });
    zoomClase();
    grupo = L.markerClusterGroup({
      showCoverageOnHover: false, chunkedLoading: true, spiderfyOnMaxZoom: true, disableClusteringAtZoom: 16, spiderfyDistanceMultiplier: 1.4,
      maxClusterRadius: function (z) { return z <= 7 ? 64 : z <= 10 ? 52 : z <= 12 ? 40 : z <= 13 ? 30 : 20; },
      iconCreateFunction: function (cl) {
        var n = cl.getChildCount(), t = n < 10 ? 32 : n < 100 ? 38 : n < 1000 ? 44 : 48, cap = capaDe(filtro.cat);
        var txt = n > 999 ? (n * 0.001).toFixed(1).replace(".", ",") + "k" : String(n);
        return L.divIcon({ className: "", iconSize: [t, t], html: '<div class="gr" style="--t:' + t + "px;--c:" + (cap ? color(cap) : "#1E5B43") + '"><b>' + txt + "</b></div>" });
      }
    }).addTo(mapa);
    grupoConv = L.layerGroup().addTo(mapa);
    CR.grupoMapa = grupo;
    CAPAS.forEach(function (c) { CR.capas[c.clave] = grupo; });  // compatibilidad con módulos que usan CR.capas[clave]
    crearInterfaz();
    pintarChips();
    cargarRuta7();
    return mapa;
  }
  function zoomClase() {
    if (!mapa) return;
    var z = mapa.getZoom(), c = $("mapa");
    c.classList.toggle("z-cerca", z >= 12);
    c.classList.toggle("z-lejos", z < 12);
  }
  // Satélite dentro del mapa (SATELITE.url): capa de teselas sobre la base, bajo los marcadores; la elección se recuerda.
  var satCapa = null, satEtiq = null;
  function satelite(on) {
    if (!mapa || !SATELITE.url) return false;
    if (on) {
      if (!satCapa) satCapa = L.tileLayer(SATELITE.url, { maxZoom: SATELITE.maxZoom || 19, maxNativeZoom: SATELITE.maxNativeZoom || 18, attribution: SATELITE.atribucion, crossOrigin: "anonymous", zIndex: 5 });
      if (SATELITE.etiquetas && !satEtiq) {
        var t512 = SATELITE.etiquetasTam === 512;
        satEtiq = L.tileLayer(SATELITE.etiquetas, { maxZoom: SATELITE.maxZoom || 19, maxNativeZoom: (SATELITE.maxNativeZoom || 18) - (t512 ? 1 : 0), tileSize: t512 ? 512 : 256, zoomOffset: t512 ? -1 : 0, crossOrigin: "anonymous", zIndex: 6 });
      }
      satCapa.addTo(mapa); if (satEtiq) satEtiq.addTo(mapa);
    } else { if (satCapa) mapa.removeLayer(satCapa); if (satEtiq) mapa.removeLayer(satEtiq); }
    CR.vistaSatelite = !!on;
    $("mapa").classList.toggle("con-satelite", !!on);
    try { localStorage.setItem("cr_satelite", on ? "1" : "0"); } catch (e) { /* nada */ }
    document.dispatchEvent(new CustomEvent("cr:satelite", { detail: { activo: !!on } }));
    return true;
  }
  CR.satelite = satelite;
  function crearControlSatelite(m) {
    if (SATELITE.url) {
      var Sw = L.Control.extend({
        options: { position: "bottomright" },
        onAdd: function () {
          var b = L.DomUtil.create("a", "boton-redondo boton-capas boton-sat");
          b.href = "#"; b.setAttribute("role", "button"); b.title = "Vista satélite"; b.setAttribute("aria-label", "Vista satélite");
          b.innerHTML = '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3 2.5 8 12 13l9.5-5z"/><path d="M2.5 12.5 12 17.5l9.5-5M2.5 16.5 12 21.5l9.5-5"/></svg><span class="sat-txt">Satélite</span>';
          var marcar = function () { b.classList.toggle("activo", !!CR.vistaSatelite); b.setAttribute("aria-pressed", CR.vistaSatelite ? "true" : "false"); b.querySelector(".sat-txt").textContent = CR.vistaSatelite ? "Mapa" : "Satélite"; };
          L.DomEvent.disableClickPropagation(b);
          L.DomEvent.on(b, "click", function (e) { L.DomEvent.preventDefault(e); satelite(!CR.vistaSatelite); marcar(); });
          var guardado = null; try { guardado = localStorage.getItem("cr_satelite"); } catch (e) { /* nada */ }
          if (guardado === "1") setTimeout(function () { satelite(true); marcar(); }, 0);
          marcar();
          return b;
        }
      });
      new Sw().addTo(m);
      return;
    }
    var Ctl = L.Control.extend({
      options: { position: "bottomright" },
      onAdd: function () {
        var a = L.DomUtil.create("a", "boton-redondo boton-capas");
        a.href = "#"; a.target = "_blank"; a.rel = "noopener"; a.title = "Ver esta zona en satélite (Google Maps)"; a.setAttribute("aria-label", "Vista satélite");
        a.innerHTML = '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3 2.5 8 12 13l9.5-5z"/><path d="M2.5 12.5 12 17.5l9.5-5M2.5 16.5 12 21.5l9.5-5"/></svg>';
        L.DomEvent.disableClickPropagation(a);
        L.DomEvent.on(a, "click", function () {
          var c = m.getCenter(), z = Math.max(5, Math.min(20, Math.round(m.getZoom())));
          a.href = "https://www.google.com/maps/@?api=1&map_action=map&basemap=satellite&center=" + c.lat.toFixed(5) + "," + c.lng.toFixed(5) + "&zoom=" + z;
        });
        return a;
      }
    });
    new Ctl().addTo(m);
  }

  // ---------- categorías y filtros ----------
  // Parques y reservas: subcategoría de Atractivos con botón propio en el mapa (pedido del 11-12). Mismos tipos que Explorar.
  var PARQUES = /^(parque_nacional|parque|reserva|monumento_natural|santuario|area_protegida|jardin_botanico)$/;
  function esParque(p) { return p._capa === "destinos" && PARQUES.test(String(p.tipo || "")); }
  CR.esParque = esParque;
  function hayParques() { return Object.keys(CR.datos).some(function (s) { return (CR.datos[s].destinos || []).some(function (p) { return PARQUES.test(String(p.tipo || "")); }); }); }
  function hayDatos(clave) { return Object.keys(CR.datos).some(function (s) { return Array.isArray(CR.datos[s][clave]) && CR.datos[s][clave].length; }); }
  function pintarChips() {
    var cont = $("capas");
    if (!cont) return;
    cont.textContent = "";
    var n = filtrosActivos();
    var bf = el("button", { clase: "chip-mapa chip-filtros" + (n ? " activo" : ""), type: "button", "aria-label": "Filtros" + (n ? " (" + n + " activos)" : ""), onclick: hojaFiltros }, [
      el("span", { clase: "ico-sl", "aria-hidden": "true" }), n ? el("b", { clase: "insignia", texto: String(n) }) : null
    ]);
    bf.querySelector(".ico-sl").innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>';
    cont.appendChild(bf);
    var cats = CAPAS.filter(function (c) { return c.clave === "destinos" || hayDatos(c.clave); }).map(function (c) { return { k: c.clave, nombre: CORTO[c.clave] || c.nombre, ico: c.clave, col: color(c) }; });
    cats.splice(1, 0, { k: "descuentos", nombre: "Descuentos", ico: "descuentos", col: "#B8860B", oro: true });
    if (hayParques()) cats.splice(2, 0, { k: "parques", nombre: "Parques y reservas", ico: "parque", col: "#2E7D32" });
    cats.push({ k: "todo", nombre: "Todo", ico: "lista", col: "#1E5B43" });
    cats.forEach(function (c) {
      var on = filtro.cat === c.k;
      var b = el("button", { clase: "chip-mapa" + (c.oro ? " oro" : ""), type: "button", "aria-pressed": String(on), "data-cat": c.k, style: "--c:" + c.col }, [
        CR.iconoNodo ? CR.iconoNodo(c.ico, 15) : null, el("span", { texto: c.nombre })
      ]);
      b.addEventListener("click", function () { elegirCategoria(filtro.cat === c.k && c.k !== "destinos" ? "destinos" : c.k); });
      cont.appendChild(b);
    });
  }
  function elegirCategoria(k) {
    filtro.cat = k;
    if (k === "descuentos" && !hayConvenios() && (CR.toast || aviso))
      (CR.toast || aviso)("Aún no hay comercios asociados en el mapa: estamos sumando los primeros. Revisa la pestaña Descuentos.");
    aplicarFiltros();
    var b = document.querySelector('#capas [data-cat="' + k + '"]');
    if (b && b.scrollIntoView) b.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }
  CR.elegirCategoriaMapa = elegirCategoria;

  function pasa(p) {
    var conv = convenioDe(p);
    if (filtro.cat === "descuentos") { if (!conv) return false; }
    else if (filtro.cat === "parques") { if (!esParque(p)) return false; }
    else if (filtro.cat !== "todo" && p._capa !== filtro.cat) return false;
    if (filtro.desc && !conv) return false;
    if (filtro.wa && !tieneWA(p)) return false;
    if (filtro.foto && !tieneFoto(p)) return false;
    if (filtro.radio && yo.pos && distanciaKm(yo.pos.lat, yo.pos.lon, p.lat, p.lon) > filtro.radio) return false;
    return true;
  }
  CR.pasaFiltroMapa = pasa;
  function todosLosPuntos() {
    var out = [];
    Object.keys(CR.datos).forEach(function (s) {
      CAPAS.forEach(function (c) { (CR.datos[s][c.clave] || []).forEach(function (p) { if (p._id && CR.marcadores[p._id]) out.push(p); }); });
    });
    return out;
  }
  function aplicarFiltros() {
    if (!grupo) return;
    var normales = [], conv = [];
    todosLosPuntos().forEach(function (p) {
      if (!pasa(p)) return;
      var m = CR.marcadores[p._id], c = convenioDe(p);
      if (c) { if (!m._conv) { m.setIcon(iconoConvenio(capaDe(p._capa), c)); m.setZIndexOffset(800); m._conv = true; } conv.push(m); }
      else { if (m._conv) { m.setIcon(iconoPunto(capaDe(p._capa), p.tipo)); m.setZIndexOffset(0); m._conv = false; } normales.push(m); }
    });
    grupo.clearLayers(); grupoConv.clearLayers();
    grupo.addLayers(normales);
    conv.forEach(function (m) { grupoConv.addLayer(m); });
    CR.enMapa = normales.length + conv.length;
    pintarChips(); pintarRadio(); if (carrusel) carrusel._clave = null; refrescarCarrusel();
    if (lista.abierta) pintarLista();
  }
  CR.aplicarFiltrosMapa = aplicarFiltros;

  function hojaFiltros() {
    var borrador = { foto: filtro.foto, wa: filtro.wa, desc: filtro.desc, radio: filtro.radio };
    var cuenta = el("span", {}), btnVer = el("button", { clase: "boton primario", type: "button" }, [cuenta]);
    function contar() {
      var guardado = { foto: filtro.foto, wa: filtro.wa, desc: filtro.desc, radio: filtro.radio };
      Object.keys(borrador).forEach(function (k) { filtro[k] = borrador[k]; });
      var n = yo.pos || !borrador.radio ? todosLosPuntos().filter(pasa).length : null;
      Object.keys(guardado).forEach(function (k) { filtro[k] = guardado[k]; });
      cuenta.textContent = n == null ? "Aplicar" : n ? "Mostrar " + num(n) + (n === 1 ? " lugar" : " lugares") : "Sin lugares con estos filtros";
    }
    var radios = el("div", { clase: "radios-filtro", role: "group", "aria-label": "Distancia desde tu ubicación" });
    function pintarRadios() {
      radios.textContent = "";
      RADIOS.forEach(function (r) {
        radios.appendChild(el("button", { clase: "chip-radio", type: "button", "aria-pressed": String(borrador.radio === r), texto: r ? "Hasta " + r + " km" : "Toda la zona",
          onclick: function () { borrador.radio = r; pintarRadios(); contar(); } }));
      });
    }
    pintarRadios();
    function interruptor(k, titulo, sub) {
      var b = el("button", { clase: "fila-switch", type: "button", role: "switch", "aria-checked": String(borrador[k]) }, [
        el("span", {}, [el("b", { texto: titulo }), sub ? el("small", { texto: sub }) : null]), el("i", { clase: "switch", "aria-hidden": "true" })
      ]);
      b.addEventListener("click", function () { borrador[k] = !borrador[k]; b.setAttribute("aria-checked", String(borrador[k])); contar(); });
      return b;
    }
    btnVer.addEventListener("click", function () {
      var pedirUbicacion = borrador.radio && !yo.pos;
      Object.keys(borrador).forEach(function (k) { filtro[k] = borrador[k]; });
      lista.ajustarRadio = !!filtro.radio;
      CR.cerrarHoja();
      if (pedirUbicacion) centrarEnMi(true);
      aplicarFiltros();
    });
    var limpiar = el("button", { clase: "boton secundario", type: "button", texto: "Limpiar", onclick: function () {
      borrador = { foto: false, wa: false, desc: false, radio: 0 }; pintarRadios(); contar();
      Array.prototype.forEach.call(document.querySelectorAll("#hoja-contenido .fila-switch"), function (x) { x.setAttribute("aria-checked", "false"); });
    } });
    contar();
    CR.abrirHoja([
      el("h2", { id: "hoja-titulo", texto: "Filtros" }),
      el("h3", { clase: "sub-filtro", texto: "Distancia desde tu ubicación" }),
      radios,
      el("p", { clase: "nota", texto: yo.pos ? "Distancias en línea recta desde donde estás." : "Para filtrar por distancia usamos tu ubicación (solo en tu teléfono; no se guarda ni se envía)." }),
      el("h3", { clase: "sub-filtro", texto: "Mostrar solo" }),
      interruptor("desc", "Con descuento", "Comercios asociados a Chile Rutas"),
      interruptor("foto", "Con foto", null),
      interruptor("wa", "Con WhatsApp", "Para escribir directo y reservar"),
      el("div", { clase: "acciones-filtro" }, [limpiar, btnVer])
    ]);
  }

  // Círculo del radio elegido, centrado en tu ubicación.
  var circuloRadio = null;
  function pintarRadio() {
    if (!mapa) return;
    if (!filtro.radio || !yo.pos) { if (circuloRadio) { mapa.removeLayer(circuloRadio); circuloRadio = null; } return; }
    var ll = [yo.pos.lat, yo.pos.lon];
    if (!circuloRadio) circuloRadio = L.circle(ll, { radius: filtro.radio * 1000, className: "radio-busqueda", interactive: false, weight: 2 }).addTo(mapa);
    else { circuloRadio.setLatLng(ll); circuloRadio.setRadius(filtro.radio * 1000); }
    if (lista.ajustarRadio) { lista.ajustarRadio = false; mapa.fitBounds(circuloRadio.getBounds(), { padding: [30, 30] }); }
  }

  // ---------- tarjetas inferiores y listado (Lista ⇄ Mapa) ----------
  var carrusel = null, botonLista = null, panelLista = null, lista = { abierta: false, max: 50, ajustarRadio: false };
  function crearInterfaz() {
    var v = $("vista-mapa");
    carrusel = el("div", { clase: "carrusel-mapa", id: "carrusel-mapa", role: "list", "aria-label": "Lugares en esta zona" });
    botonLista = el("button", { clase: "boton-lista", id: "boton-lista", type: "button", onclick: function () { if (lista.abierta) cerrarLista(); else abrirLista(); } });
    panelLista = el("div", { clase: "panel-lista", id: "panel-lista", hidden: true, role: "region", "aria-label": "Listado de lugares" });
    v.appendChild(panelLista); v.appendChild(carrusel); v.appendChild(botonLista);
    [carrusel, botonLista, panelLista].forEach(function (x) { L.DomEvent.disableClickPropagation(x); L.DomEvent.disableScrollPropagation(x); });
    // Marca cuándo el usuario desliza el carrusel o la lista: mientras lo hace, el GPS no los rearma (11-12).
    [carrusel, panelLista].forEach(function (x) {
      ["touchstart", "touchmove", "scroll", "wheel", "pointerdown"].forEach(function (ev) { x.addEventListener(ev, function () { x._toque = Date.now(); }, { passive: true }); });
    });
    pintarBotonLista(0);
  }
  function pintarBotonLista(n) {
    if (!botonLista) return;
    botonLista.textContent = "";
    botonLista.appendChild(CR.iconoNodo ? CR.iconoNodo(lista.abierta ? "mapa" : "lista", 17) : document.createTextNode(""));
    botonLista.appendChild(el("span", { texto: lista.abierta ? "Mapa" : "Lista" + (n ? " · " + num(n) : "") }));
    botonLista.setAttribute("aria-label", lista.abierta ? "Volver al mapa" : "Ver los lugares en una lista ordenada por cercanía");
  }
  // Se ordena desde tu ubicación si estás en la zona que miras (o si elegiste un radio); si miras otra zona
  // (p. ej. planificas un viaje desde lejos), desde el centro del mapa.
  function yoEnZona() { return !!(yo.pos && mapa && mapa.getBounds().pad(0.5).contains([yo.pos.lat, yo.pos.lon])); }
  function origen() {
    if (yo.pos && (filtro.radio || yoEnZona())) return { lat: yo.pos.lat, lon: yo.pos.lon, yo: true };
    var c = mapa.getCenter(); return { lat: c.lat, lon: c.lng, yo: false };
  }
  function ordenar(arr, o) {
    arr.forEach(function (p) { p._d = distanciaKm(o.lat, o.lon, p.lat, p.lon); p._c = convenioDe(p) ? 1 : 0; });
    return arr.sort(function (a, b) { return (b._c - a._c) || (a._d - b._d); });
  }
  function puntosEnVista() {
    var b = mapa.getBounds();
    return todosLosPuntos().filter(function (p) { return pasa(p) && b.contains([p.lat, p.lon]); });
  }
  function textoDist(p) {
    if (!yo.pos) return null;
    return fmtKm(distanciaKm(yo.pos.lat, yo.pos.lon, p.lat, p.lon)) + " en línea recta";
  }
  function media(p, capa) {
    var f = fotoDe(p);
    var tile = function () { return el("span", { clase: "lc-ico", style: "--c:" + color(capa) }, [CR.iconoNodo ? CR.iconoNodo(icoTipo(capa.clave, p.tipo), 24) : capa.icono]); };
    // Sin foto propia: foto del entorno rotulada (misma regla que la ficha; restoranes y bencineras siguen con ícono). 11-12.
    var ent = !f && CR.fotoEntorno ? CR.fotoEntorno(p, capa.clave) : null;
    if (ent) f = ent.f;
    if (!f) return tile();
    var img = el("img", { clase: "lc-foto", src: f.url, alt: "", loading: "lazy", decoding: "async" });
    if (!ent) { img.onerror = function () { img.replaceWith(tile()); }; return img; }
    var caja = el("span", { clase: "lc-foto lc-entorno", title: "Foto del entorno: " + ent.nombre }, [img, el("span", { clase: "marca-entorno", texto: "Entorno" })]);
    img.className = ""; img.onerror = function () { caja.replaceWith(tile()); };
    return caja;
  }
  function tarjetaLugar(p, enLista) {
    var capa = capaDe(p._capa), conv = convenioDe(p), d = textoDist(p);
    var b = el("button", { clase: "lugar-card" + (enLista ? " en-lista" : "") + (conv ? " con-conv" : ""), type: "button", role: enLista ? null : "listitem", "data-id": p._id }, [
      media(p, capa),
      el("span", { clase: "lc-txt" }, [
        el("b", { clase: "lc-nombre", texto: p.nombre || capa.nombre }),
        el("span", { clase: "lc-tipo", texto: [etiquetaTipo(p.tipo) || capa.nombre, lugarDe(p)].filter(Boolean).join(" · ") }),
        d ? el("span", { clase: "lc-dist", texto: d }) : null,
        conv ? el("span", { clase: "lc-conv", texto: "Socio Chile Rutas · " + conv.descuento + "% dcto." }) : null
      ])
    ]);
    b.addEventListener("click", function () { if (lista.abierta) cerrarLista(); seleccionar(p); });
    return b;
  }
  // Distancias al día sin rearmar las tarjetas (no mueve el carrusel).
  function actualizarDistancias(cont) {
    if (!cont) return;
    cont.querySelectorAll(".lugar-card[data-id]").forEach(function (b) {
      var p = puntoPorId(b.getAttribute("data-id")), s = b.querySelector(".lc-dist"), d = p ? textoDist(p) : null;
      if (s && d) s.textContent = d;
    });
  }
  function puntoPorId(id) {
    var m = CR.marcadores[id];
    if (!m) return null;
    var r = null;
    Object.keys(CR.datos).some(function (s) { return CAPAS.some(function (c) { return (CR.datos[s][c.clave] || []).some(function (q) { if (q._id === id) { r = q; return true; } return false; }); }); });
    return r;
  }
  function recienTocado(x) { return x && x._toque && Date.now() - x._toque < 15000; }
  // porGPS: llamada por un cambio de posición. Antes rearmaba el carrusel y lo devolvía a la primera tarjeta cada
  // pocos segundos mientras el usuario lo deslizaba (video del 11-12). Ahora: misma lista -> solo distancias;
  // lista distinta por GPS mientras el usuario lo usa -> se espera.
  function refrescarCarrusel(porGPS) {
    if (!carrusel || !mapa || !estaVisible("mapa")) return;
    var vis = ordenar(puntosEnVista(), origen());
    pintarBotonLista(vis.length);
    var clave = vis.slice(0, 20).map(function (p) { return p._id; }).join("|");
    if (clave && clave === carrusel._clave) { actualizarDistancias(carrusel); return; }
    if (porGPS === true && recienTocado(carrusel)) { actualizarDistancias(carrusel); return; }
    carrusel._clave = clave;
    carrusel.textContent = "";
    if (!vis.length) {
      var hay = todosLosPuntos().some(pasa);
      carrusel.appendChild(el("div", { clase: "lugar-card vacia" }, [
        el("span", { clase: "lc-txt" }, [
          el("b", { texto: hay ? "No hay lugares en esta parte del mapa" : (filtro.cat === "descuentos" ? "Aún no hay comercios asociados aquí" : "Ningún lugar con estos filtros") }),
          el("span", { clase: "lc-tipo", texto: hay ? "Aleja el mapa o muévete para ver más." : "Prueba otra categoría o limpia los filtros." })
        ]),
        hay ? null : el("button", { clase: "boton secundario", type: "button", texto: "Ver atractivos", onclick: function () { filtro.foto = filtro.wa = filtro.desc = false; filtro.radio = 0; elegirCategoria("destinos"); } })
      ]));
      return;
    }
    vis.slice(0, 20).forEach(function (p) { carrusel.appendChild(tarjetaLugar(p, false)); });
    carrusel.scrollLeft = 0;
  }
  function seleccionar(p) {
    var m = CR.marcadores[p._id], capa = capaDe(p._capa);
    if (!m) return;
    if (m._conv || !grupo.hasLayer(m)) { mapa.setView([p.lat, p.lon], Math.max(mapa.getZoom(), 14)); abrirTarjeta(p, capa, m); return; }
    grupo.zoomToShowLayer(m, function () { abrirTarjeta(p, capa, m); });
  }
  CR.seleccionarEnMapa = seleccionar;

  function abrirLista() { lista.abierta = true; lista.max = 50; panelLista.hidden = false; $("vista-mapa").classList.add("con-lista"); cerrarTarjeta(); pintarLista(); pintarBotonLista(0); }
  function cerrarLista() { lista.abierta = false; panelLista.hidden = true; $("vista-mapa").classList.remove("con-lista"); refrescarCarrusel(); }
  CR.listaMapa = { abrir: abrirLista, cerrar: cerrarLista };
  function pintarLista() {
    if (!panelLista) return;
    var o = origen();
    // Con ubicación: todo lo cargado, ordenado desde donde estás (y dentro del radio, si elegiste uno).
    // Sin ubicación: lo que se ve en el mapa, ordenado desde el centro.
    var items = ordenar(o.yo ? todosLosPuntos().filter(pasa) : puntosEnVista(), o);
    panelLista.textContent = "";
    var cab = el("div", { clase: "pl-cab" }, [
      el("h2", { texto: o.yo ? "Cerca de ti" : "En esta zona del mapa" }),
      el("p", { clase: "pl-sub", texto: num(items.length) + (items.length === 1 ? " lugar" : " lugares") + (o.yo ? " · ordenados desde tu ubicación" : " · ordenados desde el centro del mapa") + " · distancias en línea recta" })
    ]);
    panelLista.appendChild(cab);
    if (!o.yo) cab.appendChild(el("button", { clase: "boton secundario pl-ubicar", type: "button", texto: "Usar mi ubicación", onclick: function () { centrarEnMi(true); } }));
    var radios = el("div", { clase: "radios-filtro", role: "group", "aria-label": "Radio de búsqueda" });
    RADIOS.forEach(function (r) {
      radios.appendChild(el("button", { clase: "chip-radio", type: "button", "aria-pressed": String(filtro.radio === r), texto: r ? r + " km" : "Todo",
        onclick: function () { filtro.radio = r; lista.ajustarRadio = !!r; if (r && !yo.pos) centrarEnMi(true); aplicarFiltros(); } }));
    });
    panelLista.appendChild(radios);
    var conv = items.filter(function (p) { return p._c; });
    if (conv.length) {
      panelLista.appendChild(el("h3", { clase: "pl-seccion oro", texto: "Beneficios cerca" }));
      conv.slice(0, 10).forEach(function (p) { panelLista.appendChild(tarjetaLugar(p, true)); });
      panelLista.appendChild(el("h3", { clase: "pl-seccion", texto: "Todos los lugares" }));
    } else if (filtro.cat === "descuentos" || filtro.desc) {
      panelLista.appendChild(el("p", { clase: "nota pl-vacio", texto: "Aún no hay comercios asociados con descuento en esta zona. Estamos sumando los primeros: los verás aquí, destacados en dorado." }));
    }
    var resto = items.filter(function (p) { return !p._c; });
    if (!items.length && !(filtro.cat === "descuentos" || filtro.desc))
      panelLista.appendChild(el("p", { clase: "nota pl-vacio", texto: filtro.radio ? "No hay lugares a menos de " + filtro.radio + " km con estos filtros. Prueba un radio mayor." : "No hay lugares con estos filtros en esta zona." }));
    resto.slice(0, lista.max).forEach(function (p) { panelLista.appendChild(tarjetaLugar(p, true)); });
    if (resto.length > lista.max) panelLista.appendChild(el("button", { clase: "boton secundario pl-mas", type: "button", texto: "Ver más (" + num(resto.length - lista.max) + ")",
      onclick: function () { var y = panelLista.scrollTop; lista.max += 50; pintarLista(); panelLista.scrollTop = y; } }));
  }

  CR.mostrarCapa = function (clave) {
    if (!mapa || filtro.cat === clave || filtro.cat === "todo") return;
    filtro.cat = clave;
    aplicarFiltros();
  };

  // Ficha simple (la ficha completa con audio es la parte 4: CR.fichaCompleta(punto, capa) si existe).
  CR.fichaSimple = function (p, capa) {
    var d = el("div", { clase: "ficha" });
    var f0 = fotoDe(p);
    if (f0) {
      var mini = el("img", { clase: "foto-popup", src: f0.url, alt: p.nombre || "Foto", loading: "lazy" });
      mini.onerror = function () { mini.remove(); credito.remove(); };
      var credito = el("p", { clase: "credito-foto", texto: (f0.cerca_m >= 150 ? "Foto del sector (a " + fmtKm(f0.cerca_m / 1000) + ") · " : "") + "Foto: " + f0.autor + " · " + f0.licencia + " · Wikimedia Commons" });
      d.appendChild(mini); d.appendChild(credito);
    }
    d.appendChild(el("h3", { texto: p.nombre || "Sin nombre" }));
    var tipo = capa.clave === "destinos" ? etiquetaTipo(p.tipo) + (p.comuna && !sinDato(p.comuna) ? " · " + p.comuna : "") : etiquetaTipo(p.tipo) || capa.nombre;
    d.appendChild(el("p", { clase: "tipo", texto: tipo }));
    if (capa.clave === "destinos") {
      if (!sinDato(p.resumen)) d.appendChild(el("p", { texto: p.resumen }));
      d.appendChild(el("p", {}, [el("span", { clase: "etiqueta " + (p.verificado ? "ok" : "rev"), texto: p.verificado ? "✓ Datos verificados" : "Datos en verificación" })]));
      if (p.coordenadas_nota && !p.coordenadas_fuente) d.appendChild(el("p", { clase: "nota", texto: "Ubicación aproximada." }));
    } else {
      var lg = p.lugar || {}, det = p.detalle || {};
      var donde = lg.cerca_de ? "a " + fmtKm(lg.km) + " de " + lg.cerca_de : [lg.localidad, lg.comuna && lg.comuna !== lg.localidad ? lg.comuna : null].filter(Boolean).join(", ");
      if (donde) d.appendChild(el("p", { clase: "nota", texto: "📍 " + donde }));
      if (det.estrellas) d.appendChild(el("p", { clase: "nota", texto: "★".repeat(Math.floor(Number(det.estrellas))) + " " + det.estrellas + " estrellas" }));
      if (det.cocina) d.appendChild(el("p", { clase: "nota", texto: "Cocina " + det.cocina.join(", ") }));
      if (det.temporada) d.appendChild(el("p", { clase: "nota", texto: "🎣 " + det.temporada }));
      var iconos = (det.servicios || []).map(function (s) { return s[1]; }).join(" ") + (det.combustibles ? " ⛽ " + det.combustibles.join(" · ") : "");
      if (iconos.trim()) d.appendChild(el("p", { clase: "iconos-servicios", title: (det.servicios || []).map(function (s) { return s[0]; }).join(", "), texto: iconos }));
      if (det.precio) d.appendChild(el("p", { clase: "nota", texto: "💲 " + det.precio }));
    }
    var acciones = el("div", { clase: "acciones" });
    var wa = capa.clave !== "destinos" && CR.fichas && CR.fichas.enlaceWhatsApp ? CR.fichas.enlaceWhatsApp(p, p.detalle || {}) : null;
    if (wa) d.appendChild(el("a", { clase: "boton whatsapp ancho", href: wa, target: "_blank", rel: "noopener", texto: "WhatsApp directo" }));
    var fuentes = (p.fuentes || []).map(https).filter(Boolean);
    var fuente = fuentes[0] || https(p.fuente) || https(p.sitio_web);
    acciones.appendChild(el("a", { clase: "boton secundario", href: CR.util.enlaceSatelite(p), target: "_blank", rel: "noopener", texto: "Satélite" }));
    if (fuente) acciones.appendChild(el("a", { clase: "boton secundario", href: fuente, target: "_blank", rel: "noopener", texto: "Fuente" }));
    if (https(p.sitio_web) && https(p.sitio_web) !== fuente) acciones.appendChild(el("a", { clase: "boton secundario", href: https(p.sitio_web), target: "_blank", rel: "noopener", texto: "Sitio web" }));
    acciones.appendChild(el("a", { clase: "boton primario", target: "_blank", rel: "noopener", texto: "Cómo llegar", href: enlaceLlegar(p) }));
    if (typeof CR.fichaCompleta === "function") {
      acciones.appendChild(el("button", { clase: "boton secundario", type: "button", texto: "Ficha completa", onclick: function () { CR.fichaCompleta(p, capa); } }));
    }
    if (CR.ruta && typeof CR.ruta.agregar === "function") {
      acciones.appendChild(el("button", { clase: "boton secundario", type: "button", texto: "+ Mi ruta", onclick: function () { CR.ruta.agregar(p, capa); } }));
    }
    if (CR.favoritos) {
      var fav = el("button", { clase: "boton secundario", type: "button", texto: CR.favoritos.es(p) ? "★ Favorito" : "☆ Favorito", "aria-pressed": String(CR.favoritos.es(p)) });
      fav.addEventListener("click", function () {
        var on = CR.favoritos.alternar(p);
        fav.textContent = on ? "★ Favorito" : "☆ Favorito"; fav.setAttribute("aria-pressed", String(on));
      });
      acciones.appendChild(fav);
    }
    d.appendChild(acciones);
    return d;
  };
  // Google Maps calcula la ruta y la distancia real por carretera (desde tu ubicación si la diste).
  // Destino para Google Maps: las unidades CONAF que vienen de un polígono (punto = centro del área) van por su
  // nombre oficial (campo «llegar»), que Google resuelve al acceso; el resto, por coordenadas (11-12).
  CR.destinoLlegar = function (p) { return p && p.llegar ? encodeURIComponent(p.llegar) : p.lat + "," + p.lon; };
  function enlaceLlegar(p) {
    return "https://www.google.com/maps/dir/?api=1" + (yo.pos ? "&origin=" + yo.pos.lat.toFixed(5) + "," + yo.pos.lon.toFixed(5) : "") +
      "&destination=" + CR.destinoLlegar(p) + "&travelmode=driving";
  }
  CR.enlaceLlegar = enlaceLlegar;

  function idPunto(slug, clave, p, i) { return p.id || (slug + ":" + clave + ":" + i); }

  function agregarRegionAlMapa(slug) {
    var d = CR.datos[slug];
    if (!d || d._enMapa) return;
    CAPAS.forEach(function (capa) {
      (d[capa.clave] || []).forEach(function (p, i) {
        if (typeof p.lat !== "number" || typeof p.lon !== "number") return;
        if (sinDato(p.nombre) || /^\s*sin dato/i.test(String(p.nombre))) p.nombre = etiquetaTipo(p.tipo) || capa.nombre; // OSM sin nombre
        p._id = idPunto(slug, capa.clave, p, i);
        p._capa = capa.clave;
        p._region = slug;
        var m = L.marker([p.lat, p.lon], { icon: iconoPunto(capa, p.tipo), title: p.nombre || capa.nombre, alt: p.nombre || capa.nombre, riseOnHover: true });
        m.on("click", function () { abrirTarjeta(p, capaDe(p._capa), m); });
        CR.marcadores[p._id] = m;
      });
    });
    d._enMapa = true;
    aplicarFiltros();  // el mapa pudo crearse antes de que llegaran los datos
  }

  var cargando = {};
  var CLAVE_REGION = "cr_region";  // última región elegida: se reabre al volver a la app
  // Solo trae los datos de una región (y sus puntos al mapa) SIN cambiar la región elegida.
  // Mi ruta, el planificador y el buscador usan esto; elegir región es solo CR.cargarRegion (pedido del 11-12:
  // un tester quedaba «pegado» en Los Ríos porque cargar datos de otra región le cambiaba la elección).
  CR.cargarDatos = function (slug) {
    var r = CR.region(slug);
    if (!r) return Promise.reject(new Error("Región desconocida: " + slug));
    if (!CR.desbloqueada(slug)) return Promise.reject(new Error("Región con Pase: " + slug));
    function carga() {
      if (!r.cifrado) return cargarJSON("datos/" + r.archivo);
      return CR.acceso && CR.acceso.cargarCifrado ? CR.acceso.cargarCifrado(r) : Promise.reject(new Error("sin módulo de acceso"));
    }
    // Una sola descarga por región aunque la pidan dos módulos a la vez (portada y mapa).
    var p = CR.datos[slug] ? Promise.resolve(CR.datos[slug]) : (cargando[slug] = cargando[slug] || carga().then(function (d) {
      if (window.CR_IDIOMA) d = CR_IDIOMA.datos(d);
      if (!CR.datos[slug]) CR.datos[slug] = d; delete cargando[slug]; return CR.datos[slug];
    }, function (e) { delete cargando[slug]; throw e; }));
    return p.then(function (d) { crearMapa(); agregarRegionAlMapa(slug); return d; });
  };

  var pedidoRegion = 0;
  CR.cargarRegion = function (slug) {
    var r = CR.region(slug);
    if (!r) return Promise.reject(new Error("Región desconocida: " + slug));
    if (!CR.desbloqueada(slug)) { CR.vistaPrevia(r); return Promise.resolve(null); }
    var previa = CR.regionActual, yaEsta = !!CR.datos[slug], mio = ++pedidoRegion;
    CR.regionActual = slug;
    $("region-actual").textContent = yaEsta ? r.nombre : "Cargando " + r.nombre + "…";
    return CR.cargarDatos(slug).then(function (d) {
      if (mio !== pedidoRegion) return d;  // el usuario ya eligió otra región mientras esta cargaba
      $("region-actual").textContent = r.nombre;
      try { localStorage.setItem(CLAVE_REGION, slug); } catch (e) {}
      if (r.limites && r.limites.length === 4) {
        CR.ajustarVista = [[r.limites[0], r.limites[1]], [r.limites[2], r.limites[3]]];
        if (estaVisible("mapa")) { mapa.fitBounds(CR.ajustarVista, { padding: [20, 20] }); CR._vistaAjustada = true; }
        else CR._vistaAjustada = false;
      }
      document.dispatchEvent(new CustomEvent("cr:region", { detail: { slug: slug } }));
      return d;
    }).catch(function (e) {
      if (mio === pedidoRegion) {
        // No dejar el nombre de una región con el contenido de otra: se vuelve a la que estaba.
        var vuelta = previa && CR.datos[previa] ? previa : null, rv = CR.region(vuelta || (CR.indice && CR.indice.region_gratis));
        CR.regionActual = vuelta;
        $("region-actual").textContent = rv ? rv.nombre : "Elegir región";
        CR.abrirHoja([
          el("h2", { id: "hoja-titulo", texto: "No pudimos abrir " + r.nombre }),
          el("p", { texto: "Revisa tu conexión e inténtalo de nuevo. Mientras tanto sigues en " + (rv ? rv.nombre : "la región anterior") + "." }),
          el("div", { clase: "acciones" }, [
            el("button", { clase: "boton primario", type: "button", texto: "Reintentar", onclick: function () { CR.cerrarHoja(); CR.cargarRegion(slug); CR.irAInicio(); } }),
            el("button", { clase: "boton secundario", type: "button", texto: "Cerrar", onclick: function () { CR.cerrarHoja(); } })
          ])
        ]);
      }
      throw e;
    });
  };
  // Región con la que abre la app: la última elegida, si sigue abierta en este teléfono; si no, la gratis.
  CR.regionInicial = function () {
    var g = null;
    try { g = localStorage.getItem(CLAVE_REGION); } catch (e) {}
    return g && CR.region(g) && CR.desbloqueada(g) ? g : (CR.indice ? CR.indice.region_gratis : "los-rios");
  };

  CR.verEnMapa = function (p) {
    location.hash = "#mapa";
    setTimeout(function () {
      if (!pasa(p)) { filtro.foto = filtro.wa = filtro.desc = false; filtro.radio = 0; filtro.cat = p._capa; aplicarFiltros(); }
      if (lista.abierta) cerrarLista();
      seleccionar(p);
    }, 120);
  };

  // ---------- tarjeta del lugar (al tocar un punto del mapa) ----------
  var tarjeta = null, marcaSel = null;
  function cerrarTarjeta() {
    if (tarjeta) tarjeta.hidden = true;
    if (marcaSel && marcaSel._icon) marcaSel._icon.classList.remove("sel");
    marcaSel = null;
    var v = $("vista-mapa"); if (v) v.classList.remove("con-tarjeta");
  }
  CR.cerrarTarjetaMapa = cerrarTarjeta;
  function abrirTarjeta(p, capa, m) {
    if (!tarjeta) {
      tarjeta = el("div", { clase: "tarjeta-mapa", id: "tarjeta-mapa", role: "dialog", "aria-label": "Lugar seleccionado" });
      $("vista-mapa").appendChild(tarjeta);
      L.DomEvent.disableClickPropagation(tarjeta);
      L.DomEvent.disableScrollPropagation(tarjeta);
    }
    if (marcaSel && marcaSel._icon) marcaSel._icon.classList.remove("sel");
    marcaSel = m || null;
    if (m && m._icon) m._icon.classList.add("sel");
    tarjeta.textContent = "";
    var f0 = fotoDe(p), conv = convenioDe(p);
    var tipo = etiquetaTipo(p.tipo) || capa.nombre, donde = lugarDe(p);
    var dist = yo.pos ? distanciaKm(yo.pos.lat, yo.pos.lon, p.lat, p.lon) : null;
    if (f0) {
      var foto = el("div", { clase: "tm-portada" }, [el("img", { src: f0.url, alt: "", loading: "lazy", decoding: "async" }),
        el("span", { clase: "tm-credito", texto: "Foto: " + f0.autor + " · " + f0.licencia })]);
      foto.querySelector("img").onerror = function () { foto.remove(); };
      tarjeta.appendChild(foto);
    }
    tarjeta.appendChild(el("button", { clase: "tm-cerrar", type: "button", "aria-label": "Cerrar", texto: "×", onclick: cerrarTarjeta }));
    var cab = el("div", { clase: "tm-cab" }, [
      f0 ? null : el("div", { clase: "tm-ico", style: "--color:" + color(capa) }, [CR.iconoNodo ? CR.iconoNodo(icoTipo(capa.clave, p.tipo), 26) : capa.icono]),
      el("div", { clase: "tm-txt" }, [
        el("h3", { texto: p.nombre || capa.nombre }),
        el("p", { clase: "tm-tipo", texto: [tipo, donde].filter(Boolean).join(" · ") })
      ])
    ]);
    tarjeta.appendChild(cab);
    if (conv) tarjeta.appendChild(el("div", { clase: "tm-conv" }, [el("b", { texto: "Socio Chile Rutas · " + conv.descuento + "% de descuento" }), conv.detalle ? el("span", { texto: conv.detalle }) : null]));
    var av7 = CR.bloqueAvisoRuta7 ? CR.bloqueAvisoRuta7(p) : null;
    if (av7) tarjeta.appendChild(av7);
    // Distancias: en línea recta (calculada en el teléfono) y por carretera (la calcula Google Maps).
    var dd = el("div", { clase: "tm-distancias" });
    if (dist != null) dd.appendChild(el("span", { clase: "tm-dist" }, [el("b", { texto: fmtKm(dist) }), " de ti en línea recta"]));
    else dd.appendChild(el("button", { clase: "tm-ubicar", type: "button", texto: "Ver a qué distancia estás", onclick: function () { centrarEnMi(true); } }));
    dd.appendChild(el("a", { clase: "tm-carretera", href: enlaceLlegar(p), target: "_blank", rel: "noopener", texto: "Distancia por carretera ↗" }));
    tarjeta.appendChild(dd);
    if (capa.clave === "destinos" && !sinDato(p.resumen)) tarjeta.appendChild(el("p", { clase: "tm-resumen", texto: p.resumen }));
    var acc = el("div", { clase: "tm-acciones" });
    acc.appendChild(el("a", { clase: "boton primario", target: "_blank", rel: "noopener", texto: "Cómo llegar", href: enlaceLlegar(p) }));
    if (typeof CR.fichaCompleta === "function") acc.appendChild(el("button", { clase: "boton secundario", type: "button", texto: "Ver ficha", onclick: function () { CR.fichaCompleta(p, capa); } }));
    var wa = capa.clave !== "destinos" && CR.fichas && CR.fichas.enlaceWhatsApp ? CR.fichas.enlaceWhatsApp(p, p.detalle || {}) : null;
    if (wa) acc.appendChild(el("a", { clase: "boton whatsapp", href: wa, target: "_blank", rel: "noopener", texto: "WhatsApp" }));
    if (CR.ruta && typeof CR.ruta.agregar === "function") acc.appendChild(el("button", { clase: "boton secundario", type: "button", texto: "+ Mi ruta", onclick: function () { CR.ruta.agregar(p, capa); } }));
    tarjeta.appendChild(acc);
    tarjeta.hidden = false;
    tarjeta.scrollTop = 0;
    $("vista-mapa").classList.add("con-tarjeta");
    // Que el punto no quede tapado por la tarjeta
    if (mapa) {
      var pt = mapa.latLngToContainerPoint([p.lat, p.lon]), alto = mapa.getSize().y, limite = alto - tarjeta.offsetHeight - 30;
      if (pt.y > limite || pt.y < 110) mapa.panBy([0, pt.y - Math.max(120, limite * 0.55)], { animate: true });
    }
  }
  CR.abrirTarjetaMapa = abrirTarjeta;

  // ---------- mi ubicación en tiempo real ----------
  // Solo en el teléfono: no se guarda ni se envía. Se sigue mientras el mapa está a la vista (ahorra batería).
  var yo = CR.yo = { pos: null, watch: null, siguiendo: false, marca: null, circulo: null, boton: null, pedido: false, avisoRegion: null };
  function crearControlUbicacion(m) {
    var Ctl = L.Control.extend({
      options: { position: "bottomright" },
      onAdd: function () {
        var b = L.DomUtil.create("button", "boton-yo");
        b.type = "button"; b.setAttribute("aria-label", "Mostrar mi ubicación"); b.title = "Mi ubicación";
        b.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/></svg>';
        L.DomEvent.disableClickPropagation(b);
        L.DomEvent.on(b, "click", function () { centrarEnMi(true); });
        yo.boton = b;
        return b;
      }
    });
    new Ctl().addTo(m);
    m.on("dragstart", function () { if (yo.siguiendo) { yo.siguiendo = false; pintarBotonYo(); } });
  }
  function pintarBotonYo() {
    if (!yo.boton) return;
    yo.boton.classList.toggle("activo", !!yo.pos);
    yo.boton.classList.toggle("siguiendo", !!yo.siguiendo);
    yo.boton.classList.toggle("buscando", !!yo.watch && !yo.pos);
  }
  function empezarSeguir() {
    if (yo.watch != null || !("geolocation" in navigator)) return;
    yo.watch = navigator.geolocation.watchPosition(nuevaPosicion, errorPosicion, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
    pintarBotonYo();
  }
  function pararSeguir() {
    if (yo.watch != null) navigator.geolocation.clearWatch(yo.watch);
    yo.watch = null;
    pintarBotonYo();
  }
  function centrarEnMi(desdeBoton) {
    if (!("geolocation" in navigator)) { (CR.toast || aviso)("Este navegador no entrega ubicación."); return; }
    yo.pedido = true;
    yo.siguiendo = true;
    if (yo.pos && mapa) mapa.setView([yo.pos.lat, yo.pos.lon], Math.max(mapa.getZoom(), 14), { animate: true });
    else if (desdeBoton && CR.toast) CR.toast("Buscando tu ubicación…");
    empezarSeguir();
    pintarBotonYo();
  }
  CR.centrarEnMi = centrarEnMi;
  CR._nuevaPosicion = function (pos) { nuevaPosicion(pos); };  // para las pruebas
  function nuevaPosicion(pos) {
    var primera = !yo.pos;
    if (primera) { try { localStorage.removeItem(CLAVE_AUTO); } catch (e) {} }  // permiso dado: la apertura automática vuelve a valer
    yo.pos = { lat: pos.coords.latitude, lon: pos.coords.longitude, precision: pos.coords.accuracy || 0 };
    if (!mapa) return;
    var ll = [yo.pos.lat, yo.pos.lon];
    if (!yo.marca) {
      yo.marca = L.marker(ll, { icon: L.divIcon({ className: "", iconSize: [22, 22], iconAnchor: [11, 11], html: '<div class="yo-punto"><i></i></div>' }),
        keyboard: false, interactive: false, zIndexOffset: 1000 }).addTo(mapa);
      yo.circulo = L.circle(ll, { radius: yo.pos.precision, className: "yo-precision", interactive: false, weight: 1 }).addTo(mapa);
    } else { yo.marca.setLatLng(ll); yo.circulo.setLatLng(ll); }
    yo.circulo.setRadius(Math.min(yo.pos.precision, 3000));
    if (yo.siguiendo && yo.pedido) mapa.setView(ll, primera ? Math.max(mapa.getZoom(), 14) : mapa.getZoom(), { animate: !primera });
    if (primera) avisarRegion();
    pintarBotonYo();
    // Al moverte (con la app abierta) se actualizan distancias, orden y radio; como mucho cada 8 s o 150 m.
    var ahora = Date.now(), u = yo.ultimo;
    if (primera || !u || ahora - u.t > 8000 || distanciaKm(u.lat, u.lon, yo.pos.lat, yo.pos.lon) > 0.15) {
      yo.ultimo = { t: ahora, lat: yo.pos.lat, lon: yo.pos.lon };
      if (filtro.radio && !recienTocado(carrusel) && !recienTocado(panelLista)) aplicarFiltros();
      else {
        refrescarCarrusel(true);
        if (lista.abierta) { if (recienTocado(panelLista)) actualizarDistancias(panelLista); else { var y = panelLista.scrollTop; pintarLista(); panelLista.scrollTop = y; } }
      }
    }
  }
  function errorPosicion(err) {
    pararSeguir();
    if (!yo.pedido) {  // ubicación automática: si falla, no molestamos; si la negaste, no volvemos a pedirla sola
      if (err && err.code === 1) { try { localStorage.setItem(CLAVE_AUTO, "no"); } catch (e) {} }
      return;
    }
    yo.pedido = false; yo.siguiendo = false; pintarBotonYo();
    (CR.toast || aviso)(err && err.code === 1
      ? "Para verte en el mapa, permite la ubicación para este sitio en los ajustes del navegador."
      : "No pudimos obtener tu ubicación. Revisa que el GPS esté activo.");
  }
  // Si estás en otra región abierta, ofrecemos cambiarla (nunca se cambia sola).

  // ---------- Carretera Austral: obras y cortes por pavimentación (11-12) ----------
  // Datos: planilla de faenas de Vialidad publicada por Sernatur Aysén (datos/cr_ruta7.json, la arma
  // taller/chile_rutas_ruta7.py). Rojo = corte total con horario; ámbar = tránsito diferido (esperas con bandereros).
  var r7 = { datos: null, capa: null, boton: null, prom: null, reloj: null };
  var DIAS7 = { lun: "lunes", mar: "martes", mie: "miércoles", jue: "jueves", vie: "viernes", sab: "sábado", dom: "domingo" };
  function ahoraAysen() {
    var f, o = {}, d = CR._ahora ? CR._ahora() : new Date();
    try { f = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Coyhaique", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short", hour12: false }); }
    catch (e) { f = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short", hour12: false }); }
    f.formatToParts(d).forEach(function (x) { o[x.type] = x.value; });
    return { fecha: o.year + "-" + o.month + "-" + o.day, min: (+o.hour % 24) * 60 + (+o.minute),
      dia: { Mon: "lun", Tue: "mar", Wed: "mie", Thu: "jue", Fri: "vie", Sat: "sab", Sun: "dom" }[o.weekday] };
  }
  function minDe(h) { var m = /^(\d{1,2}):(\d{2})/.exec(h || ""); return m ? +m[1] * 60 + +m[2] : null; }
  function todoElDia(r) { return r.inicio === "00:00" && /^23:5/.test(r.fin || ""); }
  function textoDias(ds) {
    var k = (ds || []).join(",");
    if (k === "lun,mar,mie,jue,vie,sab,dom") return "todos los días";
    if (k === "lun,mar,mie,jue,vie") return "lunes a viernes";
    var n = (ds || []).map(function (d) { return DIAS7[d] || d; });
    return n.length > 1 ? n.slice(0, -1).join(", ") + " y " + n[n.length - 1] : (n[0] || "");
  }
  function fechaCorta(f) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(f || ""); return m ? m[3] + "-" + m[2] + "-" + m[1] : (f || ""); }
  function horasTxt(min) { return min >= 60 ? (min % 60 ? Math.floor(min / 60) + " h " + (min % 60) + " min" : (min / 60) + (min === 60 ? " hora" : " horas")) : min + " min"; }
  // Estado de una restricción ahora: activa, más tarde hoy, o no aplica hoy.
  function estadoR(r, a) {
    if ((r.desde && a.fecha < r.desde) || (r.hasta && a.fecha > r.hasta)) return null;
    var i = minDe(r.inicio), f = minDe(r.fin);
    if (i == null || f == null) return null;
    var hoy = r.dias.indexOf(a.dia) >= 0;
    if (i <= f) return hoy ? (a.min >= i && a.min <= f ? "ahora" : a.min < i ? "luego" : "paso") : "otro";
    // cruza medianoche (p. ej. 18:01–07:59): vale si hoy aplica y estamos fuera de la ventana diurna
    return hoy && (a.min >= i || a.min <= f) ? "ahora" : hoy ? "luego" : "otro";
  }
  function estadoObra(o, a) {
    a = a || ahoraAysen();
    var res = { nivel: "obra", txt: "En obras · sin restricciones a esta hora", corte: null };
    var cortes = o.restricciones.filter(function (r) { return r.tipo === "corte"; }), difs = o.restricciones.filter(function (r) { return r.tipo !== "corte"; });
    for (var i = 0; i < cortes.length; i++) {
      var e = estadoR(cortes[i], a);
      if (e === "ahora") return { nivel: "corte", txt: "Cortado ahora · reabre a las " + cortes[i].fin, corte: cortes[i] };
      if (e === "luego" && res.nivel !== "corte-hoy") res = { nivel: "corte-hoy", txt: "Hoy corte total de " + cortes[i].inicio + " a " + cortes[i].fin, corte: cortes[i] };
    }
    if (res.nivel === "corte-hoy") return res;
    var difAhora = difs.filter(function (r) { return estadoR(r, a) === "ahora"; })[0];
    var conCorte = cortes.filter(function (r) { return estadoR(r, a) !== null; })[0];
    // Un tramo con corte programado se destaca siempre (aunque a esta hora solo haya esperas): es lo que cambia el viaje.
    if (conCorte) return { nivel: "corte-otro", corte: conCorte,
      txt: (difAhora ? "Ahora con esperas de hasta " + horasTxt(difAhora.espera || 0) + " · " : "") + "corte total " + textoDias(conCorte.dias) + " de " + conCorte.inicio + " a " + conCorte.fin };
    if (difAhora) return { nivel: "diferido", txt: "Tránsito con esperas ahora · hasta " + horasTxt(difAhora.espera || 0), corte: null };
    return res;
  }
  CR.estadoObraRuta7 = estadoObra;
  var COLOR7 = { corte: "#C62828", "corte-hoy": "#C62828", "corte-otro": "#E65100", diferido: "#F59E0B", obra: "#6B7280" };
  function textoRestriccion(r) {
    var h = todoElDia(r) ? "todo el día" : "de " + r.inicio + " a " + r.fin;
    var t = (r.tipo === "corte" ? "Corte total" : "Tránsito diferido (esperas con bandereros)") + " · " + textoDias(r.dias) + ", " + h;
    if (r.espera) t += " · espera de hasta " + horasTxt(r.espera);
    if (r.tipo === "corte" && r.llegar_antes) t += " · para pasar, llega antes de las " + r.llegar_antes;
    if (r.hasta) t += " · hasta el " + fechaCorta(r.hasta);
    return t;
  }
  function abrirObra(o) {
    var d = r7.datos, e = estadoObra(o);
    var nodos = [
      el("p", { clase: "ficha-tipo", texto: "Carretera Austral · Ruta 7" }),
      el("h2", { id: "hoja-titulo", texto: "⚠️ " + (o.tramo || o.nombre) }),
      el("p", { clase: "r7-estado r7-" + e.nivel, texto: e.txt }),
      el("ul", { clase: "r7-lista" }, o.restricciones.map(function (r) { return el("li", { clase: r.tipo === "corte" ? "r7-corte" : "r7-dif", texto: textoRestriccion(r) }); })),
      el("p", { clase: "nota", texto: "Obra: " + o.nombre + (o.obra ? " (" + o.obra.toLowerCase() + ")" : "") + (o.termino ? " · término previsto: " + fechaCorta(o.termino).slice(3) : "") }),
      el("p", { clase: "nota", texto: d.fuente + ". " + d.nota }),
      el("div", { clase: "acciones" }, [
        el("a", { clase: "boton primario", href: d.url_oficial, target: "_blank", rel: "noopener", texto: "Ver estado oficial de la ruta ↗" }),
        el("button", { clase: "boton secundario", type: "button", texto: "Todos los cortes", onclick: listaObras })
      ])
    ];
    CR.abrirHoja(nodos);
  }
  function listaObras() {
    var d = r7.datos, a = ahoraAysen();
    var items = d.obras.map(function (o) { return { o: o, e: estadoObra(o, a) }; });
    var orden = { corte: 0, "corte-hoy": 1, "corte-otro": 2, diferido: 3, obra: 4 };
    var cortes = items.filter(function (x) { return x.o.restricciones.some(function (r) { return r.tipo === "corte"; }); }).length;
    CR.abrirHoja([
      el("h2", { id: "hoja-titulo", texto: "Obras en la Carretera Austral" }),
      el("p", { clase: "sub", texto: d.obras.length + " tramos en obras en Aysén, " + cortes + " con corte total por horario. De norte a sur; toca uno para verlo en el mapa." }),
      el("div", { clase: "r7-items" }, items.map(function (x) {
        return el("button", { clase: "r7-item", type: "button", onclick: function () { CR.cerrarHoja(); verObra(x.o); } }, [
          el("span", { clase: "r7-punto", style: "background:" + COLOR7[x.e.nivel] }),
          el("span", { clase: "r7-txt" }, [el("b", { texto: x.o.tramo }), el("small", { texto: x.e.txt })])
        ]);
      })),
      el("p", { clase: "nota", texto: d.fuente + ". " + d.nota }),
      el("a", { clase: "boton primario", href: d.url_oficial, target: "_blank", rel: "noopener", texto: "Ver estado oficial de la ruta ↗" })
    ]);
  }
  function verObra(o) {
    if (!mapa) return;
    if (!estaVisible("mapa")) location.hash = "#mapa";
    var b = o.linea && o.linea.length > 1 ? L.latLngBounds(o.linea) : L.latLngBounds([o.punto, o.punto]);
    mapa.fitBounds(b, { padding: [40, 40], maxZoom: 12 });
    setTimeout(function () { abrirObra(o); }, 450);
  }
  CR.ruta7 = { datos: function () { return r7.datos; }, lista: function () { cargarRuta7().then(function () { if (r7.datos) listaObras(); }); }, ver: verObra };
  function pintarRuta7() {
    if (!mapa || !r7.datos) return;
    var a = ahoraAysen();
    if (!r7.capa) {
      r7.capa = L.layerGroup().addTo(mapa);
      r7.datos.obras.forEach(function (o) {
        var linea = o.linea && o.linea.length > 1 ? o.linea : null;
        o._casco = linea ? L.polyline(linea, { color: "#fff", weight: 10, opacity: .85, interactive: false }).addTo(r7.capa) : null;
        o._linea = linea ? L.polyline(linea, { weight: 6, opacity: .95, lineCap: "round" }).addTo(r7.capa) : null;
        o._marca = L.marker(o.punto, { keyboard: true, title: "Obras: " + o.tramo, zIndexOffset: 900,
          icon: L.divIcon({ className: "", iconSize: [30, 30], iconAnchor: [15, 15], html: '<div class="r7-marca">!</div>' }) }).addTo(r7.capa);
        [o._linea, o._marca].forEach(function (x) { if (x) x.on("click", function (ev) { if (ev && ev.originalEvent) L.DomEvent.stopPropagation(ev); abrirObra(o); }); });
      });
    }
    r7.datos.obras.forEach(function (o) {
      var e = estadoObra(o, a), c = COLOR7[e.nivel];
      if (o._linea) o._linea.setStyle({ color: c, dashArray: e.nivel === "diferido" || e.nivel === "obra" ? "10 8" : null });
      var m = o._marca && o._marca._icon && o._marca._icon.firstChild;
      if (m) { m.style.background = c; m.className = "r7-marca" + (e.nivel === "corte" ? " pulso" : ""); }
      o._estado = e;
    });
    pintarBotonRuta7();
  }
  function pintarBotonRuta7() {
    if (!mapa || !r7.datos) return;
    var v = $("vista-mapa");
    if (!r7.boton) {
      r7.boton = el("button", { clase: "boton-ruta7", type: "button", onclick: listaObras });
      L.DomEvent.disableClickPropagation(r7.boton);
      v.appendChild(r7.boton);
    }
    var caja = L.latLngBounds(r7.datos.obras.map(function (o) { return o.punto; })).pad(0.35);
    var visible = mapa.getBounds().intersects(caja) && mapa.getZoom() >= 6;
    r7.boton.hidden = !visible;
    var ya = r7.datos.obras.filter(function (o) { return o._estado && o._estado.nivel === "corte"; }).length;
    r7.boton.textContent = "";
    r7.boton.appendChild(el("span", { clase: "r7-ico", texto: "!" }));
    r7.boton.appendChild(el("span", { texto: ya ? ya + (ya === 1 ? " corte ahora" : " cortes ahora") + " en Ruta 7" : "Obras Carretera Austral" }));
    r7.boton.classList.toggle("activo", !!ya);
  }
  function cargarRuta7() {
    if (r7.prom) return r7.prom;
    r7.prom = cargarJSON("datos/cr_ruta7.json").then(function (d) {
      r7.datos = d; pintarRuta7();
      if (!r7.reloj) r7.reloj = setInterval(function () { if (estaVisible("mapa")) pintarRuta7(); }, 60000);
      mapa.on("moveend", pintarBotonRuta7);
      return d;
    }).catch(function (e) { console.error(e); r7.prom = null; });
    return r7.prom;
  }
  // Aviso para fichas y tarjetas: el lugar queda a <= 12 km de un tramo con restricción vigente.
  CR.avisoRuta7 = function (p) {
    if (!r7.datos || !p || typeof p.lat !== "number") return null;
    var mejor = null, a = ahoraAysen();
    r7.datos.obras.forEach(function (o) {
      var pts = o.linea && o.linea.length ? o.linea : [o.punto], d = Infinity;
      for (var i = 0; i < pts.length; i += 2) d = Math.min(d, distanciaKm(p.lat, p.lon, pts[i][0], pts[i][1]));
      if (d > 12) return;
      var e = estadoObra(o, a), tieneCorte = o.restricciones.some(function (r) { return r.tipo === "corte"; });
      var peso = (tieneCorte ? 10 : 0) - d / 100;
      if (!mejor || peso > mejor.peso) mejor = { o: o, e: e, d: d, peso: peso, corte: tieneCorte };
    });
    if (!mejor) return null;
    var c = mejor.o.restricciones.filter(function (r) { return r.tipo === "corte"; })[0];
    var txt = mejor.corte ? "Corte por obras cerca (" + mejor.o.tramo + "): " + textoDias(c.dias) + " de " + c.inicio + " a " + c.fin + "."
      : "Obras en la ruta cerca (" + mejor.o.tramo + "): tránsito con esperas de hasta " + horasTxt(Math.max.apply(null, mejor.o.restricciones.map(function (r) { return r.espera || 0; }))) + ".";
    if (mejor.e.nivel === "corte") txt = mejor.e.txt + " (" + mejor.o.tramo + ").";
    return { texto: txt, nivel: mejor.e.nivel, corte: mejor.corte, abrir: function () { abrirObra(mejor.o); } };
  };
  CR.bloqueAvisoRuta7 = function (p) {
    var a = CR.avisoRuta7(p);
    if (!a) return null;
    return el("button", { clase: "aviso-r7" + (a.corte ? " corte" : ""), type: "button", onclick: a.abrir }, [
      el("span", { clase: "r7-ico", texto: "!" }), el("span", { texto: a.texto + " Ver horarios" })]);
  };

  function avisarRegion() {
    var aqui = regionDe(yo.pos.lat, yo.pos.lon);
    if (!aqui || aqui.slug === CR.regionActual) return;
    var v = $("vista-mapa");
    if (yo.avisoRegion) yo.avisoRegion.remove();
    var abierta = CR.desbloqueada(aqui.slug);
    yo.avisoRegion = el("div", { clase: "aviso-region" }, [
      el("span", {}, ["Estás en ", el("b", { texto: aqui.nombre })]),
      el("button", { type: "button", clase: "boton primario", texto: abierta ? "Ver " + aqui.nombre : "Ver región",
        onclick: function () { yo.avisoRegion.remove(); yo.avisoRegion = null; if (abierta) CR.cargarRegion(aqui.slug).then(function () { if (yo.pos) mapa.setView([yo.pos.lat, yo.pos.lon], 12); }); else CR.vistaPrevia(aqui); } }),
      el("button", { type: "button", clase: "x", "aria-label": "Cerrar", texto: "×", onclick: function () { yo.avisoRegion.remove(); yo.avisoRegion = null; } })
    ]);
    v.appendChild(yo.avisoRegion);
  }
  // Al abrir el mapa mostramos tu punto sin apretar el botón y sin mover el mapa. La primera vez el teléfono pide
  // permiso; si lo niegas, no volvemos a preguntar solos (el botón sigue funcionando).
  var CLAVE_AUTO = "cr_ubic_auto";
  function autoNegada() { try { return localStorage.getItem(CLAVE_AUTO) === "no"; } catch (e) { return false; } }
  function ubicacionAlAbrirMapa() {
    if (yo.pedido) { empezarSeguir(); return; }
    if (!("geolocation" in navigator)) return;
    if (navigator.permissions && navigator.permissions.query) {
      navigator.permissions.query({ name: "geolocation" }).then(function (st) {
        if (st.state === "granted" || (st.state === "prompt" && !autoNegada())) empezarSeguir();
      }).catch(function () { if (!autoNegada()) empezarSeguir(); });
    } else if (!autoNegada()) empezarSeguir();
  }
  document.addEventListener("cr:vista", function (e) {
    if (e.detail.vista === "mapa") { ubicacionAlAbrirMapa(); setTimeout(refrescarCarrusel, 80); repintarBase(); } else { pararSeguir(); cerrarTarjeta(); }
  });
  document.addEventListener("cr:region", function () { cerrarTarjeta(); yo.siguiendo = false; pintarBotonYo(); if (yo.avisoRegion) { yo.avisoRegion.remove(); yo.avisoRegion = null; } });

  // ---------- cerca de mí ----------
  function puntosCargados(clave) {
    var out = [];
    Object.keys(CR.datos).forEach(function (s) { (CR.datos[s][clave] || []).forEach(function (p) { if (typeof p.lat === "number") out.push(p); }); });
    return out;
  }
  function regionDe(lat, lon) {
    // Límites rectangulares: pueden solaparse; se elige la de menor área que contenga el punto.
    var cands = CR.regiones.filter(function (r) {
      var l = r.limites; return l && lat >= l[0] && lat <= l[2] && lon >= l[1] && lon <= l[3];
    });
    cands.sort(function (a, b) {
      function area(r) { var l = r.limites; return (l[2] - l[0]) * (l[3] - l[1]); }
      return area(a) - area(b);
    });
    return cands[0] || null;
  }

  function buscarCerca() {
    var res = $("resultado-cerca");
    res.textContent = "";
    if (!("geolocation" in navigator)) { sinUbicacion("Este navegador no entrega ubicación."); return; }
    res.appendChild(el("p", { clase: "nota", texto: "Buscando tu ubicación…" }));
    navigator.geolocation.getCurrentPosition(function (pos) {
      mostrarCerca(pos.coords.latitude, pos.coords.longitude);
    }, function (err) {
      sinUbicacion(err && err.code === 1
        ? "No diste permiso para usar tu ubicación. Puedes activarlo en los ajustes del navegador, o elegir una región y explorar el mapa."
        : "No pudimos obtener tu ubicación. Revisa que el GPS esté activo, o elige una región.");
    }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 });
  }

  function sinUbicacion(msg) {
    var res = $("resultado-cerca");
    res.textContent = "";
    res.appendChild(el("div", { clase: "tarjeta aviso" }, [
      el("p", { texto: msg }),
      el("button", { clase: "boton primario", type: "button", texto: "Elegir región", onclick: CR.elegirRegion })
    ]));
  }

  function mostrarCerca(lat, lon) {
    var res = $("resultado-cerca");
    var aqui = regionDe(lat, lon);
    var cargas = [];
    if (aqui && CR.desbloqueada(aqui.slug) && !CR.datos[aqui.slug]) cargas.push(CR.cargarRegion(aqui.slug));
    if (!CR.datos[CR.indice.region_gratis]) cargas.push(CR.cargarRegion(CR.indice.region_gratis));
    Promise.all(cargas).then(function () {
      res.textContent = "";
      if (aqui && !CR.desbloqueada(aqui.slug)) {
        res.appendChild(el("div", { clase: "tarjeta aviso" }, [
          el("p", {}, ["Estás en ", el("b", { texto: aqui.nombre }), ". Esa región se abre con el Pase Chile Rutas. Por ahora te mostramos lo más cercano de las regiones abiertas."]),
          el("button", { clase: "boton primario", type: "button", texto: "Desbloquear Chile completo", onclick: CR.avisoPase })
        ]));
      }
      var hay = false;
      CAPAS.forEach(function (capa) {
        var lista = puntosCargados(capa.clave).map(function (p) { return { p: p, d: distanciaKm(lat, lon, p.lat, p.lon) }; })
          .sort(function (a, b) { return a.d - b.d; }).slice(0, 3);
        if (!lista.length) return;
        hay = true;
        var g = el("div", { clase: "grupo-cerca", style: "--color:" + color(capa) }, [el("h2", {}, [el("span", { clase: "punto" }), capa.nombre])]);
        lista.forEach(function (x) {
          g.appendChild(el("div", { clase: "item-cerca" }, [
            el("span", {}, [el("span", { texto: x.p.nombre || capa.nombre }), el("span", { clase: "sub", texto: etiquetaTipo(x.p.tipo) })]),
            el("span", { clase: "dist", texto: fmtKm(x.d) }),
            el("button", { clase: "boton secundario", type: "button", texto: "Ver", "aria-label": "Ver " + (x.p.nombre || capa.nombre) + " en el mapa", onclick: function () { CR.verEnMapa(x.p); } })
          ]));
        });
        res.appendChild(g);
      });
      if (!hay) res.appendChild(el("p", { clase: "nota", texto: "No encontramos puntos cargados cerca." }));
      res.appendChild(el("p", { clase: "nota", texto: "Distancias en línea recta. Tu ubicación no se guardó." }));
    }).catch(function () { sinUbicacion("No pudimos cargar los datos. Revisa tu conexión."); });
  }

  // ---------- navegación ----------
  var VISTAS = ["inicio", "mapa", "explorar", "cerca", "ruta", "viaje", "descuentos", "planifica"];
  var renderVistas = {};
  CR.registrarVista = function (nombre, render) {
    renderVistas[nombre] = render;
    if (estaVisible(nombre)) ejecutarVista(nombre);
  };
  function ejecutarVista(nombre) {
    var cont = nombre === "ruta" ? $("contenido-ruta") : $("vista-" + nombre);
    try { renderVistas[nombre](cont, CR); } catch (e) { console.error(e); }
  }
  function estaVisible(nombre) { var v = $("vista-" + nombre); return v && !v.hidden; }

  function mostrarVista() {
    var nombre = (location.hash || "#inicio").slice(1);
    if (VISTAS.indexOf(nombre) < 0) nombre = "inicio";
    VISTAS.forEach(function (v) { $("vista-" + v).hidden = v !== nombre; });
    document.querySelectorAll(".tabs a").forEach(function (a) {
      if (a.getAttribute("data-tab") === nombre) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    if (nombre === "mapa") {
      var listo = CR.regionActual ? Promise.resolve() : CR.cargarRegion(CR.regionInicial());
      listo.then(function () {
        crearMapa();
        setTimeout(function () {
          mapa.invalidateSize();
          if (CR.ajustarVista && !CR._vistaAjustada) { mapa.fitBounds(CR.ajustarVista, { padding: [20, 20] }); CR._vistaAjustada = true; }
        }, 30);
      });
    }
    if (renderVistas[nombre]) ejecutarVista(nombre);
    if (nombre !== "mapa") window.scrollTo(0, 0);
    document.dispatchEvent(new CustomEvent("cr:vista", { detail: { vista: nombre } }));
  }

  function aviso(msg) {
    CR.abrirHoja([el("h2", { id: "hoja-titulo", texto: "Aviso" }), el("p", { texto: msg })]);
  }
  CR.aviso = aviso;

  // ---------- módulos ----------
  var listo = false;
  function iniciarModulo(m) {
    if (!m || m._iniciado) return;
    m._iniciado = true;
    try { if (typeof m.iniciar === "function") m.iniciar(CR); } catch (e) { console.error("Módulo " + (m.nombre || "?"), e); }
  }
  CR.registrar = function (m) { CR.modulos.push(m); if (listo) iniciarModulo(m); };

  // ---------- arranque ----------
  function iniciar() {
    // Siempre por referencia tardía: los módulos pueden envolver CR.cerrarHoja (p. ej., para detener el audio).
    $("hoja-cerrar").addEventListener("click", function () { CR.cerrarHoja(); });
    $("velo").addEventListener("click", function () { CR.cerrarHoja(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !$("hoja").hidden) CR.cerrarHoja(); });
    $("btn-region").addEventListener("click", function () { CR.elegirRegion(); });
    $("btn-ubicar").addEventListener("click", buscarCerca);
    document.querySelectorAll('[data-accion="desbloquear"]').forEach(function (b) { b.addEventListener("click", function () { CR.avisoPase(); }); });
    window.addEventListener("hashchange", mostrarVista);

    cargarJSON("datos/cr_regiones.json").then(function (idx) {
      CR.indice = idx;
      CR.regiones = idx.regiones || [];
      $("atribucion-inicio").textContent = "Datos: " + (idx.atribucion || "© colaboradores de OpenStreetMap") + ". Actualizados el " + (idx.fecha || "") + ".";
      listo = true;
      CR.modulos.forEach(iniciarModulo);
      // 13-12: con red lenta, un script diferido (instalar, panoramas, planificador) puede llegar después de este punto;
      // antes quedaba sin iniciar y su vista en «Cargando…». Desde aquí, todo módulo que se sume se inicia al llegar.
      CR.modulos.push = function () {
        var n = Array.prototype.push.apply(CR.modulos, arguments);
        Array.prototype.forEach.call(arguments, iniciarModulo);
        return n;
      };
      CR.pintarRegiones();
      var gratis = CR.region(idx.region_gratis);
      if (gratis) $("region-actual").textContent = gratis.nombre;
      // Reabrir la última región elegida (con Pase); si no carga, cargarRegion avisa y queda la gratis.
      var inicial = CR.regionInicial();
      if (inicial !== idx.region_gratis) CR.cargarRegion(inicial).catch(function () {});
      mostrarVista();
      document.dispatchEvent(new CustomEvent("cr:listo"));
    }).catch(function (e) {
      console.error(e);
      $("lista-regiones").textContent = "";
      $("lista-regiones").appendChild(el("li", { clase: "nota", texto: "No pudimos cargar los datos. Revisa tu conexión y recarga la página." }));
    });

    // Parte 5: el service worker se registra solo si sw.js existe.
    if ("serviceWorker" in navigator && location.protocol !== "file:") {
      fetch("sw.js", { method: "HEAD", cache: "no-store" }).then(function (r) {
        if (r.ok) navigator.serviceWorker.register("sw.js").catch(function () {});
      }).catch(function () {});
      // Versión nueva publicada: si entra en los primeros segundos de uso, se recarga una vez sola
      // (así nadie ve la versión vieja); más tarde no se interrumpe y queda para la próxima apertura.
      var habia = !!navigator.serviceWorker.controller, t0 = Date.now(), recargada = false;
      navigator.serviceWorker.addEventListener("controllerchange", function () {
        if (habia && !recargada && Date.now() - t0 < 20000) { recargada = true; location.reload(); }
      });
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
  else iniciar();
})();
