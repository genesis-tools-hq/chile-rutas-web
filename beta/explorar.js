/* Chile Rutas — listado «Explorar», calculadora de viaje, especies y carnadas, comercios con convenio.
   Módulo independiente: la app funciona igual si falta.
   - Explorar: listado gráfico por categoría (hoteles, cabañas, campings, trekking, pesca, naturaleza, patrimonio…),
     con comercios con convenio primero y su descuento a la vista.
   - Calculadora: distancias y tiempos por camino precalculados (datos/cr_viajes.json, OSRM · OpenStreetMap) y peajes
     troncales de la Ruta 5 (auto, 2026). El precio del combustible lo ajusta el usuario.
   - Especies y carnadas: guía general por tipo de agua y zona, nunca una garantía; la norma manda. */
(function () {
  "use strict";
  var CR = window.CR = window.CR || {};
  CR.modulos = CR.modulos || [];

  function el() { return CR.util.el.apply(null, arguments); }
  function plano(s) { return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); }
  function capaDe(clave) { return (CR.CAPAS || []).filter(function (c) { return c.clave === clave; })[0]; }
  function tieneFoto(p) { return Array.isArray(p.fotos) && p.fotos.some(function (f) { return f && f.url && f.autor && f.licencia; }); }
  function pesos(n) { return "$" + Math.round(n).toLocaleString("es-CL"); }
  function sinDato(v) { return v == null || v === "" || /^\s*sin dato/i.test(String(v)); }

  // ---------- comercios con convenio (datos/cr_convenios.json: solo convenios reales) ----------
  CR.convenios = [];
  CR.convenio = function (p) {
    if (!p || !CR.convenios.length) return null;
    var n = plano(p.nombre);
    return CR.convenios.filter(function (c) {
      return c && plano(c.nombre) === n && typeof c.lat === "number" && CR.util.distanciaKm(p.lat, p.lon, c.lat, c.lon) < 0.6;
    })[0] || null;
  };
  function selloConvenio(c) {
    return el("span", { clase: "sello-convenio", texto: "Socio Chile Rutas · " + c.descuento + "% dcto." });
  }

  // ---------- especies y carnadas ----------
  var CHINOOK = /tolten|allipen|calle-calle|calle calle|valdivia|san pedro|rio bueno|pilmaiquen|rahue|maullin|petrohue|puelo|cochamo|yelcho|futaleufu|palena|cisnes|aysen|simpson|baker|serrano/;
  function enCosta(p) {
    if (/caleta|bahia|muelle|playa|puerto|mar\b|costa|desembocadura/.test(plano(p.nombre))) return true;
    var cerca = false;
    Object.keys(CR.datos).forEach(function (s) {
      (CR.datos[s].destinos || []).forEach(function (q) {
        if (!cerca && /playa|faro/.test(String(q.tipo)) && typeof q.lat === "number" && CR.util.distanciaKm(p.lat, p.lon, q.lat, q.lon) < 3) cerca = true;
      });
    });
    return cerca;
  }
  CR.pescaInfo = function (p) {
    var n = plano(p.nombre), t = String(p.tipo || ""), sur = p.lat <= -35.5, lago = /lago|laguna|embalse/.test(t + " " + n);
    if (enCosta(p) && !/^(lago|laguna|embalse)$/.test(t)) {
      return { zona: "Costa", especies: ["Róbalo", "Corvina", "Pejerrey de mar", "Lenguado"],
        carnadas: ["Carnada natural: camarón, gusano de mar (poliqueto) o trozos de pescado", "Señuelos: jigs y peces artificiales para róbalo y corvina", "Mejores horas: cambio de marea, amanecer y atardecer"] };
    }
    if (sur) {
      var esp = ["Trucha arcoíris", "Trucha café (fario)"];
      if (lago) esp.push("Perca trucha (especie nativa: se recomienda devolverla)");
      if (CHINOOK.test(n) && !lago) esp.push("Salmón chinook (en ríos grandes, en temporada)");
      return { zona: "Aguas del sur", especies: esp, soloArtificial: true,
        carnadas: ["Cucharas giratorias y ondulantes (spinner, cucharilla)", "Moscas: ninfas y streamers (por ejemplo, woolly bugger); moscas secas en verano", "Peces artificiales pequeños (minnow) en lagos"] };
    }
    var e2 = ["Pejerrey argentino", "Carpa"];
    if (/rio|estero/.test(t + " " + n)) e2.push("Trucha arcoíris (en ríos de cordillera)");
    return { zona: "Zona centro y norte", especies: e2,
      carnadas: ["Pejerrey: lombriz o carnada natural pequeña, con boya", "Carpa: masa o maíz", "Truchas: solo señuelos artificiales"] };
  };
  CR.bloqueEspecies = function (p) {
    var info = CR.pescaInfo(p);
    return el("section", { clase: "especies" }, [
      el("h3", { texto: "Qué se pesca aquí" }),
      el("div", { clase: "chips-especies" }, info.especies.map(function (s) { return el("span", { texto: s }); })),
      el("h4", { texto: "Carnadas y señuelos recomendados" }),
      el("ul", {}, info.carnadas.map(function (c) { return el("li", { texto: c }); })),
      info.soloArtificial ? el("p", { clase: "aviso-norma", texto: "Para truchas, salmones y perca trucha la norma de pesca recreativa permite solo señuelos artificiales, sin carnada. Se recomienda pescar con devolución." }) : null,
      el("p", { clase: "nota", texto: "Guía general por tipo de agua y zona (" + info.zona.toLowerCase() + "), no garantiza capturas. Las especies, cuotas y vedas de cada lugar las fija la norma: confírmalas en Sernapesca." })
    ]);
  };

  // ---------- explorar ----------
  var CATEGORIAS = [
    { k: "hoteles", t: "Hoteles", ico: "🏨", capa: "alojamiento", tipos: /^(hotel|motel)$/ },
    { k: "cabanas", t: "Cabañas", ico: "🏡", capa: "alojamiento", tipos: /^(chalet|apartment)$/ },
    { k: "hostales", t: "Hostales", ico: "🛏️", capa: "alojamiento", tipos: /^(hostel|guest_house)$/ },
    { k: "camping", t: "Campings", ico: "⛺", capa: "camping" },
    { k: "trekking", t: "Trekking", ico: "🥾", capa: "trekking" },
    { k: "pesca", t: "Pesca", ico: "🎣", capa: "pesca" },
    { k: "naturaleza", t: "Naturaleza", ico: "🌋", capa: "destinos", tipos: /cascad|salto|termas|geiser|playa|mirador|salar|humedal|dunas|cueva|formacion|^isla$|paisaje|^rio$/ },
    { k: "lagos", t: "Lagos y lagunas", ico: "lago", capa: "destinos", tipos: /^(lago|laguna|embalse)$/ },
    { k: "montana", t: "Cerros, volcanes y nieve", ico: "esqui", capa: "destinos", tipos: /^(cerro|volcan|glaciar|centro_esqui)$/ },
    { k: "parques", t: "Parques y reservas", ico: "🌲", capa: "destinos", tipos: /^(parque_nacional|parque|reserva|monumento_natural|santuario|area_protegida|jardin_botanico)$/ },
    { k: "familia", t: "Zoológicos y entretención", ico: "zoo", capa: "destinos", tipos: /^(zoologico|acuario|parque_entretenciones|parque_acuatico)$/ },
    { k: "patrimonio", t: "Patrimonio y cultura", ico: "🏛️", capa: "destinos", tipos: /fuerte|museo|faro|patrimonio|iglesia|historic|sitio_arqueologico|castillo|ruinas|naufragio|mina_historica|observatorio|^plaza$|^vina$|^atractivo$/ },
    { k: "refugios", t: "Refugios", ico: "🏔️", capa: "alojamiento", tipos: /hut/ },
    { k: "comida", t: "Restoranes", ico: "🍽️", capa: "comida" },
    { k: "tiendas", t: "Tiendas", ico: "🛍️", capa: "servicios" }
  ];
  var estado = { cat: "naturaleza", texto: "", pos: null, mostrar: 25 };

  function itemsDe(cat) {
    var slug = CR.regionActual || (CR.indice && CR.indice.region_gratis), d = CR.datos[slug] || {};
    return (d[cat.capa] || []).filter(function (p) {
      return typeof p.lat === "number" && (!cat.tipos || cat.tipos.test(String(p.tipo || "")));
    });
  }
  function descripcion(p, capa) {
    if (capa.clave === "destinos") return sinDato(p.resumen) ? "" : String(typeof p.resumen === "object" ? p.resumen.texto : p.resumen);
    var det = p.detalle || {};
    if (capa.clave === "trekking" && det.descripcion) return det.descripcion;
    try { return CR.fichas.datosPunto(p, capa).resumen; } catch (e) { return ""; }
  }
  function corto(txt, max) {
    txt = String(txt || "").replace(/\s+/g, " ").trim();
    return txt.length <= max ? txt : txt.slice(0, txt.lastIndexOf(" ", max)) + "…";
  }
  function lugarCorto(p) {
    var l = p.lugar || {};
    return l.localidad || (l.cerca_de ? "cerca de " + l.cerca_de : (!sinDato(p.comuna) ? p.comuna : ""));
  }
  function tarjetaLista(x, cat, capa) {
    var p = x.p, det = p.detalle || {}, conv = CR.convenio(p), wa = CR.fichas && CR.fichas.enlaceWhatsApp ? CR.fichas.enlaceWhatsApp(p, det) : null;
    var f = tieneFoto(p) ? p.fotos[0] : null, ent = !f && CR.fotoEntorno ? CR.fotoEntorno(p, capa.clave) : null;
    if (ent) f = ent.f;
    var mini = el("span", { clase: "lista-foto" + (f ? "" : " sin-foto c-" + capa.clave) + (ent ? " con-entorno" : ""), title: ent ? "Foto del entorno: " + ent.nombre : null });
    function sinFoto() { mini.textContent = ""; mini.appendChild(CR.iconoNodo ? CR.iconoNodo(cat.k, 34) : document.createTextNode(cat.ico)); }
    if (f) { var im = el("img", { src: f.url, alt: "", loading: "lazy", decoding: "async" }); im.onerror = function () { im.remove(); mini.className += " sin-foto c-" + capa.clave; sinFoto(); }; mini.appendChild(im); if (ent) mini.appendChild(el("span", { clase: "marca-entorno", texto: "Entorno" })); }
    else sinFoto();
    var sellos = [];
    if (conv) sellos.push(selloConvenio(conv));
    if (wa) sellos.push(el("span", { clase: "sello wa", texto: "WhatsApp" }));
    if (det.precio) sellos.push(el("span", { clase: "sello", texto: "💲 " + det.precio }));
    if (det.largo_km) sellos.push(el("span", { clase: "sello", texto: det.largo_km + " km" }));
    if (det.dificultad) sellos.push(el("span", { clase: "sello", texto: det.dificultad }));
    if (det.gratis) sellos.push(el("span", { clase: "sello", texto: "Gratis" }));
    if (det.cocina) sellos.push(el("span", { clase: "sello", texto: det.cocina.slice(0, 2).join(", ") }));
    var sub = [CR.util.etiquetaTipo(p.tipo) || capa.nombre, lugarCorto(p), x.d != null ? CR.util.fmtKm(x.d) : null].filter(Boolean).join(" · ");
    var abrir = function () { CR.fichaCompleta ? CR.fichaCompleta(p, capa) : CR.verEnMapa(p); };
    var desc = corto(descripcion(p, capa), 130);
    return el("article", { clase: "item-lista" + (conv ? " con-convenio" : "") }, [
      el("button", { clase: "item-cuerpo", type: "button", "aria-label": (p.nombre || "Lugar") + ", ver ficha", onclick: abrir }, [
        mini,
        el("span", { clase: "item-texto" }, [
          el("span", { clase: "nombre", texto: p.nombre || capa.nombre }),
          el("span", { clase: "sub", texto: sub }),
          desc ? el("span", { clase: "desc", texto: desc }) : null,
          sellos.length ? el("span", { clase: "sellos" }, sellos) : null
        ])
      ]),
      el("div", { clase: "item-acciones" }, [
        el("button", { clase: "mini", type: "button", onclick: function () { CR.verEnMapa(p); } }, [CR.iconoNodo ? CR.iconoNodo("mapa", 15) : "", "Mapa"]),
        el("a", { clase: "mini", href: "https://www.google.com/maps/dir/?api=1&destination=" + CR.destinoLlegar(p), target: "_blank", rel: "noopener" }, [CR.iconoNodo ? CR.iconoNodo("ruta", 15) : "", "Cómo llegar"]),
        wa ? el("a", { clase: "mini wa", href: wa, target: "_blank", rel: "noopener", texto: "WhatsApp" }) : null
      ])
    ]);
  }
  // Orden sin ubicación (11-12): lo conocido y con foto primero, no por abecedario (antes salía «La Plaza», una laguna
  // de 27 ha, antes que el lago General Carrera). Foto propia > foto del entorno > artículo de Wikipedia > Wikidata >
  // descripción real > verificado; a igualdad, el más grande (lagos con superficie calculada).
  function relevancia(p, clave) {
    var fu = (p.fuentes || []).join(" "), res = sinDato(p.resumen) ? "" : String(p.resumen);
    var r = (tieneFoto(p) ? 64 : (CR.fotoEntorno && CR.fotoEntorno(p, clave) ? 16 : 0))
      + (p.resumen_fuente || /wikipedia\.org/.test(fu) ? 8 : 0) + (/^wd-/.test(p.id || "") || /wikidata\.org/.test(fu) ? 4 : 0)
      + (res && !/^Superficie aproximada/.test(res) ? 2 : 0) + (p.verificado ? 1 : 0);
    var ha = /([\d.]+)\s*ha\b/.exec(res);
    return r + (ha ? Math.min(0.99, Math.log10(1 + parseFloat(ha[1].replace(/\./g, ""))) / 7) : 0);
  }
  function pintarExplorar(cont) {
    cont.textContent = "";
    var slug = CR.regionActual || (CR.indice && CR.indice.region_gratis), reg = CR.region(slug);
    if (!CR.datos[slug]) {
      cont.appendChild(el("p", { clase: "nota", texto: "Cargando " + (reg ? reg.nombre : "la región") + "…" }));
      CR.cargarRegion(slug).then(function () { pintarExplorar(cont); }).catch(function () {});
      return;
    }
    cont.appendChild(el("div", { clase: "explorar-cabeza" }, [
      el("h1", { texto: "Explorar " + (reg ? reg.nombre : "") }),
      el("button", { clase: "chip-region claro", type: "button", texto: "Cambiar región", onclick: function () { CR.elegirRegion(); } })
    ]));
    var cats = CATEGORIAS.map(function (c) { return { c: c, n: itemsDe(c).length }; }).filter(function (x) { return x.n; });
    if (!cats.some(function (x) { return x.c.k === estado.cat; }) && cats.length) estado.cat = cats[0].c.k;
    var fila = el("div", { clase: "chips-categorias", role: "tablist" }, cats.map(function (x) {
      return el("button", { clase: "chip-cat", type: "button", role: "tab", "aria-selected": String(x.c.k === estado.cat),
        onclick: function () { estado.cat = x.c.k; estado.mostrar = 25; pintarExplorar(cont); } },
        [el("span", { clase: "ico-chip", "aria-hidden": "true" }, [CR.iconoNodo ? CR.iconoNodo(x.c.k, 18) : x.c.ico]), x.c.t, el("small", { texto: String(x.n) })]);
    }));
    cont.appendChild(fila);
    var activa = fila.querySelector('[aria-selected="true"]');
    if (activa) setTimeout(function () { fila.scrollLeft = Math.max(0, activa.offsetLeft - 24); }, 0);
    var buscador = el("input", { clase: "buscar-lista", type: "search", placeholder: "Filtrar por nombre o lugar…", value: estado.texto, "aria-label": "Filtrar el listado" });
    var cerca = el("button", { clase: "boton secundario cerca-btn" + (estado.pos ? " activo" : ""), type: "button", texto: estado.pos ? "Ordenado por cercanía" : "Ordenar por cercanía" });
    cerca.addEventListener("click", function () {
      if (estado.pos) { estado.pos = null; pintarExplorar(cont); return; }
      if (!("geolocation" in navigator)) return;
      cerca.textContent = "Buscando tu ubicación…";
      navigator.geolocation.getCurrentPosition(function (pos) { estado.pos = { lat: pos.coords.latitude, lon: pos.coords.longitude }; pintarExplorar(cont); },
        function () { cerca.textContent = "No pudimos obtener tu ubicación"; }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 });
    });
    cont.appendChild(el("div", { clase: "explorar-filtros" }, [buscador, cerca]));
    var lista = el("div", { clase: "lista-explorar" });
    cont.appendChild(lista);
    var cat = CATEGORIAS.filter(function (c) { return c.k === estado.cat; })[0], capa = capaDe(cat ? cat.capa : "destinos");
    function render() {
      lista.textContent = "";
      if (!cat || !capa) return;
      var q = plano(estado.texto);
      var xs = itemsDe(cat).filter(function (p) { return !q || plano(p.nombre + " " + lugarCorto(p) + " " + (p.tipo || "")).indexOf(q) >= 0; })
        .map(function (p) { return { p: p, d: estado.pos ? CR.util.distanciaKm(estado.pos.lat, estado.pos.lon, p.lat, p.lon) : null, conv: CR.convenio(p) }; });
      xs.forEach(function (x) { x.r = relevancia(x.p, capa.clave); });
      xs.sort(function (a, b) {
        return (!!b.conv - !!a.conv) || (estado.pos ? a.d - b.d : 0) || (b.r - a.r) || String(a.p.nombre).localeCompare(String(b.p.nombre), "es");
      });
      var convs = xs.filter(function (x) { return x.conv; }).length;
      lista.appendChild(el("p", { clase: "lista-cuenta", texto: xs.length + " " + cat.t.toLowerCase() + (convs ? " · " + convs + " con descuento para socios" : "") }));
      xs.slice(0, estado.mostrar).forEach(function (x) { lista.appendChild(tarjetaLista(x, cat, capa)); });
      if (xs.length > estado.mostrar) {
        lista.appendChild(el("button", { clase: "boton secundario ancho", type: "button", texto: "Ver más (" + (xs.length - estado.mostrar) + ")",
          onclick: function () { estado.mostrar += 25; render(); } }));
      }
      if (!xs.length) lista.appendChild(el("p", { clase: "nota", texto: "No hay resultados con ese filtro." }));
    }
    var tmr = null;
    buscador.addEventListener("input", function () { estado.texto = buscador.value; clearTimeout(tmr); tmr = setTimeout(function () { estado.mostrar = 25; render(); }, 200); });
    render();
  }

  // ---------- calculadora de viaje ----------
  var viajes = null, cargaViajes = null;
  function datosViajes() {
    if (viajes) return Promise.resolve(viajes);
    cargaViajes = cargaViajes || fetch("datos/cr_viajes.json", { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error("viajes"); return r.json(); })
      .then(function (d) { viajes = d; return d; });
    return cargaViajes;
  }
  var pref = { origen: "Santiago", destino: null, rend: 12, precio: 1540, ida: false, personas: 1 };
  try { var g = JSON.parse(localStorage.getItem("cr_viaje") || "null"); if (g) Object.keys(pref).forEach(function (k) { if (g[k] != null) pref[k] = g[k]; }); } catch (e) { /* sin almacenamiento */ }
  function guardar() { try { localStorage.setItem("cr_viaje", JSON.stringify({ origen: pref.origen, rend: pref.rend, precio: pref.precio, ida: pref.ida, personas: pref.personas })); } catch (e) { /* nada */ } }

  CR.calcularViaje = function (v, o, dname, opc) {
    var ci = v.ciudades.map(function (c) { return c.n; }), i = ci.indexOf(o), j = ci.indexOf(dname);
    if (i < 0 || j < 0 || i === j) return null;
    var km = v.km[i][j], min = v.min[i][j];
    if (km == null) return null;
    var a = v.ciudades[i], b = v.ciudades[j], lo = Math.min(a.eje, b.eje), hi = Math.max(a.eje, b.eje);
    var plazas = v.plazas.filter(function (p) { return p.eje > lo && p.eje < hi; });
    var peajes = plazas.reduce(function (s, p) { return s + p.precio; }, 0);
    var extra = opc.extraKm || 0, kmT = km + extra, litros = kmT / Math.max(1, opc.rend), comb = litros * opc.precio;
    var veces = opc.ida ? 2 : 1;
    var notas = [a.nota, b.nota].filter(Boolean);
    if (/^Santiago$/.test(o) || /^Santiago$/.test(dname)) notas.push("En Santiago hay autopistas urbanas con TAG: su costo depende de la ruta y el horario y no está incluido.");
    return { km: kmT, min: min + Math.round(extra / 40 * 60), litros: litros, comb: comb, plazas: plazas, peajes: peajes, total: (comb + peajes) * veces, veces: veces, notas: notas, origen: a, destino: b };
  };

  function pintarViaje(cont) {
    cont.textContent = "";
    cont.appendChild(el("h1", { texto: "Calcula tu viaje" }));
    cont.appendChild(el("p", { clase: "nota", texto: "Kilómetros, tiempo, combustible y peajes de la Ruta 5 para un auto. Ajusta tu rendimiento y el precio de la bencina." }));
    var cuerpo = el("div", { clase: "viaje" });
    cont.appendChild(cuerpo);
    datosViajes().then(function (v) {
      var nombres = v.ciudades.map(function (c) { return c.n; }).sort(function (a, b) { return a.localeCompare(b, "es"); });
      if (CR._viajeDestino && nombres.indexOf(CR._viajeDestino.ciudad) >= 0) { pref.destino = CR._viajeDestino.ciudad; }
      if (!pref.destino) {
        var slug = CR.regionActual || (CR.indice && CR.indice.region_gratis);
        pref.destino = { "los-rios": "Valdivia", "los-lagos": "Puerto Montt", "la-araucania": "Temuco", "biobio": "Concepción", "nuble": "Chillán", "maule": "Talca",
          "o-higgins": "Rancagua", "valparaiso": "Valparaíso", "coquimbo": "La Serena", "atacama": "Copiapó", "antofagasta": "Antofagasta",
          "tarapaca": "Iquique", "arica-y-parinacota": "Arica", "aysen": "Coyhaique", "magallanes": "Punta Arenas" }[slug] || "Osorno";
      }
      function sel(valor, al) {
        var s = el("select", {}, nombres.map(function (n) { var o = el("option", { value: n, texto: n }); if (n === valor) o.selected = true; return o; }));
        s.addEventListener("change", function () { al(s.value); calc(); });
        return s;
      }
      function num(valor, paso, al) {
        var i = el("input", { type: "number", inputmode: "decimal", min: "1", step: paso, value: String(valor) });
        i.addEventListener("input", function () { var x = parseFloat(i.value); if (x > 0) { al(x); calc(); } });
        return i;
      }
      var sO = sel(pref.origen, function (x) { pref.origen = x; guardar(); }), sD = sel(pref.destino, function (x) { pref.destino = x; CR._viajeDestino = null; });
      var invertir = el("button", { clase: "invertir", type: "button", "aria-label": "Invertir origen y destino", texto: "⇅",
        onclick: function () { var t = pref.origen; pref.origen = pref.destino; pref.destino = t; sO.value = pref.origen; sD.value = pref.destino; CR._viajeDestino = null; guardar(); calc(); } });
      var ida = el("input", { type: "checkbox" }); ida.checked = !!pref.ida;
      ida.addEventListener("change", function () { pref.ida = ida.checked; guardar(); calc(); });
      cuerpo.appendChild(el("div", { clase: "viaje-form" }, [
        el("div", { clase: "od" }, [el("label", {}, [el("span", { texto: "Desde" }), sO]), invertir, el("label", {}, [el("span", { texto: "Hasta" }), sD])]),
        el("div", { clase: "parametros" }, [
          el("label", {}, [el("span", { texto: "Rendimiento (km/l)" }), num(pref.rend, "0.5", function (x) { pref.rend = x; guardar(); })]),
          el("label", {}, [el("span", { texto: "Bencina ($/litro)" }), num(pref.precio, "10", function (x) { pref.precio = x; guardar(); })]),
          el("label", {}, [el("span", { texto: "Personas" }), num(pref.personas, "1", function (x) { pref.personas = Math.round(x); guardar(); })])
        ]),
        el("label", { clase: "check" }, [ida, el("span", { texto: "Ida y vuelta" })]),
        el("a", { clase: "enlace-precio", href: v.fuentes.combustible_url, target: "_blank", rel: "noopener", texto: "Ver el precio de la bencina hoy en tu zona ↗" }),
        el("p", { clase: "nota", texto: "Valor inicial de referencia: promedio nacional de noviembre de 2026 (≈ $1.537/l, GlobalPetrolPrices). Ajústalo al de tu bencinera." })
      ]));
      var res = el("div", { clase: "viaje-resultado", "aria-live": "polite" });
      cuerpo.appendChild(res);
      cuerpo.appendChild(el("p", { clase: "nota", texto: "Distancias y tiempos: " + v.fuentes.distancias + ". Peajes: " + v.fuentes.peajes + ". Son estimaciones: los peajes laterales, el TAG urbano, los transbordadores y el estacionamiento no están incluidos." }));
      function fila(t, val, sub) { return el("div", { clase: "fila-viaje" }, [el("span", { texto: t }), el("b", { texto: val }), sub ? el("small", { texto: sub }) : null]); }
      function calc() {
        res.textContent = "";
        var extra = CR._viajeDestino && CR._viajeDestino.ciudad === pref.destino ? CR._viajeDestino.km : 0;
        var r = CR.calcularViaje(v, pref.origen, pref.destino, { rend: pref.rend, precio: pref.precio, ida: pref.ida, extraKm: extra });
        if (!r) { res.appendChild(el("p", { clase: "nota", texto: "Elige dos ciudades distintas." })); return; }
        var h = Math.floor(r.min / 60), m = r.min % 60;
        var por = r.total / Math.max(1, pref.personas);
        res.appendChild(el("div", { clase: "viaje-total" }, [
          el("span", { texto: pref.ida ? "Total ida y vuelta" : "Total solo ida" }),
          el("b", { texto: pesos(r.total) }),
          pref.personas > 1 ? el("small", { texto: pesos(por) + " por persona (" + pref.personas + ")" }) : null
        ]));
        var tramo = CR._viajeDestino && extra ? " (incluye ~" + Math.round(extra) + " km hasta " + CR._viajeDestino.nombre + ")" : "";
        res.appendChild(fila("🛣️ Distancia", Math.round(r.km).toLocaleString("es-CL") + " km" + (r.veces > 1 ? " por tramo" : ""), tramo || null));
        res.appendChild(fila("⏱️ Manejando", (h ? h + " h " : "") + m + " min", "sin paradas"));
        res.appendChild(fila("⛽ Combustible", pesos(r.comb * r.veces), Math.round(r.litros * r.veces) + " litros a " + pesos(pref.precio) + "/l"));
        var det = el("details", { clase: "plazas" }, [el("summary", {}, [el("span", { texto: "🚧 Peajes troncales" }), el("b", { texto: pesos(r.peajes * r.veces) }),
          el("small", { texto: r.plazas.length + " plaza" + (r.plazas.length === 1 ? "" : "s") + (r.veces > 1 ? " por tramo" : "") })])]);
        if (r.plazas.length) det.appendChild(el("ul", {}, r.plazas.map(function (p) { return el("li", {}, [el("span", { texto: p.n }), el("b", { texto: pesos(p.precio) })]); })));
        res.appendChild(det);
        r.notas.forEach(function (n) { res.appendChild(el("p", { clase: "aviso-viaje", texto: n })); });
      }
      calc();
    }).catch(function () { cuerpo.appendChild(el("p", { clase: "nota", texto: "No pudimos cargar los datos de viaje. Revisa tu conexión." })); });
  }
  // Desde una ficha: «¿Cuánto cuesta llegar?» con la ciudad de referencia más cercana y los km que faltan.
  CR.viajeHasta = function (p) {
    var e = CR.llegar && CR.llegar.estimacion ? CR.llegar.estimacion(p) : null;
    CR._viajeDestino = e ? { ciudad: e.c, km: e.d < 1.5 ? 0 : e.vial, nombre: p.nombre || "el lugar" } : null;
    if (CR.cerrarHoja) CR.cerrarHoja();
    location.hash = "#viaje";
  };

  CR.modulos.push({
    nombre: "explorar",
    iniciar: function () {
      fetch("datos/cr_convenios.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : { convenios: [] }; })
        .then(function (d) {
          CR.convenios = (d.convenios || []).filter(function (c) { return c && c.nombre && c.descuento > 0; });
          if (CR.convenios.length && CR.aplicarFiltrosMapa) CR.aplicarFiltrosMapa();  // marcadores dorados en el mapa
        })
        .catch(function () {});
      if (CR.registrarVista) {
        CR.registrarVista("explorar", pintarExplorar);
        CR.registrarVista("viaje", pintarViaje);
      }
      document.addEventListener("cr:region", function () {
        var v = document.getElementById("vista-explorar");
        if (v && !v.hidden) pintarExplorar(v);
      });
    }
  });
  CR.explorar = { categorias: CATEGORIAS, pintar: pintarExplorar, estado: estado };
})();
