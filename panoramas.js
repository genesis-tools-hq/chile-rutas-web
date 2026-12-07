/* Chile Rutas — «Panoramas para el fin de semana» (portada), foto del entorno para lugares sin foto propia y vista
   Descuentos con protagonismo comercial. Módulo independiente: la app funciona igual si falta.
   Reglas: solo datos reales. Los panoramas salen de lugares de la región con foto propia (Wikimedia Commons) y de
   cálculos hechos en el teléfono (horas de sol); no se inventan eventos. El ahorro del Pase se calcula SOLO con los
   descuentos de convenios reales (datos/cr_convenios.json); mientras no haya, se dice así. */
(function () {
  "use strict";
  var CR = window.CR = window.CR || {};
  CR.modulos = CR.modulos || [];
  var FOTO_OK = /^datos\/fotos\/[a-z0-9-]+\.jpg$/;

  function tieneFoto(p) { return Array.isArray(p.fotos) && p.fotos.some(function (f) { return f && FOTO_OK.test(f.url) && f.autor && f.licencia; }); }
  function fotoDe(p) { return (p.fotos || []).filter(function (f) { return f && FOTO_OK.test(f.url) && f.autor && f.licencia; })[0]; }

  // ---------- foto del entorno ----------
  // Lugar sin foto propia (cabaña, camping, pesca, mirador sin foto; NO restoranes, bencineras ni servicios): foto del atractivo más cercano, SIEMPRE
  // rotulada «Entorno · <lugar>». Nunca se presenta como foto del propio lugar.
  CR.fotoEntorno = function (p, capa) {
    if (!p || typeof p.lat !== "number" || !CR.fichas || !CR.fichas.destinoConFoto) return null;
    if (p._entorno !== undefined) return p._entorno;
    var radio = CR.fichas.radioEntorno ? CR.fichas.radioEntorno(capa) : (capa === "destinos" ? 8 : 10);
    if (!radio) { p._entorno = null; return null; }
    var m = CR.fichas.destinoConFoto(p, radio, capa === "pesca"), r = null;
    if (m) { var f = fotoDe(m.q); if (f) r = { f: f, nombre: m.q.nombre, d: m.d }; }
    p._entorno = r;
    return r;
  };

  // ---------- panoramas del fin de semana ----------
  var MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  function finDeSemana(ahora) {
    var dow = ahora.getDay(), sab = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate(), 12);
    sab.setDate(sab.getDate() + (dow === 0 ? -1 : 6 - dow));
    var dom = new Date(sab); dom.setDate(sab.getDate() + 1);
    return { sab: sab, dom: dom, este: dow === 5 || dow === 6 || dow === 0 };
  }
  function textoFechas(w) {
    var a = w.sab, b = w.dom;
    return a.getMonth() === b.getMonth()
      ? "Sábado " + a.getDate() + " y domingo " + b.getDate() + " de " + MESES[a.getMonth()]
      : "Sábado " + a.getDate() + " de " + MESES[a.getMonth()] + " y domingo " + b.getDate() + " de " + MESES[b.getMonth()];
  }
  function estacion(m) { return m === 11 || m <= 1 ? "verano" : m <= 4 ? "otono" : m <= 7 ? "invierno" : "primavera"; }
  var TEMAS = {
    agua: { re: /playa|lago|laguna/, chip: "Día de agua" },
    cascada: { re: /cascad|salto/, chip: "Cascada" },
    atardecer: { re: /mirador|volc/, chip: "Atardecer" },
    termas: { re: /termas|geiser/, chip: "Aguas calientes" },
    naturaleza: { re: /parque|reserva|monumento|santuario|bosque|glaciar/, chip: "Naturaleza" },
    historia: { re: /fuerte|museo|castillo|faro|iglesia|historia/, chip: "Historia" },
    pesca: { capa: "pesca", chip: "Pesca" }
  };
  var ORDEN = {
    verano: ["agua", "cascada", "atardecer", "pesca", "naturaleza", "historia"],
    otono: ["atardecer", "cascada", "naturaleza", "pesca", "termas", "historia"],
    invierno: ["termas", "historia", "cascada", "atardecer", "naturaleza"],
    primavera: ["cascada", "naturaleza", "pesca", "atardecer", "agua", "historia"]
  };
  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }

  function elegir(d, w, evitar) {
    evitar = evitar || {};
    var semana = Math.floor((w.sab.getTime() - Date.UTC(2026, 0, 3)) / 6048e5), usados = {}, out = [];
    ORDEN[estacion(w.sab.getMonth())].forEach(function (t) {
      if (out.length >= 5) return;
      var tema = TEMAS[t], lista = (d[tema.capa || "destinos"] || []).filter(function (p) {
        return typeof p.lat === "number" && tieneFoto(p) && !usados[p.nombre] && (tema.capa || tema.re.test(String(p.tipo || "")));
      }).sort(function (a, b) { return String(a.nombre).localeCompare(String(b.nombre), "es"); });
      if (!lista.length) return;
      var otros = lista.filter(function (p) { return !evitar[p.nombre]; });
      if (otros.length) lista = otros; // no repetir lo que ya está en «Imperdibles» si hay alternativa
      var p = lista[(semana * 7 + hash(t)) % lista.length];
      usados[p.nombre] = true;
      out.push({ p: p, tema: t, capa: tema.capa || "destinos" });
    });
    return out;
  }
  function hora(t) { return t ? new Date(t).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", hour12: false }) : "—"; }
  function lineaSol(x, w) {
    if (!CR.hoy || !CR.hoy.dia) return "";
    var s = CR.hoy.dia(x.p.lat, x.p.lon, w.sab);
    if (x.tema === "atardecer") return "Puesta de sol el sábado: " + hora(s.puestaSol);
    if (x.tema === "pesca") return "Amanecer del sábado: " + hora(s.salidaSol) + " · confirma la temporada";
    return "Sábado con luz de " + hora(s.salidaSol) + " a " + hora(s.puestaSol);
  }
  function lineaLlegar(p) {
    var e = CR.llegar && CR.llegar.estimacion ? CR.llegar.estimacion(p) : null;
    if (!e) return "";
    if (e.d < 1.5) return "En " + e.c;
    var m = e.min, t = m < 60 ? m + " min" : Math.floor(m / 60) + " h" + (m % 60 ? " " + m % 60 + " min" : "");
    return "Desde " + e.c + " · ~" + t + " en auto";
  }
  function capaDe(clave) { return (CR.CAPAS || []).filter(function (c) { return c.clave === clave; })[0]; }
  function lugarCorto(p) {
    var l = p.lugar || {};
    return l.localidad || (l.cerca_de ? "cerca de " + l.cerca_de : (p.comuna && !/sin dato/i.test(p.comuna) ? p.comuna : ""));
  }

  function tarjetaPanorama(x, w) {
    var el = CR.util.el, p = x.p, f = fotoDe(p), capa = capaDe(x.capa);
    var img = el("img", { src: f.url, alt: "", loading: "lazy", decoding: "async" });
    var b = el("button", { clase: "panorama", type: "button", "aria-label": (p.nombre || "Lugar") + ", ver ficha",
      onclick: function () { CR.fichaCompleta ? CR.fichaCompleta(p, capa) : CR.verEnMapa(p); } }, [
      el("span", { clase: "panorama-foto" }, [img, el("span", { clase: "chip-tema", texto: TEMAS[x.tema].chip })]),
      el("span", { clase: "panorama-texto" }, [
        el("span", { clase: "nombre", texto: p.nombre }),
        lugarCorto(p) ? el("span", { clase: "lugar", texto: lugarCorto(p) }) : null,
        el("span", { clase: "dato" }, [CR.iconoNodo ? CR.iconoNodo("cerca", 15) : null, el("span", { texto: lineaSol(x, w) })]),
        lineaLlegar(p) ? el("span", { clase: "dato" }, [CR.iconoNodo ? CR.iconoNodo("viaje", 15) : null, el("span", { texto: lineaLlegar(p) })]) : null
      ])
    ]);
    img.onerror = function () { b.remove(); };
    return b;
  }

  function pintarPanoramas() {
    var cont = document.getElementById("portada");
    if (!cont) return;
    var viejo = document.getElementById("panoramas");
    if (viejo) viejo.remove();
    var slug = CR.regionActual || (CR.indice && CR.indice.region_gratis), d = CR.datos && CR.datos[slug];
    if (!d) return;
    var evitar = {};
    Array.prototype.forEach.call(cont.querySelectorAll(".destacada .nombre"), function (n) { evitar[n.textContent] = true; });
    var w = finDeSemana(new Date()), lista = elegir(d, w, evitar);
    if (lista.length < 2) return;
    var el = CR.util.el, p0 = lista[0].p;
    var sec = el("section", { clase: "panoramas", id: "panoramas", "aria-labelledby": "panoramas-titulo" }, [
      el("p", { clase: "antetitulo", texto: textoFechas(w) }),
      el("h2", { clase: "titulo-seccion", id: "panoramas-titulo", texto: w.este ? "Panoramas para este fin de semana" : "Panoramas para el fin de semana" }),
      el("div", { clase: "carrusel-destacados carrusel-panoramas" }, lista.map(function (x) { return tarjetaPanorama(x, w); })),
      el("p", { clase: "nota panoramas-nota" }, ["Ideas de la temporada con lugares reales de la región; cambian cada semana. ",
        el("a", { href: "https://www.windy.com/" + p0.lat.toFixed(3) + "/" + p0.lon.toFixed(3) + "?" + p0.lat.toFixed(3) + "," + p0.lon.toFixed(3) + ",9", target: "_blank", rel: "noopener", texto: "Revisa el pronóstico antes de salir ↗" })])
    ]);
    // Va después de «Imperdibles» (destinos destacados) y antes de «Explora».
    var explora = Array.prototype.filter.call(cont.querySelectorAll("h2.titulo-seccion"), function (h) { return /^Explora/.test(h.textContent); })[0];
    cont.insertBefore(sec, explora || null);
  }

  // ---------- Descuentos ----------
  var PRECIO_PASE = 2990; // precio fundador vigente (index.html); en la app de Play no se muestran precios
  function pesos(n) { return "$" + Math.round(n).toLocaleString("es-CL"); }
  function convenios() { return (CR.convenios || []).filter(function (c) { return c && c.nombre && c.descuento > 0; }); }
  var ETIQUETAS = { alojamiento: "Alojamiento", camping: "Camping", comida: "Restoranes", servicios: "Pesca y outdoor", pesca: "Pesca" };

  function calculadora(cs) {
    var el = CR.util.el, prom = cs.reduce(function (a, c) { return a + c.descuento; }, 0) / cs.length;
    var est = { noches: 3, noche: 45000, comidas: 4, comida: 15000 };
    var res = el("div", { clase: "ahorro-resultado", "aria-live": "polite" });
    function campo(k, txt, paso) {
      var i = el("input", { type: "number", inputmode: "numeric", min: "0", step: paso, value: String(est[k]) });
      i.addEventListener("input", function () { est[k] = Math.max(0, Number(i.value) || 0); calc(); });
      return el("label", {}, [el("span", { texto: txt }), i]);
    }
    function calc() {
      var gasto = est.noches * est.noche + est.comidas * est.comida, ahorro = gasto * prom / 100;
      res.textContent = "";
      res.appendChild(el("p", { clase: "ahorro-cifra" }, [el("span", { texto: "Ahorro estimado" }), el("b", { texto: pesos(ahorro) })]));
      res.appendChild(el("p", { clase: "nota", texto: "Con el descuento promedio real de los comercios asociados (" + prom.toFixed(0) + "%) sobre un gasto de " + pesos(gasto) + ". Cada comercio fija sus condiciones." }));
      if (!CR.enPlay && ahorro > 0) res.appendChild(el("p", { clase: "nota", texto: ahorro >= PRECIO_PASE ? "En este viaje el ahorro supera el valor del Pase fundador (" + pesos(PRECIO_PASE) + " al año)." : "El Pase fundador vale " + pesos(PRECIO_PASE) + " al año." }));
    }
    calc();
    return el("div", { clase: "tarjeta ahorro" }, [
      el("h2", { texto: "¿Cuánto ahorras en tu viaje?" }),
      el("div", { clase: "ahorro-campos" }, [campo("noches", "Noches de alojamiento", "1"), campo("noche", "Valor por noche ($)", "1000"), campo("comidas", "Comidas fuera", "1"), campo("comida", "Valor por comida ($)", "1000")]),
      res
    ]);
  }

  function irAlMapa(c) {
    location.hash = "#mapa";
    setTimeout(function () { if (CR.mapa) CR.mapa.setView([c.lat, c.lon], 15); }, 250);
  }

  function pintarDescuentos(cont) {
    var el = CR.util.el, cs = convenios();
    cont.textContent = "";
    var maxD = cs.reduce(function (a, c) { return Math.max(a, c.descuento); }, 0);
    cont.appendChild(el("div", { clase: "desc-hero" }, [
      el("p", { clase: "antetitulo", texto: "Socios del Pase Chile Rutas" }),
      el("h1", { texto: "Descuentos en tu ruta" }),
      el("p", { texto: "Alojamientos, campings, restoranes y tiendas de pesca y outdoor con precio especial para socios del Pase. Muestras tu Pase activo en el teléfono y listo." }),
      cs.length ? el("div", { clase: "desc-cifras" }, [
        el("span", {}, [el("b", { texto: String(cs.length) }), cs.length === 1 ? "comercio" : "comercios"]),
        el("span", {}, [el("b", { texto: maxD + "%" }), "descuento máximo"])
      ]) : el("p", { clase: "desc-estado", texto: "Estamos sumando los primeros comercios. Aquí verás cada descuento y cuánto ahorras con tu Pase." })
    ]));

    if (cs.length) {
      cont.appendChild(calculadora(cs));
      cont.appendChild(el("h2", { clase: "titulo-seccion", texto: "Comercios asociados" }));
      cont.appendChild(el("div", { clase: "lista-convenios" }, cs.slice().sort(function (a, b) { return b.descuento - a.descuento; }).map(function (c) {
        return el("button", { clase: "convenio", type: "button", onclick: function () { irAlMapa(c); } }, [
          el("span", { clase: "convenio-pct", texto: c.descuento + "%" }),
          el("span", { clase: "convenio-txt" }, [el("b", { texto: c.nombre }), el("span", { texto: [ETIQUETAS[c.capa] || "", c.detalle || ""].filter(Boolean).join(" · ") })])
        ]);
      })));
    } else {
      cont.appendChild(el("div", { clase: "tarjeta ahorro vacio" }, [
        el("h2", { texto: "¿Cuánto ahorras en tu viaje?" }),
        el("p", { texto: "La calculadora usa los descuentos reales de cada comercio asociado: se activa con los primeros convenios." })
      ]));
    }

    cont.appendChild(el("h2", { clase: "titulo-seccion", texto: "Dónde aplican" }));
    cont.appendChild(el("div", { clase: "desc-categorias" }, [["alojamiento", "Alojamiento", "Cabañas, hostales y hoteles"], ["camping", "Camping", "Sitios y refugios"], ["comida", "Restoranes", "Cafés y comida local"], ["servicios", "Pesca y outdoor", "Equipos, guías y arriendos"]].map(function (x) {
      return el("div", { clase: "desc-cat" }, [el("span", { clase: "ico", "aria-hidden": "true" }, [CR.iconoNodo ? CR.iconoNodo(x[0], 26) : null]), el("b", { texto: x[1] }), el("span", { texto: x[2] })]);
    })));

    cont.appendChild(el("h2", { clase: "titulo-seccion", texto: "Cómo funciona" }));
    cont.appendChild(el("ol", { clase: "desc-pasos" }, [
      el("li", {}, [el("b", { texto: "Activa tu Pase" }), " en el teléfono con tu código."]),
      el("li", {}, [el("b", { texto: "Busca el sello «Socio Chile Rutas»" }), " en el mapa (filtro «Con descuento») o en Explorar."]),
      el("li", {}, [el("b", { texto: "Muestra el Pase activo" }), " al pagar y aplica el descuento del comercio."])
    ]));

    cont.appendChild(el("div", { clase: "tarjeta desc-negocio" }, [
      el("p", { clase: "antetitulo", texto: "Para negocios turísticos" }),
      el("h2", { texto: "Suma tu negocio a la red" }),
      el("ul", {}, [
        el("li", { texto: "Sello de socio en tu ficha, en el mapa y primero en Explorar." }),
        el("li", { texto: "Llegas a viajeros que ya están en ruta por tu zona." }),
        el("li", { texto: "Tú defines el descuento y sus condiciones." })
      ]),
      el("a", { clase: "boton primario", href: "https://ig.me/m/chilerutas.cl", target: "_blank", rel: "noopener", texto: "Quiero sumarme" })
    ]));
    cont.appendChild(el("p", { clase: "nota centro" }, ["Síguenos en ", el("a", { href: "https://www.instagram.com/chilerutas.cl/", target: "_blank", rel: "noopener", texto: "@chilerutas.cl" }), " · ", el("a", { href: "privacidad.html", texto: "Privacidad" })]));
  }

  // El texto del Pase en la portada no promete descuentos mientras no haya convenios reales.
  function textoPase() {
    var p = document.querySelector(".tarjeta.pase div > p:not([class])");
    if (p && !convenios().length) p.textContent = "Todas las regiones, Mi ruta, fichas con audio y uso sin conexión. Muy pronto, descuentos en comercios asociados.";
  }

  CR.panoramas = { pintar: pintarPanoramas, elegir: elegir, finDeSemana: finDeSemana };
  CR.descuentos = { pintar: pintarDescuentos };

  CR.modulos.push({
    nombre: "panoramas",
    iniciar: function () {
      document.addEventListener("cr:region", function () { setTimeout(pintarPanoramas, 0); });
      setTimeout(pintarPanoramas, 0);
      fetch("datos/cr_convenios.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : { convenios: [] }; }).catch(function () { return { convenios: [] }; })
        .then(function (d) {
          if (!(CR.convenios || []).length) CR.convenios = (d.convenios || []).filter(function (c) { return c && c.nombre && c.descuento > 0; });
          textoPase();
          if (CR.registrarVista) CR.registrarVista("descuentos", pintarDescuentos);
        });
    }
  });
})();
