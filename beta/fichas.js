/* Chile Rutas — parte 4/5: ficha completa de destino que se escucha.
   Foto solo con licencia y autor (si no hay, ilustración hecha por código; nunca fotos de @chilerutas.cl).
   «Escuchar» usa la voz del propio teléfono (speechSynthesis): no envía nada a ningún servidor. */
(function () {
  "use strict";
  var CR = window.CR = window.CR || {};
  CR.modulos = CR.modulos || [];

  function sinDato(v) { return v == null || (typeof v === "string" && (/^\s*sin dato/i.test(v) || !v.trim())); }
  function texto(v) { return v && typeof v === "object" ? v.texto : v; }

  // ---------- ilustración por tipo (SVG, sin fotos) ----------
  var PALETAS = {
    cascada: ["#1C4E6E", "#2B7BB9", "#BFE3F2"], lago: ["#1C4E6E", "#3B8FC4", "#D6EEF7"], rio: ["#1E5B43", "#3B8FC4", "#D6EEF7"],
    playa: ["#2B7BB9", "#E8C98A", "#F7EBD0"], volcan: ["#5A3A2E", "#C8453A", "#F3D2C4"], parque: ["#1E5B43", "#3C8D4F", "#DCEFD9"],
    termas: ["#6B4E8A", "#E39A2D", "#F5E1C4"], mirador: ["#1E5B43", "#E39A2D", "#F6E7C8"]
  };
  PALETAS.camping = ["#1E5B43", "#E39A2D", "#E4F1DE"]; PALETAS.bencina = ["#3A4A5A", "#C8453A", "#E6EAEE"];
  PALETAS.pesca = ["#1C4E6E", "#3B8FC4", "#D6EEF7"];
  PALETAS.alojamiento = ["#5A3A4E", "#B5487A", "#F4E3EA"]; PALETAS.tienda = ["#2E4A3E", "#C9962E", "#EEF1EA"]; PALETAS.comida = ["#4E3B12", "#C9962E", "#F6EBD2"];
  PALETAS.glaciar = ["#2E5E7E", "#8CC7E0", "#EAF6FB"]; PALETAS.trekking = ["#4A3A22", "#7A8F3C", "#EFEAD8"]; PALETAS.historia = ["#4A3B2A", "#A8743A", "#F1E6D6"];
  function claveTipo(t) {
    t = String(t || "").toLowerCase();
    if (/^(alojamiento|hotel|motel|guest_house|hostel|chalet|apartment|alpine_hut|wilderness_hut)$/.test(t)) return "alojamiento";
    if (/^(comida|restaurant|cafe)$/.test(t)) return "comida";
    if (/slipway|aguas/.test(t)) return "pesca";
    if (/camp|caravan/.test(t)) return "camping";
    if (/fuel|bencin/.test(t)) return "bencina";
    if (/^(outdoor|hunting|servicios|tienda|shop)$/.test(t)) return "tienda";
    if (/fish|pesca/.test(t)) return "pesca";
    if (/cascad|salto/.test(t)) return "cascada";
    if (/lago|laguna|embalse|humedal/.test(t)) return "lago";
    if (/cerro|esqui/.test(t)) return "volcan";
    if (/isla|duna/.test(t)) return "playa";
    if (/sitio_arq|ruinas|castillo|iglesia|naufrag|mina_hist|observ|plaza|vina|atractivo/.test(t)) return "historia";
    if (/r[ií]o/.test(t)) return "rio";
    if (/playa|costa|caleta/.test(t)) return "playa";
    if (/volc/.test(t)) return "volcan";
    if (/term|geiser/.test(t)) return "termas";
    if (/mirador/.test(t)) return "mirador";
    if (/glaciar/.test(t)) return "glaciar";
    if (/sendero|trekking/.test(t)) return "trekking";
    if (/faro|fuerte|museo/.test(t)) return "historia";
    return "parque";
  }
  // Ilustración coherente con lo que es el lugar: paisaje solo para la naturaleza. Restoranes, bencineras y tiendas
  // llevan escena urbana propia (sin montañas); el restorán muestra su tipo de cocina (OSM «cuisine» o el nombre).
  var COCINAS = [
    ["asiatica", /sushi|japon|asi[aá]tic|china|chino|corean|tailand|wok|ramen|thai|vietnam/i],
    ["pizza", /pizz|italian|pasta|trattor/i],
    ["cafe", /caf[eé]|cafeter|desayun|pastel|helad|crepe|reposter|panader|kuchen|t[eé] /i],
    ["hamburguesa", /hamburg|burger|s[aá]ndw|sanguch|complet|pollo|kebab|estadounid|fuente de soda|schop/i],
    ["pescado", /pescad|marisc|caleta|cevich|mar\b|peruan/i],
    ["parrilla", /parrill|carne|asado|asador|argentin|steak|grill|quincho/i]
  ];
  function cocinaDe(p) {
    var det = p.detalle || {}, txt = [].concat(det.cocina || []).join(" ") + " | " + (p.nombre || "");
    for (var i = 0; i < COCINAS.length; i++) if (COCINAS[i][1].test(txt)) return COCINAS[i][0];
    return "plato";
  }
  function svgComida(p, c) {
    var plato = '<ellipse cx="150" cy="132" rx="72" ry="16" fill="#fff"/><ellipse cx="150" cy="130" rx="54" ry="11" fill="#F4F1EA"/>';
    var tipo = cocinaDe(p), x = "";
    if (tipo === "asiatica") {
      [-32, 0, 32].forEach(function (dx) { x += '<circle cx="' + (150 + dx) + '" cy="118" r="14" fill="#1F2A24"/><circle cx="' + (150 + dx) + '" cy="118" r="10" fill="#FFFDF7"/><circle cx="' + (150 + dx) + '" cy="118" r="4.5" fill="#F07A4A"/>'; });
      x = plato + x + '<path d="M196 146 L262 98 M204 150 L268 104" stroke="#8A5A2B" stroke-width="4" stroke-linecap="round"/>';
    } else if (tipo === "pizza") {
      x = plato + '<path d="M112 130 L188 130 L150 84Z" fill="#F2C14E"/><path d="M112 130 Q150 140 188 130" stroke="#C98A3A" stroke-width="7" fill="none" stroke-linecap="round"/>' +
        '<circle cx="146" cy="112" r="6" fill="#C8412F"/><circle cx="162" cy="122" r="5.5" fill="#C8412F"/><circle cx="133" cy="124" r="5" fill="#C8412F"/><circle cx="152" cy="98" r="3" fill="#5E8C3A"/>';
    } else if (tipo === "cafe") {
      x = '<ellipse cx="150" cy="138" rx="48" ry="10" fill="#fff"/><path d="M122 92 H178 V120 a28 20 0 0 1 -56 0Z" fill="#fff"/><path d="M178 100 q20 0 18 14 q-2 12 -20 10" stroke="#fff" stroke-width="6" fill="none"/>' +
        '<ellipse cx="150" cy="93" rx="27" ry="5" fill="#7A4A26"/><path d="M138 82 q-6 -10 2 -18 M152 80 q-6 -12 2 -22 M166 82 q-6 -10 2 -18" stroke="#fff" stroke-width="3" fill="none" opacity=".8" stroke-linecap="round"/>';
    } else if (tipo === "hamburguesa") {
      x = plato + '<path d="M112 108 a38 26 0 0 1 76 0Z" fill="#D9963F"/><circle cx="138" cy="96" r="1.8" fill="#FFF3D6"/><circle cx="154" cy="92" r="1.8" fill="#FFF3D6"/><circle cx="168" cy="99" r="1.8" fill="#FFF3D6"/>' +
        '<path d="M108 110 q8 6 14 0 q8 6 14 0 q8 6 14 0 q8 6 14 0 q8 6 14 0 q8 6 14 0" stroke="#6FA544" stroke-width="5" fill="none" stroke-linecap="round"/>' +
        '<rect x="110" y="113" width="80" height="10" rx="5" fill="#6B3B22"/><path d="M112 125 H188 a6 6 0 0 1 -6 8 H118 a6 6 0 0 1 -6 -8Z" fill="#D9963F"/>';
    } else if (tipo === "pescado") {
      x = plato + '<path d="M108 124 q30 -26 64 0 q-34 22 -64 0Z" fill="#9FB7C4"/><path d="M172 124 l20 -12 v24Z" fill="#9FB7C4"/><circle cx="122" cy="121" r="2.5" fill="#1F2A24"/>' +
        '<path d="M138 116 q4 8 0 16 M150 114 q4 10 0 20" stroke="#7F98A6" stroke-width="2" fill="none"/><path d="M190 136 a12 12 0 0 1 22 -6Z" fill="#F2D64B"/>';
    } else if (tipo === "parrilla") {
      x = plato + '<path d="M114 124 q4 -22 36 -22 q34 0 38 18 q2 14 -36 14 q-40 0 -38 -10Z" fill="#8C4A2B"/>' +
        '<path d="M126 112 L142 128 M142 108 L160 128 M160 106 L176 124" stroke="#5A2A16" stroke-width="3" stroke-linecap="round"/><circle cx="196" cy="126" r="6" fill="#6FA544"/><circle cx="104" cy="128" r="5" fill="#E0B04A"/>';
    } else {
      x = plato + '<ellipse cx="150" cy="124" rx="40" ry="10" fill="' + c[1] + '"/><path d="M150 114 a30 16 0 0 1 0 0" fill="none"/>' +
        '<path d="M66 96 v44 M60 96 v16 q6 6 12 0 v-16" stroke="#4E3B12" stroke-width="4" fill="none"/><path d="M234 96 q10 14 0 28 v16" stroke="#4E3B12" stroke-width="4" fill="none"/>';
    }
    // pared cálida, ventana con luz y mesa de madera: un comedor, no un paisaje
    return '<rect width="300" height="170" fill="' + c[2] + '"/><rect x="22" y="16" width="64" height="58" rx="6" fill="#fff" opacity=".55"/>' +
      '<path d="M54 16 V74 M22 45 H86" stroke="' + c[2] + '" stroke-width="4"/><path d="M228 0 V22" stroke="' + c[0] + '" stroke-width="2"/>' +
      '<path d="M210 34 a18 12 0 0 1 36 0Z" fill="' + c[1] + '"/><ellipse cx="228" cy="36" rx="8" ry="3" fill="#FFE7A3"/>' +
      '<rect y="112" width="300" height="58" fill="#C89B6A"/><rect y="112" width="300" height="5" fill="#A87A4C"/>' + x;
  }
  function svgBencina(c) {
    return '<rect width="300" height="170" fill="' + c[2] + '"/><rect x="40" y="34" width="220" height="16" rx="3" fill="' + c[0] + '"/>' +
      '<rect x="52" y="50" width="8" height="90" fill="' + c[0] + '" opacity=".7"/><rect x="240" y="50" width="8" height="90" fill="' + c[0] + '" opacity=".7"/>' +
      '<rect x="128" y="70" width="44" height="70" rx="6" fill="' + c[1] + '"/><rect x="135" y="79" width="30" height="16" rx="3" fill="#fff" opacity=".9"/>' +
      '<path d="M172 88 h14 v34 a6 6 0 0 0 12 0 v-26" stroke="' + c[0] + '" stroke-width="5" fill="none"/>' +
      '<rect y="140" width="300" height="30" fill="#6E6E6E"/><path d="M0 156 H300" stroke="#fff" stroke-width="3" stroke-dasharray="18 14"/>';
  }
  function svgTienda(c) {
    return '<rect width="300" height="170" fill="' + c[2] + '"/><rect x="60" y="40" width="180" height="104" fill="#fff" opacity=".85"/>' +
      '<path d="M54 40 H246 L236 64 H64Z" fill="' + c[1] + '"/><path d="M86 40 L82 64 M118 40 L116 64 M150 40 V64 M182 40 L184 64 M214 40 L218 64" stroke="#fff" stroke-width="6" opacity=".7"/>' +
      '<rect x="76" y="76" width="70" height="52" rx="3" fill="' + c[2] + '"/><path d="M90 124 L111 90 L132 124Z" fill="' + c[0] + '"/>' +
      '<rect x="164" y="80" width="56" height="64" rx="3" fill="' + c[0] + '" opacity=".8"/><circle cx="210" cy="114" r="2.5" fill="#fff"/>' +
      '<rect y="144" width="300" height="26" fill="#BDB6A8"/>';
  }
  function ilustracion(p) {
    var k = claveTipo(p.tipo), c = PALETAS[k] || PALETAS.parque;
    var svg = '<svg viewBox="0 0 300 170" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Ilustración de ' +
      (k === "comida" ? "restorán" : k === "tienda" ? "tienda" : k) + '">';
    if (k === "comida") svg += svgComida(p, c);
    else if (k === "bencina") svg += svgBencina(c);
    else if (k === "tienda") svg += svgTienda(c);
    else {
      var agua = k === "cascada" ? '<path d="M150 30 C146 70 154 100 150 150" stroke="' + c[2] + '" stroke-width="16" fill="none" opacity=".9"/><ellipse cx="150" cy="150" rx="46" ry="8" fill="' + c[2] + '"/>'
        : (k === "lago" || k === "rio" || k === "playa") ? '<path d="M0 128 Q75 118 150 128 T300 128 V170 H0Z" fill="' + c[1] + '" opacity=".85"/>'
        : k === "volcan" ? '<path d="M120 52 L180 52 L176 44 L124 44Z" fill="#fff" opacity=".75"/>'
        : k === "camping" ? '<path d="M96 150 L150 86 L204 150Z" fill="' + c[1] + '"/><path d="M150 86 L136 150 H164Z" fill="#7A4A12" opacity=".55"/><path d="M60 150 L72 118 L84 150Z M224 150 L238 112 L252 150Z" fill="' + c[0] + '"/>'
        : k === "pesca" ? '<path d="M0 128 Q75 118 150 128 T300 128 V170 H0Z" fill="' + c[1] + '" opacity=".85"/><path d="M196 40 Q232 90 210 128" stroke="#5A3A2E" stroke-width="3" fill="none"/><path d="M118 140 q18 -12 36 0 q-18 12 -36 0z M154 140 l10 -7 v14z" fill="#fff" opacity=".85"/>'
        : k === "alojamiento" ? '<path d="M104 104 L150 70 L196 104 V150 H104Z" fill="' + c[1] + '"/><path d="M96 108 L150 66 L204 108" stroke="#5A3A2E" stroke-width="7" fill="none" stroke-linejoin="round"/><rect x="138" y="118" width="24" height="32" fill="#5A3A2E" opacity=".75"/><rect x="114" y="112" width="16" height="14" fill="#FFF3C4"/><rect x="170" y="112" width="16" height="14" fill="#FFF3C4"/><path d="M176 70 v-14 h10 v22" fill="#5A3A2E"/>' : "";
      svg += '<rect width="300" height="170" fill="' + c[2] + '"/><circle cx="248" cy="38" r="18" fill="#F2B85C"/>' +
        '<path d="M0 140 L70 62 L118 112 L170 44 L236 120 L300 76 V170 H0Z" fill="' + c[0] + '"/>' +
        '<path d="M170 44 L186 62 L176 60 L168 70 L160 58Z" fill="#fff" opacity=".7"/>' + agua +
        '<path d="M20 170 C80 146 120 156 170 140 S250 128 300 132" stroke="#E39A2D" stroke-width="5" fill="none" stroke-linecap="round"/>';
    }
    var d = document.createElement("div"); d.className = "ilustracion"; d.innerHTML = svg + "</svg>"; // SVG fijo: no incluye datos externos
    return d;
  }
  // Fotos reales: solo Wikimedia Commons con licencia libre, autor y enlace (las sirve la propia app: datos/fotos/).
  function urlFoto(u) {
    if (typeof u !== "string") return null;
    if (/^datos\/fotos\/[a-z0-9-]+\.jpg$/.test(u)) return u;
    return CR.util.https(u);
  }
  function fotosDe(p) {
    var lista = Array.isArray(p.fotos) ? p.fotos : (p.foto && typeof p.foto === "object" ? [p.foto] : []);
    return lista.filter(function (f) { return f && urlFoto(f.url) && f.autor && f.licencia; }).slice(0, 4);
  }
  function foto(p, entorno) {
    var lista = fotosDe(p);
    if (!lista.length) return null;
    var fig = document.createElement("figure"); fig.className = "foto-ficha" + (entorno ? " entorno" : "");
    var carrusel = document.createElement("div"); carrusel.className = "carrusel";
    var cap = document.createElement("figcaption");
    if (entorno) {
      var marca = document.createElement("span"); marca.className = "marca-entorno"; marca.textContent = "Foto del entorno · " + entorno;
      fig.appendChild(marca);
    }
    function credito(i) {
      var f = lista[i];
      var sector = entorno ? "" : f.otro_tramo ? "Foto del mismo río; puede ser de otro tramo. "
        : f.cerca_m >= 150 ? "Foto del sector, tomada a " + CR.util.fmtKm(f.cerca_m / 1000) + " del punto. " : "";
      cap.textContent = (entorno ? "Foto referencial del entorno, no del lugar. " : sector) + (lista.length > 1 ? (i + 1) + "/" + lista.length + " · " : "") + "Foto: " + f.autor + " · " + f.licencia + " · ";
      var a = document.createElement("a"); a.target = "_blank"; a.rel = "noopener";
      a.href = CR.util.https(f.fuente) || "https://commons.wikimedia.org/"; a.textContent = sitioFoto(a.href);
      cap.appendChild(a);
    }
    lista.forEach(function (f, i) {
      var img = document.createElement("img");
      img.src = urlFoto(f.url); img.alt = (p.nombre || "Foto") + (lista.length > 1 ? " (" + (i + 1) + ")" : "");
      img.loading = i ? "lazy" : "eager"; img.decoding = "async"; img.referrerPolicy = "no-referrer";
      img.onerror = function () { img.remove(); if (!carrusel.querySelector("img")) fig.replaceWith(ilustracion(p)); };
      carrusel.appendChild(img);
    });
    if (lista.length > 1) {
      var puntos = document.createElement("div"); puntos.className = "puntos-carrusel"; puntos.setAttribute("aria-hidden", "true");
      lista.forEach(function () { puntos.appendChild(document.createElement("span")); });
      var marcar = function (i) { Array.prototype.forEach.call(puntos.children, function (s, j) { s.className = j === i ? "activo" : ""; }); credito(i); };
      carrusel.addEventListener("scroll", function () {
        var i = Math.round(carrusel.scrollLeft / Math.max(1, carrusel.clientWidth));
        if (i !== carrusel._i) { carrusel._i = i; marcar(Math.min(i, lista.length - 1)); }
      }, { passive: true });
      fig.appendChild(carrusel); fig.appendChild(puntos); fig.appendChild(cap);
      marcar(0);
    } else {
      fig.appendChild(carrusel); fig.appendChild(cap); credito(0);
    }
    return fig;
  }

  // Nombre del sitio de origen para el crédito (Commons, Flickr u otro con licencia libre, vía Openverse).
  function sitioFoto(u) {
    return /wikimedia\.org/.test(u) ? "Wikimedia Commons" : /flickr\.com/.test(u) ? "Flickr" : "ver original";
  }

  // ---------- vista satelital (12-12) ----------
  // Ficha sin foto propia: imagen satelital del punto exacto (Esri, licencia comercial de la cuenta Location Platform).
  // Es verdadera y del lugar, a diferencia de la «foto del entorno». Teselas en vivo: sin conexión, cae a la ilustración.
  var ZOOM_SAT = { glaciar: 14, lago: 14, volcan: 14, area_protegida: 13, parque: 14, reserva: 13, isla: 14, humedal: 15,
    embalse: 14, santuario: 14, laguna: 15, cerro: 15, pesca: 15, trekking: 15, cascada: 17, playa: 16, mirador: 15,
    termas: 17, cueva: 17, formacion: 16, esqui: 15 };
  function zoomSat(tipo) { return ZOOM_SAT[tipo] || 18; }
  function satelital(p, tipo) {
    var S = CR.SATELITE;
    if (!S || !S.url || typeof p.lat !== "number" || typeof p.lon !== "number") return null;
    var z = Math.min(zoomSat(tipo), S.maxNativeZoom || 18), n = Math.pow(2, z);
    // Proyección web Mercator a píxeles globales (sin «a / b) / c»: el verificador de ejecutar.py lo confunde con regex).
    var X = (p.lon + 180) * (n * 256 / 360);
    var lat = p.lat * Math.PI / 180;
    var mer = Math.log(Math.tan(lat) + 1 * (1 / Math.cos(lat)));
    var Y = (1 - mer * (1 / Math.PI)) * (n * 128);
    var fig = document.createElement("figure"); fig.className = "foto-ficha satelital";
    var marco = document.createElement("div"); marco.className = "sat-marco";
    var mosaico = document.createElement("div"); mosaico.className = "sat-mosaico";
    var x0 = Math.floor((X - 400) / 256), x1 = Math.floor((X + 400) / 256), y0 = Math.floor((Y - 200) / 256), y1 = Math.floor((Y + 200) / 256);
    var fallas = 0, total = 0;
    for (var ty = y0; ty <= y1; ty++) {
      for (var tx = x0; tx <= x1; tx++) {
        if (ty < 0 || ty >= n) continue;
        var img = document.createElement("img"); total++;
        // «lazy»: solo se piden cuando la ficha está a la vista (las fichas que se arman sin mostrarse no gastan cuota).
        img.alt = ""; img.decoding = "async"; img.loading = "lazy"; img.crossOrigin = "anonymous";
        img.style.left = ((tx - x0) * 256) + "px"; img.style.top = ((ty - y0) * 256) + "px";
        img.src = S.url.replace("{z}", z).replace("{x}", ((tx % n) + n) % n).replace("{y}", ty);
        img.onerror = function () { fallas++; if (fallas >= total && fig.parentNode) fig.replaceWith(ilustracion({ tipo: tipo, nombre: p.nombre, detalle: p.detalle })); };
        mosaico.appendChild(img);
      }
    }
    mosaico.style.left = "calc(50% - " + Math.round(X - x0 * 256) + "px)";
    mosaico.style.top = "calc(50% - " + Math.round(Y - y0 * 256) + "px)";
    marco.setAttribute("role", "img"); marco.setAttribute("aria-label", "Vista satelital de " + (p.nombre || "el lugar"));
    marco.appendChild(mosaico);
    var pin = document.createElement("span"); pin.className = "sat-pin"; pin.setAttribute("aria-hidden", "true"); marco.appendChild(pin);
    var marca = document.createElement("span"); marca.className = "marca-entorno"; marca.textContent = "Vista satelital del lugar";
    var cap = document.createElement("figcaption");
    cap.textContent = "Aún sin foto. Imagen satelital: Esri, Maxar, Earthstar Geographics y la comunidad de usuarios GIS · Powered by Esri";
    fig.appendChild(marco); fig.appendChild(marca); fig.appendChild(cap);
    return fig;
  }

  function masCercano(p, clave) {
    var m = null;
    Object.keys(CR.datos).forEach(function (s) {
      (CR.datos[s][clave] || []).forEach(function (q) {
        if (typeof q.lat !== "number") return;
        var d = CR.util.distanciaKm(p.lat, p.lon, q.lat, q.lon);
        if (!m || d < m.d) m = { q: q, d: d };
      });
    });
    return m;
  }

  function dominio(u) { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return u; } }
  function kmHablados(d) {
    if (window.CR_IDIOMA && CR_IDIOMA.en) return d < 1 ? Math.round(d * 1000) + " meters" : (d < 10 ? d.toFixed(1) : Math.round(d)) + " kilometers";
    return d < 1 ? Math.round(d * 1000) + " metros" : (d < 10 ? d.toFixed(1).replace(".", ",") : Math.round(d)) + " kilómetros"; }

  // ---------- armado de la ficha (sin efectos: lo usa también la prueba) ----------
  function datosFicha(p) {
    var reg = CR.region(p._region || p.region_slug);
    var filas = [];
    // «Cómo llegar» (campo acceso) se muestra en el bloque de llegada de portada.js; en el audio se lee aparte.
    [["temporada", "Temporada"], ["dificultad", "Dificultad"], ["recomendaciones", "Recomendaciones"]].forEach(function (f) {
      var v = texto(p[f[0]]); if (!sinDato(v)) filas.push({ campo: f[0], titulo: f[1], valor: v });
    });
    if (p.horario) filas.push({ campo: "horario", titulo: "Horario (según OpenStreetMap; confírmalo)", valor: horarioES(p.horario) });
    var precio = texto(p.precio_entrada), det = (p.fuentes_detalle || {}).precio_entrada;
    var pista = sinDato(precio) && typeof precio === "string" ? (precio.match(/\(([^)]+)\)/) || [])[1] : null;
    filas.push({ campo: "precio_entrada", titulo: "Entrada", valor: sinDato(precio) ? "Sin dato confirmado: " + (pista || "consulta antes de ir") + "." : precio,
      fuente: det && CR.util.https(det.fuente) ? det.fuente : null, fecha: det && det.fecha_consulta });
    var b = masCercano(p, "bencineras"), c = masCercano(p, "camping");
    var al = cercanoDistinto(p, "alojamiento", 30), co = cercanoDistinto(p, "comida", 30);
    var fuentes = [p.web].concat(p.fuentes || []).map(CR.util.https).filter(function (u, i, a) { return u && a.indexOf(u) === i; });
    var sub = [CR.util.etiquetaTipo(p.tipo), sinDato(p.comuna) ? (lugarTexto(p) || null) : p.comuna, reg && reg.nombre].filter(Boolean).join(" · ");
    var hablado = [p.nombre + ".", sub + ".", sinDato(p.resumen) ? "" : texto(p.resumen)];
    if (!sinDato(texto(p.acceso))) hablado.push("Cómo llegar: " + texto(p.acceso));
    filas.forEach(function (f) { hablado.push(f.titulo + ": " + f.valor); });
    if (b) hablado.push("Bencinera más cercana: " + (b.q.nombre || "sin nombre") + ", a " + kmHablados(b.d) + " en línea recta.");
    if (c) hablado.push("Camping más cercano: " + (c.q.nombre || "sin nombre") + ", a " + kmHablados(c.d) + ".");
    if (al) hablado.push("Para dormir cerca: " + (al.q.nombre || "un alojamiento") + ", a " + kmHablados(al.d) + ".");
    if (co) hablado.push("Para comer cerca: " + (co.q.nombre || "un restorán") + ", a " + kmHablados(co.d) + ".");
    var pesca = /lago|laguna|r[ií]o|estero/i.test(String(p.tipo || "") + " " + String(p.nombre || "").split(" ")[0]);
    if (pesca) hablado.push(hablaPesca(p));
    if (!p.verificado) hablado.push("Atención: estos datos están en verificación. Confírmalos antes de ir.");
    return { sub: sub, filas: filas, bencinera: b, camping: c, alojamiento: al, comida: co, pesca: pesca, fuentes: fuentes, hablado: hablado.filter(Boolean).join(" ") };
  }

  // ---------- voz ----------
  var voz = null;
  function hayVoz() { return "speechSynthesis" in window && typeof SpeechSynthesisUtterance === "function"; }
  function elegirVoz() {
    if (!hayVoz()) return null;
    var vs = speechSynthesis.getVoices() || [];
    if (window.CR_IDIOMA && CR_IDIOMA.en) return vs.filter(function (v) { return /^en[-_]US/i.test(v.lang); })[0]
      || vs.filter(function (v) { return /^en[-_](GB|AU|CA)/i.test(v.lang); })[0] || vs.filter(function (v) { return /^en/i.test(v.lang); })[0] || null;
    return vs.filter(function (v) { return /^es[-_]CL/i.test(v.lang); })[0] || vs.filter(function (v) { return /^es[-_](419|US|MX|AR)/i.test(v.lang); })[0]
      || vs.filter(function (v) { return /^es/i.test(v.lang); })[0] || null;
  }
  // iPhone (11-12): (1) cancel() + speak() en el mismo instante deja a Safari mudo; solo se cancela si algo suena,
  // y se habla un momento después. (2) La voz del navegador obedece al interruptor de silencio: un audio mudo en
  // bucle, iniciado en el mismo toque, pasa la sesión a «reproducción» para que se escuche igual.
  var SILENCIO = "data:audio/wav;base64,UklGRmQGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YUAGAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA", mudo = null, vigia = null;
  function sesionAudio(on) {
    try {
      if (on) {
        if (!mudo) { mudo = new Audio(SILENCIO); mudo.loop = true; mudo.setAttribute("playsinline", ""); }
        var pr = mudo.play(); if (pr && pr.catch) pr.catch(function () {});
      } else if (mudo) mudo.pause();
    } catch (e) {}
  }
  function detener() { clearTimeout(vigia); if (hayVoz()) speechSynthesis.cancel(); sesionAudio(false); pintarControles("parado"); }
  var controles = null;
  function pintarControles(estado) {
    if (!controles) return;
    controles.escuchar.hidden = estado !== "parado";
    controles.pausa.hidden = estado === "parado";
    controles.detener.hidden = estado === "parado";
    controles.pausa.textContent = estado === "pausa" ? "▶ Seguir" : "⏸ Pausa";
    if (controles.nota && estado !== "parado") controles.nota.hidden = true;
  }
  function hablar(txt) {
    if (window.CR_IDIOMA && CR_IDIOMA.en) txt = (txt.match(/[^.!?]+[.!?]*/g) || [txt]).map(function (s) { return CR_IDIOMA.tr(s.trim()); }).join(" ");
    sesionAudio(true);
    var ocupado = speechSynthesis.speaking || speechSynthesis.pending, empezo = false, mios = controles;
    if (ocupado) speechSynthesis.cancel();
    // Frases cortas: algunos teléfonos cortan los textos largos.
    var partes = (txt.match(/[^.!?:]+[.!?:]?/g) || [txt]).map(function (t) { return t.trim(); }).filter(Boolean), v = elegirVoz();
    var fin = function () { clearTimeout(vigia); sesionAudio(false); if (controles === mios) pintarControles("parado"); };
    var us = partes.map(function (t, i) {
      var u = new SpeechSynthesisUtterance(t);
      u.lang = v ? v.lang : (window.CR_IDIOMA && CR_IDIOMA.en ? "en-US" : "es-ES"); if (v) u.voice = v; u.rate = 1;
      u.onstart = function () { empezo = true; };
      u.onerror = function (e) { if (!e || (e.error !== "interrupted" && e.error !== "canceled")) fin(); };
      if (i === partes.length - 1) u.onend = fin;
      return u;
    });
    var decir = function () {
      if (speechSynthesis.paused) speechSynthesis.resume();  // Safari a veces queda «en pausa» tras cambiar de página
      us.forEach(function (u) { speechSynthesis.speak(u); });
    };
    if (ocupado) setTimeout(decir, 150); else decir();
    pintarControles("hablando");
    clearTimeout(vigia);
    vigia = setTimeout(function () {
      if (empezo || speechSynthesis.speaking || controles !== mios) return;
      speechSynthesis.cancel(); sesionAudio(false); pintarControles("parado");
      if (controles && controles.nota) {
        controles.nota.textContent = "No se escuchó la voz. Sube el volumen, revisa que el iPhone no esté en silencio (interruptor lateral) y vuelve a tocar «Escuchar».";
        controles.nota.hidden = false;
      }
    }, 4000);
  }

  // ---------- hoja ----------
  function fichaCompleta(p, capa) {
    var el = CR.util.el, d = datosFicha(p);
    var nodos = [foto(p) || satelital(p, p.tipo) || ilustracion(p), el("h2", { id: "hoja-titulo", texto: p.nombre || "Sin nombre" }), el("p", { clase: "tipo", texto: d.sub })];
    var deWD = /^wd-/.test(p.id || ""), deOSM = /^osm-/.test(p.id || "");
    nodos.push(el("p", {}, [el("span", { clase: "etiqueta " + (p.verificado ? "ok" : "rev"), texto: p.verificado ? "✓ Datos verificados"
      : deWD ? "Datos de Wikidata y Wikipedia: confirma acceso y horarios antes de ir"
      : deOSM ? "Datos de OpenStreetMap: confirma acceso, horarios y precios antes de ir" : "Datos en verificación: confírmalos antes de ir" })]));
    if (p.coordenadas_nota && !p.coordenadas_fuente) nodos.push(el("p", { clase: "nota", texto: "Ubicación aproximada: no la uses para navegar sin confirmar." }));
    if (p.ubicacion_nota) nodos.push(el("p", { clase: "nota", texto: p.ubicacion_nota }));

    controles = null;
    if (hayVoz()) {
      controles = {
        escuchar: el("button", { clase: "boton primario", type: "button", texto: "🔊 Escuchar", onclick: function () { hablar(d.hablado); } }),
        pausa: el("button", { clase: "boton secundario", type: "button", texto: "⏸ Pausa", onclick: function () {
          if (speechSynthesis.paused) { speechSynthesis.resume(); pintarControles("hablando"); } else { speechSynthesis.pause(); pintarControles("pausa"); }
        } }),
        detener: el("button", { clase: "boton secundario", type: "button", texto: "⏹ Detener", onclick: detener })
      };
      controles.nota = el("p", { clase: "nota", role: "status", hidden: true });
      var barra = el("div", { clase: "barra-audio" }, [controles.escuchar, controles.pausa, controles.detener]);
      nodos.push(barra); nodos.push(controles.nota);
      pintarControles("parado");
      // Si el teléfono no tiene ninguna voz instalada, el botón se oculta.
      setTimeout(function () { var vs = speechSynthesis.getVoices(); if (vs && vs.length === 0) { setTimeout(function () { if (!speechSynthesis.getVoices().length) barra.hidden = true; }, 1500); } }, 300);
    }

    if (!sinDato(p.resumen)) nodos.push(el("p", { clase: "resumen", texto: texto(p.resumen) }));
    var rf = p.resumen_fuente;
    if (rf && CR.util.https(rf.url) && !sinDato(p.resumen)) {
      nodos.push(el("p", { clase: "nota" }, ["Texto: ", el("a", { href: rf.url, target: "_blank", rel: "noopener", texto: rf.texto || "Wikipedia" }), " · " + (rf.licencia || "CC BY-SA 4.0") + " · ",
        el("a", { href: rf.url, target: "_blank", rel: "noopener", texto: "📖 leer el artículo completo" })]));
    }
    if (CR.llegar && typeof p.lat === "number") { try { nodos.push(CR.llegar.bloque(p)); } catch (e) { console.error(e); } }
    var dl = el("dl", { clase: "datos-ficha" });
    d.filas.forEach(function (f) {
      dl.appendChild(el("dt", { texto: f.titulo }));
      var dd = el("dd", { texto: f.valor });
      if (f.fuente) { dd.appendChild(document.createTextNode(" ")); dd.appendChild(el("a", { href: f.fuente, target: "_blank", rel: "noopener", texto: "(fuente" + (f.fecha ? ", " + f.fecha : "") + ")" })); }
      dl.appendChild(dd);
    });
    if (d.bencinera) { dl.appendChild(el("dt", { texto: "⛽ Bencinera más cercana" })); dl.appendChild(el("dd", { texto: (d.bencinera.q.nombre || CR.util.etiquetaTipo(d.bencinera.q.tipo)) + " · " + CR.util.fmtKm(d.bencinera.d) })); }
    if (d.camping) { dl.appendChild(el("dt", { texto: "⛺ Camping más cercano" })); dl.appendChild(el("dd", { texto: (d.camping.q.nombre || "Camping") + " · " + CR.util.fmtKm(d.camping.d) })); }
    if (d.alojamiento) { dl.appendChild(el("dt", { texto: "🛏️ Dónde dormir cerca" })); dl.appendChild(el("dd", { texto: (d.alojamiento.q.nombre || "Alojamiento") + " · " + CR.util.fmtKm(d.alojamiento.d) })); }
    if (d.comida) { dl.appendChild(el("dt", { texto: "🍽️ Dónde comer cerca" })); dl.appendChild(el("dd", { texto: (d.comida.q.nombre || "Restorán") + " · " + CR.util.fmtKm(d.comida.d) })); }
    nodos.push(dl);
    if (CR.hoy && typeof p.lat === "number" && !/museo/.test(String(p.tipo))) { try { nodos.push(CR.hoy.bloque(p, d.pesca)); } catch (e) { console.error(e); } }
    if (d.pesca && CR.bloqueEspecies) { try { nodos.push(CR.bloqueEspecies(p)); } catch (e) { console.error(e); } }
    if (d.pesca) nodos.push(bloquePesca(p));

    var fav = el("button", { clase: "boton secundario", type: "button", texto: CR.favoritos && CR.favoritos.es(p) ? "★ Favorito" : "☆ Favorito" });
    fav.addEventListener("click", function () { if (!CR.favoritos) return; var on = CR.favoritos.alternar(p); fav.textContent = on ? "★ Favorito" : "☆ Favorito"; });
    nodos.push(el("div", { clase: "acciones" }, [
      el("a", { clase: "boton primario", href: "https://www.google.com/maps/dir/?api=1&destination=" + CR.destinoLlegar(p), target: "_blank", rel: "noopener", texto: "Cómo llegar" }),
      el("a", { clase: "boton secundario", href: CR.util.enlaceSatelite(p), target: "_blank", rel: "noopener", texto: "🛰️ Satélite" }),
      CR.ruta ? el("button", { clase: "boton secundario", type: "button", texto: "+ Mi ruta", onclick: function () { CR.ruta.agregar(p, capa); } }) : null,
      CR.favoritos ? fav : null,
      el("button", { clase: "boton secundario", type: "button", texto: "Ver en el mapa", onclick: function () { CR.cerrarHoja(); CR.verEnMapa(p); } })
    ].filter(Boolean)));

    if (d.fuentes.length) {
      nodos.push(el("h3", { texto: "Fuentes" }));
      nodos.push(el("ul", { clase: "fuentes" }, d.fuentes.map(function (u) { return el("li", {}, [el("a", { href: u, target: "_blank", rel: "noopener", texto: dominio(u) })]); })));
    }
    nodos.push(el("p", { clase: "nota", texto: "Distancias en línea recta. Datos: " + ((CR.indice && CR.indice.atribucion) || "© colaboradores de OpenStreetMap") + "." }));
    CR.abrirHoja(nodos);
  }

  // ---------- ficha de camping, pesca, bencinera y servicios (datos de OpenStreetMap) ----------
  var CLASES = { basic: "Básico", standard: "Estándar", serviced: "Con servicios", deluxe: "Premium", backcountry: "Agreste", non_designated: "No oficial" };
  var DIAS = { Mo: "lun", Tu: "mar", We: "mié", Th: "jue", Fr: "vie", Sa: "sáb", Su: "dom", PH: "festivos" };
  var DAYS = { Mo: "Mon", Tu: "Tue", We: "Wed", Th: "Thu", Fr: "Fri", Sa: "Sat", Su: "Sun", PH: "holidays" };
  function horarioES(h) {
    if (!h) return null;
    if (window.CR_IDIOMA && CR_IDIOMA.en) return /^24\/7$/.test(h.trim()) ? "Every day, 24 hours"
      : h.replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH)\b/g, function (m) { return DAYS[m]; }).replace(/\boff\b/g, "closed").replace(/;\s*/g, " · ");
    if (/^24\/7$/.test(h.trim())) return "Todos los días, las 24 horas";
    return h.replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH)\b/g, function (m) { return DIAS[m]; })
      .replace(/\boff\b/g, "cerrado").replace(/;\s*/g, " · ").replace(/\bJan\b/, "ene").replace(/\bFeb\b/, "feb").replace(/\bDec\b/, "dic")
      .replace(/\bNov\b/, "nov").replace(/\bMar\b/, "mar");
  }
  function listaY(a) { return a.length <= 1 ? (a[0] || "") : a.slice(0, -1).join(", ") + " y " + a[a.length - 1]; }
  function resumenEN(o) {
    var T = CR_IDIOMA.t, p = o.p, det = o.det, clave = o.clave, r = [];
    function y(a) { return a.length <= 1 ? (a[0] || "") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]; }
    function low(x) { return String(T(x)).toLowerCase(); }
    var tipo = T(o.nombreTipo), lugar = o.lugar ? T(o.lugar) : "";
    var queEs = clave === "camping" ? (det.agreste === "yes" || det.clase === "backcountry" ? "Rustic campsite" : det.clase === "non_designated" ? "Unofficial camping spot" : "Campsite")
      : clave === "bencineras" ? "Gas station" + (det.marca && !/sin dato/i.test(det.marca) ? " " + det.marca : "")
      : clave === "alojamiento" ? (det.estrellas ? det.estrellas + "-star " + tipo.toLowerCase() : tipo)
      : clave === "comida" ? (p.tipo === "restaurant" || !o.nombreTipo ? "Restaurant" : tipo) + (det.cocina ? " serving " + y(det.cocina.map(low)) : "")
      : p.tipo === "slipway" ? "Boat ramp" : p.tipo === "aguas" ? "Lake or river with authorized recreational fishing"
      : p.tipo === "fishing" ? "Fishing spot" : det.agua ? tipo + " for fishing"
      : clave === "trekking" ? (p.tipo === "inicio_sendero" ? "Trailhead" : "Hiking trail") + (det.largo_km ? ", " + det.largo_km + " km" : "") + (det.dificultad ? ", difficulty: " + low(det.dificultad) : "")
      : tipo;
    r.push(queEs + (lugar ? ((p.lugar || {}).cerca_de ? ", " : " in ") + lugar : "") + ".");
    if (det.habitaciones || det.camas) r.push("It has " + y([det.habitaciones ? det.habitaciones + " rooms" : null, det.camas ? det.camas + " beds" : null].filter(Boolean)) + ", according to the source.");
    if (det.temporada) r.push(T(det.temporada));
    if (clave === "trekking" && det.descripcion) r.push(T(det.descripcion));
    if (clave === "trekking" && (det.desde || det.hasta)) r.push("Route" + (det.desde ? " from " + det.desde : "") + (det.hasta ? " to " + det.hasta : "") + ".");
    if (det.agua) r.push("Fishing is allowed only in season, outside closed periods and where access is permitted: check the rules below.");
    var FRASE = { "Acceso silla de ruedas": "wheelchair access", "Fogatas": "a campfire area", "Mesas": "picnic tables", "Quinchos / parrillas": "barbecue areas",
      "Para llevar": "takeaway", "Terraza": "a terrace", "Opción vegetariana": "a vegetarian option", "Opción vegana": "a vegan option" };
    var aloja = clave === "camping" ? o.serv.filter(function (x) { return /^(Carpas|Casas rodantes|Cabañas)$/.test(x); }) : [];
    var tiene = o.serv.filter(function (x) { return aloja.indexOf(x) < 0; }).map(function (x) { return FRASE[x] || low(x); });
    if (tiene.length) r.push("It has " + y(tiene) + ".");
    if (aloja.length) r.push("It takes " + y(aloja.map(low)) + ".");
    if (det.combustibles) r.push("Fuels listed: " + y(det.combustibles.map(T)) + ".");
    if (o.atractivo) r.push("It's " + kmHablados(o.atractivo.d) + " from " + o.atractivo.q.nombre + ".");
    if (det.precio) r.push(det.precio === "Gratis" ? "Listed as free." : /^De pago/.test(det.precio) ? "There's a fee; the amount isn't listed." : "Listed price: " + T(det.precio) + ".");
    if (det.no_permite) r.push("Not allowed or not available: " + y(det.no_permite.map(low)) + ".");
    if (det.acceso_osm === "private" && !o.serv.length && !det.precio && !det.telefono) r.push("Listed as private access: ask for permission before entering.");
    if (!o.completo) r.push(clave === "alojamiento" ? "We don't have its prices or services yet: check availability before you go."
      : clave === "comida" ? "We don't have its hours or menu yet: make sure it's open before you go."
      : o.esPesca ? "Check access and the season before fishing."
      : clave === "trekking" ? "We don't have its length or difficulty yet: check the trail conditions before you set out."
      : "We don't have its confirmed services or prices yet: check before you go.");
    return r;
  }
  function lugarTexto(p) {
    var l = p.lugar || {}, partes = [];
    if (l.cerca_de) return "a " + CR.util.fmtKm(l.km) + " de " + l.cerca_de;
    if (l.localidad) partes.push(l.localidad);
    if (l.comuna && l.comuna !== l.localidad) partes.push("comuna de " + l.comuna);
    return partes.join(", ");
  }
  function cercanoDistinto(p, clave, max) {
    var m = null;
    Object.keys(CR.datos).forEach(function (s) {
      (CR.datos[s][clave] || []).forEach(function (q) {
        if (q === p || typeof q.lat !== "number") return;
        var d = CR.util.distanciaKm(p.lat, p.lon, q.lat, q.lon);
        if (d <= (max || 1e9) && (!m || d < m.d)) m = { q: q, d: d };
      });
    });
    return m;
  }
  // Respaldo de foto: el atractivo, lago o río con foto más cercano (rotulado «foto del entorno»).
  // En pesca solo vale una foto de agua: lagos, ríos y lagunas con foto, o atractivos de agua (playa, cascada).
  var AGUA = /lago|laguna|r[ií]o|embalse|aguas|playa|cascad|salto|estero|slipway|fishing/;
  // Foto del entorno: solo donde el paisaje es parte de la visita y a poca distancia. Restoranes, bencineras y
  // servicios urbanos NO llevan foto de paisaje (una montaña a 8 km confunde más de lo que ayuda): van con ilustración.
  function radioEntorno(clave) {
    if (/^(comida|bencineras|servicios)$/.test(clave || "")) return 0;
    return clave === "destinos" ? 8 : 10;
  }
  function destinoConFoto(p, max, soloAgua) {
    var m = null;
    Object.keys(CR.datos).forEach(function (s) {
      (CR.datos[s].destinos || []).concat(CR.datos[s].pesca || []).forEach(function (q) {
        if (q === p || !fotosDe(q).length || typeof q.lat !== "number") return;
        if (soloAgua && !AGUA.test(String(q.tipo || ""))) return;
        var d = CR.util.distanciaKm(p.lat, p.lon, q.lat, q.lon);
        if (d <= max && (!m || d < m.d)) m = { q: q, d: d };
      });
    });
    return m;
  }
  function celularCL(tel) {
    var partes = String(tel || "").split(/[;,/]/);
    for (var i = 0; i < partes.length; i++) {
      var n = partes[i].replace(/\D/g, "");
      if (/^56/.test(n)) n = n.slice(2);
      if (/^9\d{8}$/.test(n)) return "56" + n;
    }
    return null;
  }
  // Mensaje listo para el dueño: así sabe que el cliente llega por Chile Rutas (sirve después para la red de descuentos).
  function enlaceWhatsApp(p, det) {
    var n = det.whatsapp && /^569\d{8}$/.test(det.whatsapp) ? det.whatsapp : celularCL(det.telefono);
    if (!n) return null;
    var msg = "Hola, los encontré en la app Chile Rutas (@chilerutas.cl). Quería consultar por " + (p.nombre && !/^sin dato/i.test(p.nombre) ? p.nombre : "su servicio") + ": disponibilidad y precios. Gracias.";
    return "https://wa.me/" + n + "?text=" + encodeURIComponent(msg);
  }
  // 12-12: toda ficha comercial debe tener una vía de contacto. Si OSM no trae ninguna, se abre la ficha del
  // negocio en Google Maps (nombre + localidad), donde casi siempre figura su teléfono. No se inventa ningún dato.
  var CAPAS_CONTACTO = { alojamiento: 1, comida: 1, camping: 1, servicios: 1, bencineras: 1 };
  function correoValido(c) { return /^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(c || ""); }
  function redSocial(v, dominio) {
    v = String(v || "").trim();
    if (!v) return null;
    if (/^https?:\/\//i.test(v)) { v = "https://" + v.replace(/^https?:\/\//i, ""); return v.toLowerCase().indexOf(dominio) >= 0 ? v : null; }
    v = v.replace(new RegExp("^(www\\.)?" + dominio.replace(".", "\\.") + "/", "i"), "").replace(/^@/, "").replace(/\/+$/, "");
    return /^[A-Za-z0-9._-]{2,60}$/.test(v) ? "https://www." + dominio + "/" + v : null;
  }
  function tieneContacto(det) {
    return !!(det && (det.telefono || det.whatsapp || CR.util.https(det.web) || correoValido(det.correo) || redSocial(det.instagram, "instagram.com") || redSocial(det.facebook, "facebook.com")));
  }
  function buscarContacto(p, det) {
    var capa = p._capa || p.capa || "";
    if (tieneContacto(det)) return null;
    if (capa && !CAPAS_CONTACTO[capa] && !/camp|hotel|hostel|guest|motel|chalet|apartment|restaurant|cafe|fast_food|bar|pub|fuel/.test(p.tipo || "")) return null;
    var nombre = p.nombre && !/^sin dato/i.test(p.nombre) ? p.nombre : "";
    if (!nombre) return null;
    var reg = CR.region && CR.region(p._region || p.region_slug);
    var q = [nombre, lugarTexto(p) || (det && det.localidad) || "", reg && reg.nombre, "Chile"].filter(Boolean).join(", ");
    return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q);
  }
  CR.contacto = { correoValido: correoValido, redSocial: redSocial, tiene: tieneContacto, buscar: buscarContacto };
  function botonesDirectos(p, det) {
    var el = CR.util.el, b = [], wa = enlaceWhatsApp(p, det || {});
    if (wa) b.push(el("a", { clase: "boton whatsapp", href: wa, target: "_blank", rel: "noopener", texto: "WhatsApp" }));
    if (det && det.telefono) b.push(el("a", { clase: "boton llamar", href: "tel:" + det.telefono.split(/[;,/]/)[0].replace(/[^\d+]/g, ""), texto: "📞 Llamar" }));
    if (det && correoValido(det.correo)) b.push(el("a", { clase: "boton llamar", href: "mailto:" + det.correo + "?subject=" + encodeURIComponent("Consulta desde Chile Rutas"), texto: "✉️ Correo" }));
    var busca = buscarContacto(p, det || {});
    if (busca) b.push(el("a", { clase: "boton llamar", href: busca, target: "_blank", rel: "noopener", texto: "🔎 Buscar teléfono" }));
    b.push(el("a", { clase: "boton primario", href: "https://www.google.com/maps/dir/?api=1&destination=" + CR.destinoLlegar(p), target: "_blank", rel: "noopener", texto: "🧭 Cómo llegar" }));
    b.push(el("a", { clase: "boton secundario", href: CR.util.enlaceSatelite(p), target: "_blank", rel: "noopener", texto: "🛰️ Satélite" }));
    return el("div", { clase: "cta" + (wa ? " con-wa" : "") }, b);
  }

  function datosPunto(p, capa) {
    var det = p.detalle || {}, clave = capa ? capa.clave : "camping", reg = CR.region(p._region || p.region_slug);
    var nombreTipo = CR.util.etiquetaTipo(p.tipo) || (capa && capa.nombre) || "Lugar";
    var lugar = lugarTexto(p) || det.localidad || "";
    var sub = [nombreTipo, lugar || null, reg && reg.nombre].filter(Boolean).join(" · ");
    var serv = (det.servicios || []).map(function (s) { return s[0]; });
    var esPesca = clave === "pesca", mismo = { bencineras: "bencineras", alojamiento: "alojamiento", comida: "comida", servicios: "servicios", trekking: "trekking" }[clave] || "camping";
    var atractivo = cercanoDistinto(p, "destinos", 40);
    if (atractivo && String(atractivo.q.nombre || "").toLowerCase() === String(p.nombre || "").toLowerCase()) atractivo = null; // el mismo lago
    var bencina = clave === "bencineras" ? null : cercanoDistinto(p, "bencineras"),
      otro = cercanoDistinto(p, mismo, 30),
      dormir = clave === "alojamiento" ? null : cercanoDistinto(p, "alojamiento", 25),
      comer = clave === "comida" ? null : cercanoDistinto(p, "comida", 25),
      tienda = esPesca ? cercanoDistinto(p, "servicios", 60) : null,
      rampa = esPesca && p.tipo !== "slipway" ? (function () { var m = null; Object.keys(CR.datos).forEach(function (s) { (CR.datos[s].pesca || []).forEach(function (q) { if (q === p || q.tipo !== "slipway") return; var dd = CR.util.distanciaKm(p.lat, p.lon, q.lat, q.lon); if (dd <= 20 && (!m || dd < m.d)) m = { q: q, d: dd }; }); }); return m; })() : null;

    // Resumen escrito a partir de los datos (sin inventar nada que no esté en la fuente).
    var r = [];
    var queEs = clave === "camping" ? (det.agreste === "yes" || det.clase === "backcountry" ? "Camping agreste" : det.clase === "non_designated" ? "Lugar no oficial para acampar" : "Camping")
      : clave === "bencineras" ? "Bencinera" + (det.marca && !/sin dato/i.test(det.marca) ? " " + det.marca : "")
      : clave === "alojamiento" ? nombreTipo + (det.estrellas ? " de " + det.estrellas + " estrellas" : "")
      : clave === "comida" ? (p.tipo === "restaurant" || !nombreTipo ? "Restorán" + (det.cocina ? " de cocina " + listaY(det.cocina) : "") : nombreTipo + (det.cocina ? " con " + listaY(det.cocina) : ""))
      : p.tipo === "slipway" ? "Rampa para bajar botes al agua" : p.tipo === "aguas" ? "Lago o río con pesca recreativa autorizada"
      : p.tipo === "fishing" ? "Lugar de pesca" : det.agua ? nombreTipo + " para pescar"
      : clave === "trekking" ? (p.tipo === "inicio_sendero" ? "Inicio de sendero" : "Sendero de trekking") + (det.largo_km ? " de " + String(det.largo_km).replace(".", ",") + " km" : "") + (det.dificultad ? ", dificultad " + det.dificultad.toLowerCase() : "")
      : nombreTipo;
    r.push(queEs + (lugar ? ((p.lugar || {}).cerca_de ? ", " : " en ") + lugar : "") + ".");
    if (det.habitaciones || det.camas) r.push("Tiene " + listaY([det.habitaciones ? det.habitaciones + " habitaciones" : null, det.camas ? det.camas + " camas" : null].filter(Boolean)) + " según la fuente.");
    if (det.temporada) r.push(det.temporada);
    if (clave === "trekking" && det.descripcion) r.push(det.descripcion);
    if (clave === "trekking" && (det.desde || det.hasta)) r.push("Recorrido" + (det.desde ? " desde " + det.desde : "") + (det.hasta ? " hasta " + det.hasta : "") + ".");
    if (det.agua) r.push("Se puede pescar solo en temporada, fuera de las vedas y con acceso permitido: revisa las reglas de abajo.");
    var FRASE = { "Acceso silla de ruedas": "acceso para silla de ruedas", "Fogatas": "zona de fogatas", "Mesas": "mesas", "Quinchos / parrillas": "quinchos",
      "Para llevar": "comida para llevar", "Terraza": "terraza", "Opción vegetariana": "opción vegetariana", "Opción vegana": "opción vegana" };
    var aloja = clave === "camping" ? serv.filter(function (s) { return /^(Carpas|Casas rodantes|Cabañas)$/.test(s); }) : [];
    var tiene = serv.filter(function (s) { return aloja.indexOf(s) < 0; }).map(function (s) { return FRASE[s] || s.toLowerCase(); });
    if (tiene.length) r.push("Tiene " + listaY(tiene) + ".");
    if (aloja.length) r.push("Recibe " + listaY(aloja.map(function (s) { return s.toLowerCase(); })) + ".");
    if (det.combustibles) r.push("Combustibles informados: " + listaY(det.combustibles) + ".");
    if (atractivo) r.push("Está a " + kmHablados(atractivo.d) + " de " + atractivo.q.nombre + ".");
    if (det.precio) r.push(det.precio === "Gratis" ? "Figura como gratuito." : /^De pago/.test(det.precio) ? "Es de pago; el monto no está informado." : "Precio informado: " + det.precio + ".");
    if (det.no_permite) r.push("No permite o no tiene: " + listaY(det.no_permite.map(function (s) { return s.toLowerCase(); })) + ".");
    // En OSM muchos campings comerciales figuran como «private» (terreno privado que recibe clientes): solo se advierte si no lo es.
    if (det.acceso_osm === "private" && !serv.length && !det.precio && !det.telefono) r.push("Figura como acceso privado: pide autorización antes de entrar.");
    var completo = serv.length || det.precio || det.telefono || det.whatsapp || det.web || det.correo || det.horario || det.cocina || det.estrellas || det.temporada || det.agua || det.largo_km || det.dificultad || det.descripcion;
    if (!completo) r.push(clave === "alojamiento" ? "Todavía no tenemos sus precios ni servicios: consulta disponibilidad antes de ir."
      : clave === "comida" ? "Todavía no tenemos su horario ni su carta: confirma que esté abierto antes de ir."
      : esPesca ? "Confirma el acceso y la temporada antes de pescar."
      : clave === "trekking" ? "Todavía no tenemos su largo ni su dificultad: revisa el estado del sendero antes de salir."
      : "Todavía no tenemos sus servicios ni precios confirmados: consulta antes de ir.");
    // Inglés (T-0400): el mismo resumen, escrito en inglés a partir de los mismos datos (no se traduce pedazo a pedazo).
    if (window.CR_IDIOMA && CR_IDIOMA.en) r = resumenEN({ p: p, det: det, clave: clave, nombreTipo: nombreTipo, lugar: lugar, serv: serv, atractivo: atractivo, completo: completo, esPesca: esPesca });

    var filas = [];
    if (det.cocina) filas.push(["🍴 Cocina", det.cocina.join(", ")]);
    if (det.largo_km) filas.push(["📏 Largo", String(det.largo_km).replace(".", ",") + " km"]);
    if (det.dificultad) filas.push(["⛰️ Dificultad", det.dificultad]);
    if (det.duracion) filas.push(["⏱️ Duración", det.duracion]);
    if (det.estrellas) filas.push(["★ Categoría", det.estrellas + " estrellas"]);
    if (det.documento) filas.push(["📜 Norma", det.documento + " (" + (det.revisado || "") + ")"]);
    if (det.precio) filas.push(["💲 Precio", det.precio]);
    if (det.horario) filas.push(["🕑 Horario", horarioES(det.horario)]);
    if (det.capacidad) filas.push(["👥 Capacidad", det.capacidad + " sitios o personas (según la fuente)"]);
    if (det.clase && CLASES[det.clase]) filas.push(["🏷️ Tipo", CLASES[det.clase]]);
    if (det.calle || det.localidad) filas.push(["📍 Dirección", [det.calle, det.localidad].filter(Boolean).join(", ")]);
    if (det.operador) filas.push(["🏢 Administra", det.operador]);
    if (det.reserva && /yes|required|recommended/.test(det.reserva)) filas.push(["📅 Reserva", /required/.test(det.reserva) ? "Obligatoria" : "Recomendada"]);
    if (atractivo) filas.push(["⭐ Atractivo cercano", atractivo.q.nombre + " · " + CR.util.fmtKm(atractivo.d)]);
    function nom(x, def) { return (x.q.nombre || def) + " · " + CR.util.fmtKm(x.d); }
    if (tienda) filas.push(["🛍️ Tienda de pesca u outdoor", nom(tienda, "Tienda")]);
    if (rampa) filas.push(["🚤 Rampa para botes", nom(rampa, "Rampa")]);
    if (dormir) filas.push(["🛏️ Dónde dormir cerca", nom(dormir, "Alojamiento")]);
    if (comer) filas.push(["🍽️ Dónde comer cerca", nom(comer, "Restorán")]);
    if (bencina) filas.push(["⛽ Bencinera más cercana", nom(bencina, "Bencinera")]);
    var OTRO = { bencineras: "⛽ Otra bencinera", alojamiento: "🛏️ Otro alojamiento cerca", comida: "🍽️ Otro restorán cerca", servicios: "🛍️ Otra tienda cerca", trekking: "🥾 Otro sendero cerca" };
    if (otro) filas.push([OTRO[clave] || "⛺ Camping cerca", nom(otro, "Sin nombre")]);

    var hablado = [p.nombre + ".", sub + "."].concat(r);
    if (det.descripcion_es) hablado.push("Nota de la comunidad: " + det.descripcion_es);
    if (det.horario) hablado.push("Horario: " + horarioES(det.horario) + ".");
    if (dormir) hablado.push("Para dormir cerca: " + (dormir.q.nombre || "un alojamiento") + ", a " + kmHablados(dormir.d) + ".");
    if (comer) hablado.push("Para comer cerca: " + (comer.q.nombre || "un restorán") + ", a " + kmHablados(comer.d) + ".");
    if (bencina) hablado.push("Bencinera más cercana a " + kmHablados(bencina.d) + " en línea recta.");
    hablado.push(/openstreetmap\.org/.test(p.fuente || "") ? "Son datos colaborativos de OpenStreetMap: confírmalos antes de ir." : "Confirma los datos antes de ir.");
    return { sub: sub, resumen: r.join(" "), filas: filas, servicios: det.servicios || [], det: det, completo: !!completo, hablado: hablado.join(" "), esPesca: esPesca };
  }

  // Reglas de pesca: solo lo comprobado en documentos oficiales (pesca_reglas por región); si no hay, se manda a Sernapesca.
  var LICENCIA = "https://pescarecreativa.sernapesca.cl/", SERNAPESCA = "https://www.sernapesca.cl/area-trabajo/pesca-recreativa/";
  function bloquePesca(p) {
    var el = CR.util.el, reg = CR.region(p._region || p.region_slug), d = CR.datos[p._region || p.region_slug] || {};
    var caja = el("div", { clase: "reglas-pesca" }, [el("h3", { texto: "🎣 Antes de pescar" })]);
    caja.appendChild(el("p", {}, ["Necesitas ", el("b", { texto: "licencia de pesca recreativa" }), " de Sernapesca. Se compra en línea: ",
      el("a", { href: LICENCIA, target: "_blank", rel: "noopener", texto: "pescarecreativa.sernapesca.cl" }), "."]));
    var reglas = (d.pesca_reglas || []).filter(function (x) { return x && x.texto && CR.util.https(x.fuente); });
    if (reglas.length) {
      reglas.forEach(function (x) {
        caja.appendChild(el("p", {}, [el("b", { texto: "Temporada en " + (reg ? reg.nombre : "la región") + ": " }), x.texto + " ",
          el("a", { href: x.fuente, target: "_blank", rel: "noopener", texto: "(" + x.documento + ", " + (x.revisado || "") + ")" })]));
      });
    } else {
      caja.appendChild(el("p", {}, ["La temporada y las vedas las fija cada región y cambian entre años. Confírmalas en ",
        el("a", { href: SERNAPESCA, target: "_blank", rel: "noopener", texto: "Sernapesca" }), " antes de ir."]));
    }
    return caja;
  }
  function hablaPesca(p) {
    var d = CR.datos[p._region || p.region_slug] || {};
    var t = "Antes de pescar necesitas licencia de pesca recreativa de Sernapesca, que se compra en línea.";
    (d.pesca_reglas || []).forEach(function (x) { t += " Temporada: " + x.texto; });
    if (!(d.pesca_reglas || []).length) t += " Confirma la temporada de la región en Sernapesca.";
    return t;
  }

  // «Hoy en el lugar» solo donde sirve: aire libre (no en bencineras, restoranes ni tiendas).
  function clavePuntoAire(capa) { return !capa || /^(pesca|camping|alojamiento|trekking)$/.test(capa.clave); }
  function fichaPunto(p, capa) {
    var el = CR.util.el, d = datosPunto(p, capa), det = d.det;
    var img = foto(p), cerca = null;
    var enPesca = capa && capa.clave === "pesca";
    var rEnt = radioEntorno(capa ? capa.clave : "");
    // 12-12: sin foto propia, primero la vista satelital del punto exacto; la «foto del entorno» queda de respaldo.
    if (!img) img = satelital(p, capa ? (capa.clave === "destinos" ? p.tipo : capa.clave) : p.tipo);
    if (!img && rEnt) { cerca = destinoConFoto(p, rEnt, enPesca); if (cerca) img = foto({ nombre: cerca.q.nombre, fotos: fotosDe(cerca.q).slice(0, 2) }, cerca.q.nombre + " (" + CR.util.fmtKm(cerca.d) + ")"); }
    var nodos = [img || ilustracion({ tipo: capa ? capa.clave : p.tipo, nombre: p.nombre, detalle: p.detalle }), el("h2", { id: "hoja-titulo", texto: p.nombre || "Sin nombre" }), el("p", { clase: "tipo", texto: d.sub })];
    var deWikidata = /^https:\/\/www\.wikidata\.org\//.test(p.fuente || "");
    // 13-12: lugares agregados a mano (datos/app/lugares_manuales.json) no vienen de OSM: se nombra su fuente real.
    var fuenteManual = /^https?:\/\//.test(p.fuente || "") && !/openstreetmap\.org|wikidata\.org/.test(p.fuente) ? String(p.fuente).replace(/^https?:\/\/(www\.)?/, "").split("/")[0] : "";
    nodos.push(el("p", {}, [el("span", { clase: "etiqueta rev", texto: deWikidata ? "Lago o río: confirma acceso y temporada" : fuenteManual ? "Datos de " + fuenteManual + ": confírmalos antes de ir" : d.completo ? "Datos de OpenStreetMap: confírmalos antes de ir" : "Ficha incompleta: consulta antes de ir" })]));

    controles = null;
    if (hayVoz()) {
      controles = {
        escuchar: el("button", { clase: "boton primario", type: "button", texto: "🔊 Escuchar", onclick: function () { hablar(d.hablado + (d.esPesca ? " " + hablaPesca(p) : "")); } }),
        pausa: el("button", { clase: "boton secundario", type: "button", texto: "⏸ Pausa", onclick: function () {
          if (speechSynthesis.paused) { speechSynthesis.resume(); pintarControles("hablando"); } else { speechSynthesis.pause(); pintarControles("pausa"); }
        } }),
        detener: el("button", { clase: "boton secundario", type: "button", texto: "⏹ Detener", onclick: detener })
      };
      controles.nota = el("p", { clase: "nota", role: "status", hidden: true });
      nodos.push(el("div", { clase: "barra-audio" }, [controles.escuchar, controles.pausa, controles.detener])); nodos.push(controles.nota);
      pintarControles("parado");
    }

    var av7 = CR.bloqueAvisoRuta7 ? CR.bloqueAvisoRuta7(p) : null;  // obras/cortes de la Carretera Austral cerca
    if (av7) nodos.splice(3, 0, av7);
    var cta = botonesDirectos(p, det);
    if (cta) nodos.splice(3, 0, cta); // justo bajo el título: WhatsApp, Llamar, Cómo llegar
    var conv = CR.convenio ? CR.convenio(p) : null;
    if (conv) nodos.splice(3, 0, el("div", { clase: "banda-convenio" }, [el("b", { texto: "Socio Chile Rutas · " + conv.descuento + "% de descuento" }),
      el("span", { texto: (conv.detalle || "Muestra tu Pase Chile Rutas al reservar o pagar.") })]));
    nodos.push(el("p", { clase: "resumen", texto: d.resumen }));
    if (CR.llegar && typeof p.lat === "number" && !/bencineras/.test(capa ? capa.clave : "")) { try { nodos.push(CR.llegar.bloque(p)); } catch (e) { console.error(e); } }
    if (d.servicios.length) {
      nodos.push(el("h3", { texto: "Servicios" }));
      nodos.push(el("ul", { clase: "servicios" }, d.servicios.map(function (s) { return el("li", {}, [el("span", { "aria-hidden": "true", texto: s[1] }), " " + s[0]]); })));
    }
    if (det.combustibles) nodos.push(el("ul", { clase: "servicios" }, det.combustibles.map(function (c) { return el("li", { texto: "⛽ " + c }); })));
    if (det.descripcion_es) nodos.push(el("blockquote", { clase: "nota-comunidad" }, [el("strong", { texto: "Nota de la comunidad: " }), det.descripcion_es]));

    var dl = el("dl", { clase: "datos-ficha" });
    d.filas.forEach(function (f) { dl.appendChild(el("dt", { texto: f[0] })); dl.appendChild(el("dd", { texto: f[1] })); });
    nodos.push(dl);
    if (CR.util.https(det.fuente_regla)) nodos.push(el("p", { clase: "nota" }, ["Fuente oficial: ", el("a", { href: det.fuente_regla, target: "_blank", rel: "noopener", texto: det.documento || "ver documento" }), det.ubicacion_nota ? ". " + det.ubicacion_nota : ""]));
    if (CR.hoy && typeof p.lat === "number" && clavePuntoAire(capa)) { try { nodos.push(CR.hoy.bloque(p, d.esPesca)); } catch (e) { console.error(e); } }
    if (d.esPesca && CR.bloqueEspecies) { try { nodos.push(CR.bloqueEspecies(p)); } catch (e) { console.error(e); } }
    if (d.esPesca) nodos.push(bloquePesca(p));
    if (capa && capa.clave === "trekking") {
      if (det.ubicacion_nota) nodos.push(el("p", { clase: "nota", texto: det.ubicacion_nota }));
      nodos.push(el("p", { clase: "aviso-norma", texto: "Antes de salir: avisa a alguien tu ruta y tu hora de regreso, lleva agua, abrigo e impermeable, y revisa si el parque exige registro o entrada (CONAF)." }));
    }

    var contacto = [];
    if (CR.util.https(det.web)) contacto.push(el("a", { clase: "boton secundario", href: det.web, target: "_blank", rel: "noopener", texto: "🌐 Sitio web" }));
    ["instagram", "facebook"].forEach(function (k) { var u = redSocial(det[k], k + ".com"); if (u) contacto.push(el("a", { clase: "boton secundario", href: u, target: "_blank", rel: "noopener", texto: k === "instagram" ? "Instagram" : "Facebook" })); });
    if (correoValido(det.correo)) contacto.push(el("a", { clase: "boton secundario", href: "mailto:" + det.correo, texto: "✉️ " + det.correo }));
    if (det.telefono) contacto.push(el("a", { clase: "boton secundario", href: "tel:" + det.telefono.split(/[;,/]/)[0].replace(/[^\d+]/g, ""), texto: "📞 " + det.telefono.split(/[;,/]/)[0].trim() }));
    if (/^https:\/\/es\.wikipedia\.org\//.test(det.wikipedia || "")) contacto.push(el("a", { clase: "boton secundario", href: det.wikipedia, target: "_blank", rel: "noopener", texto: "📖 Leer en Wikipedia" }));
    if (contacto.length) { nodos.push(el("h3", { texto: det.agua ? "Más información" : "Contacto" })); nodos.push(el("div", { clase: "acciones" }, contacto)); }

    var fav = el("button", { clase: "boton secundario", type: "button", texto: CR.favoritos && CR.favoritos.es(p) ? "★ Favorito" : "☆ Favorito" });
    fav.addEventListener("click", function () { if (!CR.favoritos) return; var on = CR.favoritos.alternar(p); fav.textContent = on ? "★ Favorito" : "☆ Favorito"; });
    nodos.push(el("div", { clase: "acciones" }, [
      el("a", { clase: "boton primario", href: "https://www.google.com/maps/dir/?api=1&destination=" + CR.destinoLlegar(p), target: "_blank", rel: "noopener", texto: "Cómo llegar" }),
      CR.ruta ? el("button", { clase: "boton secundario", type: "button", texto: "+ Mi ruta", onclick: function () { CR.ruta.agregar(p, capa); } }) : null,
      CR.favoritos ? fav : null,
      el("button", { clase: "boton secundario", type: "button", texto: "Ver en el mapa", onclick: function () { CR.cerrarHoja(); CR.verEnMapa(p); } })
    ].filter(Boolean)));

    // La comunidad de @chilerutas.cl ayuda a completar las fichas (fotos propias, precios, servicios).
    nodos.push(el("div", { clase: "aporte" }, [
      el("p", { texto: capa && CAPAS_CONTACTO[capa.clave] && !tieneContacto(det) ? "¿Es tu negocio? Mándanos tu teléfono o WhatsApp y lo publicamos en esta ficha, sin costo." : "¿Conoces este lugar? Mándanos fotos tuyas, precios o servicios y completamos la ficha." }),
      el("a", { clase: "boton secundario", href: "https://ig.me/m/chilerutas.cl", target: "_blank", rel: "noopener", texto: "Enviar datos por Instagram" })
    ]));
    var fuente = CR.util.https(p.fuente);
    nodos.push(el("p", { clase: "nota" }, deWikidata
      ? ["Distancias en línea recta. Ubicación: Wikidata (CC0) · ", el("a", { href: fuente, target: "_blank", rel: "noopener", texto: "ver en Wikidata" })]
      : fuenteManual ? ["Distancias en línea recta. Ubicación y horario: ", el("a", { href: fuente, target: "_blank", rel: "noopener", texto: fuenteManual })]
      : ["Distancias en línea recta. Datos © colaboradores de OpenStreetMap (ODbL)" + (fuente ? " · " : "."),
        fuente ? el("a", { href: fuente, target: "_blank", rel: "noopener", texto: "ver o corregir en OpenStreetMap" }) : null]));
    CR.abrirHoja(nodos);
  }

  var fichaDestino = fichaCompleta;
  fichaCompleta = function (p, capa) { return capa && capa.clave !== "destinos" ? fichaPunto(p, capa) : fichaDestino(p, capa); };
  CR.fichaCompleta = fichaCompleta;
  CR.fichas = { datosFicha: datosFicha, datosPunto: datosPunto, claveTipo: claveTipo, horarioES: horarioES, enlaceWhatsApp: enlaceWhatsApp,
    ilustracion: ilustracion, satelital: satelital, fotosDe: fotosDe, destinoConFoto: destinoConFoto, radioEntorno: radioEntorno };

  CR.modulos.push({
    nombre: "fichas",
    iniciar: function () {
      if (hayVoz() && speechSynthesis.onvoiceschanged !== undefined) speechSynthesis.onvoiceschanged = function () {};
      var cerrar = CR.cerrarHoja;
      CR.cerrarHoja = function () { if (controles) detener(); controles = null; return cerrar.apply(this, arguments); };
      window.addEventListener("pagehide", function () { if (hayVoz()) speechSynthesis.cancel(); sesionAudio(false); });
    }
  });
})();
