/* Chile Rutas — parte 2/5: acceso con código, buscador y favoritos.
   Acceso sin cuentas: las regiones pagadas se publican CIFRADAS (AES-GCM). Cada código del Pase desbloquea la llave
   de contenido (PBKDF2-SHA256 + AES-GCM, archivo datos/cr_llaves.json). La llave queda solo en este dispositivo.
   Límite honesto: quien tiene un código válido puede extraer los datos o compartir el código; no hay cuentas que lo
   impidan. Sin código, los datos pagados no se pueden leer. Los códigos NO están en este archivo ni en la app. */
(function () {
  "use strict";
  var CR = window.CR = window.CR || {};
  CR.modulos = CR.modulos || [];

  var CONFIG = window.CR_CONFIG = window.CR_CONFIG || {};
  if (CONFIG.enlaceCompra == null) CONFIG.enlaceCompra = "";     // vacío: la venta muestra «Muy pronto»
  var CLAVE_K = "cr_pase_k", CLAVE_DESDE = "cr_pase_desde", CLAVE_FAV = "cr_favoritos";
  var ALFABETO = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

  function leer(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function escribir(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function b64aBytes(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  function bytesAB64(u) { var s = ""; u = new Uint8Array(u); for (var i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); }
  function hayCripto() { return !!(window.crypto && crypto.subtle && window.isSecureContext !== false); }

  function normalizar(c) {
    c = String(c || "").toUpperCase().replace(/O/g, "0").replace(/[IL]/g, "1").replace(/U/g, "V");
    var out = "";
    for (var i = 0; i < c.length; i++) if (ALFABETO.indexOf(c[i]) >= 0) out += c[i];
    return out;
  }
  CR.normalizarCodigo = normalizar;

  // ---------- llave de contenido ----------
  var llaves = null, llaveK = null;
  function cargarLlaves() {
    if (llaves) return Promise.resolve(llaves);
    return fetch("datos/cr_llaves.json", { cache: "no-cache" }).then(function (r) {
      if (!r.ok) throw new Error("llaves " + r.status);
      return r.json();
    }).then(function (j) { llaves = j; return j; });
  }
  function importarK(bytes) { return crypto.subtle.importKey("raw", bytes, { name: "AES-GCM" }, false, ["decrypt"]); }
  function descifrar(clave, iv, datos, aad) {
    var alg = { name: "AES-GCM", iv: iv };
    if (aad) alg.additionalData = new TextEncoder().encode(aad);
    return crypto.subtle.decrypt(alg, clave, datos);
  }
  // true/false solo cuando el archivo de llaves se pudo leer. Si falla la red, RECHAZA (no responde «false»):
  // un corte de señal nunca debe borrar el Pase del teléfono (bug del 11-12: el tester quedaba sin regiones).
  function verificarK(k) {
    return cargarLlaves().then(function (j) {
      return descifrar(k, b64aBytes(j.verificador.n), b64aBytes(j.verificador.c), null)
        .then(function (txt) { return new TextDecoder().decode(txt) === "chile-rutas"; }, function () { return false; });
    });
  }
  function obtenerK() {
    if (llaveK) return Promise.resolve(llaveK);
    var g = leer(CLAVE_K);
    if (!g || !hayCripto()) return Promise.reject(new Error("sin pase"));
    return importarK(b64aBytes(g)).then(function (k) {
      return verificarK(k).then(function (ok) {
        if (!ok) { escribir(CLAVE_K, null); throw new Error("pase caducado"); }
        llaveK = k; return k;
      });
    });
  }

  // Verificación por código: deriva la llave del código y prueba cada entrada (la búsqueda no revela qué códigos existen).
  CR.verificarCodigo = CR.verificarCodigo || function (codigo) {
    var c = normalizar(String(codigo || "").replace(/^.*pase=/i, ""));  // también acepta el enlace personal pegado entero
    if (c.length < 12) return Promise.resolve(false);
    if (!hayCripto()) return Promise.reject(new Error("Este navegador no permite validar el código. Abre la app con https."));
    return cargarLlaves().then(function (j) {
      return crypto.subtle.importKey("raw", new TextEncoder().encode(c), "PBKDF2", false, ["deriveBits"]).then(function (base) {
        return crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: b64aBytes(j.sal), iterations: j.iteraciones }, base, 256);
      }).then(function (bits) {
        return crypto.subtle.importKey("raw", bits, { name: "AES-GCM" }, false, ["decrypt"]);
      }).then(function (kek) {
        var i = 0;
        function siguiente() {
          if (i >= j.entradas.length) return false;
          var e = j.entradas[i++];
          return descifrar(kek, b64aBytes(e.n), b64aBytes(e.c), "cr-llave").then(function (k) { return new Uint8Array(k); }, siguiente);
        }
        return siguiente();
      });
    }).then(function (kBytes) {
      if (!kBytes) return false;
      return importarK(kBytes).then(function (k) {
        return verificarK(k).then(function (ok) {
          if (!ok) return false;
          llaveK = k;
          escribir(CLAVE_K, bytesAB64(kBytes));
          escribir(CLAVE_DESDE, new Date().toISOString().slice(0, 10));
          return true;
        });
      });
    });
  };

  // Datos cifrados de una región: [12 bytes iv][AES-GCM(json)], con el slug como dato asociado.
  function cargarCifrado(r) {
    return obtenerK().then(function (k) {
      return fetch("datos/" + r.archivo, { cache: "no-cache" }).then(function (resp) {
        if (!resp.ok) throw new Error(r.archivo + ": " + resp.status);
        return resp.arrayBuffer();
      }).then(function (buf) {
        var u = new Uint8Array(buf);
        return descifrar(k, u.slice(0, 12), u.slice(12), r.slug);
      });
    }).then(function (txt) { return JSON.parse(new TextDecoder().decode(txt)); });
  }

  function tienePase() { return !!leer(CLAVE_K); }

  // Enlace personal de activación: …/#pase=XXXX-XXXX-XXXX. El código viaja en el fragmento (el navegador no lo envía al
  // servidor) y se borra de la barra de direcciones apenas se lee, antes de que la app use el # para navegar.
  var codigoEnlace = null, traspaso = null;
  // Mudanza desde la dirección antigua (genesis-tools-hq.github.io/chilerutas/ → chile-rutas.cl, 07-12-2026): la página
  // antigua envía en el fragmento el Pase ya activado y los favoritos de ese teléfono; se valida contra el verificador.
  (function () {
    var m = /^#traspaso=([A-Za-z0-9_-]+)$/.exec(location.hash || "");
    if (!m) return;
    try { traspaso = JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g, "+").replace(/_/g, "/"))))); } catch (e) { traspaso = null; }
    try { history.replaceState(null, "", location.pathname + location.search + "#inicio"); } catch (e) { location.hash = "#inicio"; }
  })();
  (function () {
    var m = /^#pase=([A-Za-z0-9-]{12,24})$/.exec(location.hash || "");
    if (!m) return;
    codigoEnlace = m[1];
    try { history.replaceState(null, "", location.pathname + location.search + "#inicio"); } catch (e) { location.hash = "#inicio"; }
  })();
  // La tarjeta del Pase en el inicio cambia cuando el Pase está activo en el teléfono.
  function estadoPortada() {
    var activo = tienePase();
    document.body.classList.toggle("con-pase", activo);
    document.querySelectorAll('[data-accion="desbloquear"]').forEach(function (b) { b.textContent = activo ? "Ver mi Pase" : "Desbloquear Chile completo"; });
  }
  function recibirTraspaso() {
    var t = traspaso; traspaso = null;
    if (!t || typeof t !== "object") return;
    if (Array.isArray(t.fav) && t.fav.length) {
      var l = listaFav(), vistos = {};
      l.forEach(function (x) { vistos[JSON.stringify(x)] = 1; });
      t.fav.forEach(function (x) { if (!vistos[JSON.stringify(x)]) l.push(x); });
      escribir(CLAVE_FAV, JSON.stringify(l.slice(0, 200)));
    }
    if (typeof t.k !== "string" || tienePase() || !hayCripto()) return;
    var kb;
    try { kb = b64aBytes(t.k); } catch (e) { return; }
    importarK(kb).then(function (k) {
      return verificarK(k).then(function (ok) {
        if (!ok) return;
        llaveK = k;
        escribir(CLAVE_K, t.k);
        escribir(CLAVE_DESDE, /^\d{4}-\d{2}-\d{2}$/.test(t.desde || "") ? t.desde : new Date().toISOString().slice(0, 10));
        estadoPortada();
        CR.pintarRegiones && CR.pintarRegiones();
        document.dispatchEvent(new CustomEvent("cr:pase", { detail: { activo: true } }));
        CR.aviso && CR.aviso("Chile Rutas ahora está en chile-rutas.cl. Tu Pase sigue activo en este teléfono.");
      });
    }).catch(function () {});
  }
  function activarDesdeEnlace() {
    recibirTraspaso();
    if (!codigoEnlace) return;
    var c = codigoEnlace; codigoEnlace = null;
    if (tienePase()) { CR.aviso && CR.aviso("Tu Pase ya estaba activo en este teléfono. Todas las regiones están abiertas."); return; }
    CR.verificarCodigo(c).then(function (ok) {
      if (!ok) { CR.aviso && CR.aviso("El enlace de activación no es válido."); return; }
      CR.pintarRegiones && CR.pintarRegiones();
      document.dispatchEvent(new CustomEvent("cr:pase", { detail: { activo: true } }));
      CR.aviso && CR.aviso("¡Listo! Pase activo en este teléfono: las 16 regiones están abiertas.");
    }).catch(function () { CR.aviso && CR.aviso("No pudimos activar el Pase desde el enlace. Ingresa el código a mano."); });
  }

  // ---------- hoja del Pase ----------
  function pedirCodigo() {
    var el = CR.util.el;
    var entrada = el("input", { id: "codigo-pase", type: "text", inputmode: "text", autocomplete: "off", autocapitalize: "characters",
      spellcheck: "false", placeholder: "XXXX-XXXX-XXXX", "aria-label": "Código del Pase", maxlength: "24", clase: "campo-codigo" });
    var msg = el("p", { clase: "nota", role: "status", "aria-live": "polite" });
    var boton = el("button", { clase: "boton primario", type: "submit", texto: "Activar código" });
    var form = el("form", { clase: "form-codigo" }, [el("label", { "for": "codigo-pase", texto: "¿Ya tienes tu código?" }), entrada, boton, msg]);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!entrada.value.trim()) { msg.textContent = "Escribe tu código."; entrada.focus(); return; }
      boton.disabled = true; msg.textContent = "Revisando el código…";
      CR.verificarCodigo(entrada.value).then(function (ok) {
        boton.disabled = false;
        if (!ok) { msg.textContent = "Ese código no es válido. Revisa que esté completo (12 letras y números)."; return; }
        CR.cerrarHoja();
        CR.pintarRegiones && CR.pintarRegiones();
        document.dispatchEvent(new CustomEvent("cr:pase", { detail: { activo: true } }));
        CR.aviso("¡Listo! Tu Pase Chile Rutas quedó activo en este teléfono. Ya puedes abrir las 16 regiones.");
      }).catch(function (err) { boton.disabled = false; msg.textContent = (err && err.message) || "No pudimos revisar el código. Inténtalo de nuevo."; });
    });
    var compra = CONFIG.enlaceCompra && CR.util.https(CONFIG.enlaceCompra)
      ? el("a", { clase: "boton primario", href: CONFIG.enlaceCompra, target: "_blank", rel: "noopener", texto: "Comprar el Pase" })
      : el("div", { clase: "tarjeta aviso" }, [
          el("p", {}, [el("b", { texto: "Venta muy pronto." }), " Mientras tanto, pídelo por mensaje a @chilerutas.cl."]),
          el("a", { clase: "boton secundario", href: "https://ig.me/m/chilerutas.cl", target: "_blank", rel: "noopener", texto: "Escribir a @chilerutas.cl" })
        ]);
    var nodos = CR.enPlay ? [
      // App de Google Play: sin precios ni enlaces de compra externos; solo se canjea un código ya obtenido.
      el("h2", { id: "hoja-titulo", texto: "Pase Chile Rutas" }),
      el("p", { texto: "Ingresa el código de tu Pase para abrir las 16 regiones en este teléfono." }),
      form,
      el("p", { clase: "nota", texto: "Sin cuentas ni contraseñas: el código se guarda solo en este teléfono. En iPhone, la app instalada en la pantalla de inicio no comparte datos con Safari: si activaste el Pase en Safari, ingresa el código aquí otra vez." })
    ] : [
      el("h2", { id: "hoja-titulo", texto: "Pase Chile Rutas" }),
      el("p", { texto: "Desbloquea las 16 regiones de Chile, con Mi ruta, fichas que se escuchan, uso sin conexión y descuentos en comercios de la red." }),
      el("p", { clase: "precio" }, [el("b", { texto: "$2.990 al año" }), " para los primeros 500 socios fundadores. Después, $7.990 al año."]),
      compra, form,
      el("p", { clase: "nota", texto: "Sin cuentas ni contraseñas: el código se guarda solo en este teléfono. En iPhone, la app instalada en la pantalla de inicio no comparte datos con Safari: si activaste el Pase en Safari, ingresa el código aquí otra vez." })
    ];
    if (tienePase()) {
      nodos = [el("h2", { id: "hoja-titulo", texto: "Tu Pase está activo" }),
        el("p", { texto: "Activado el " + (leer(CLAVE_DESDE) || "—") + " en este teléfono. Todas las regiones están abiertas." }),
        el("div", { clase: "acciones" }, [
          el("button", { clase: "boton primario", type: "button", texto: "Elegir región", onclick: function () { CR.cerrarHoja(); CR.elegirRegion(); } }),
          el("button", { clase: "boton secundario", type: "button", texto: "Quitar el Pase de este teléfono", onclick: function () {
            escribir(CLAVE_K, null); llaveK = null; CR.cerrarHoja(); CR.pintarRegiones && CR.pintarRegiones();
            document.dispatchEvent(new CustomEvent("cr:pase", { detail: { activo: false } }));
          } })
        ])];
    }
    CR.abrirHoja(nodos);
    if (!tienePase()) setTimeout(function () { try { entrada.focus({ preventScroll: true }); } catch (e) {} }, 60);
  }

  CR.acceso = {
    desbloqueada: function () { return tienePase(); },
    tienePase: tienePase,
    pedirCodigo: pedirCodigo,
    cargarCifrado: cargarCifrado,
    // Para las pruebas: olvida lo leído en memoria (como al reabrir la app), sin tocar el Pase guardado.
    _olvidarMemoria: function () { llaves = null; llaveK = null; }
  };

  // ---------- favoritos (solo en el dispositivo) ----------
  function listaFav() { try { return JSON.parse(leer(CLAVE_FAV) || "[]") || []; } catch (e) { return []; } }
  CR.favoritos = {
    lista: listaFav,
    es: function (p) { return listaFav().some(function (f) { return f.id === p._id; }); },
    alternar: function (p) {
      var l = listaFav(), i = -1;
      l.forEach(function (f, j) { if (f.id === p._id) i = j; });
      if (i >= 0) l.splice(i, 1);
      else l.unshift({ id: p._id, nombre: p.nombre || "", capa: p._capa, region: p._region, lat: p.lat, lon: p.lon, tipo: p.tipo || "" });
      escribir(CLAVE_FAV, JSON.stringify(l.slice(0, 200)));
      document.dispatchEvent(new CustomEvent("cr:favoritos"));
      return i < 0;
    }
  };

  // ---------- buscador ----------
  function sinTildes(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }
  CR.buscar = function (consulta, max) {
    var q = sinTildes(consulta).trim(), out = [];
    if (q.length < 2) return out;
    var palabras = q.split(/\s+/);
    CR.regiones.forEach(function (r) {
      if (sinTildes(r.nombre).indexOf(q) >= 0) out.push({ tipo: "region", region: r, puntaje: 0 });
    });
    Object.keys(CR.datos).forEach(function (slug) {
      var r = CR.region(slug), d = CR.datos[slug];
      CR.CAPAS.forEach(function (capa) {
        (d[capa.clave] || []).forEach(function (p) {
          if (typeof p.lat !== "number" || !p._id) return;
          var lg = p.lugar || {}, det = p.detalle || {};
          var texto = sinTildes([p.nombre, p.comuna, lg.localidad, lg.comuna, lg.cerca_de, (det.cocina || []).join(" "), CR.util.etiquetaTipo(p.tipo), capa.nombre, r && r.nombre].join(" "));
          if (!palabras.every(function (w) { return formas(w).some(function (f) { return texto.indexOf(f) >= 0; }); })) return;
          var n = sinTildes(p.nombre);
          out.push({ tipo: "punto", p: p, capa: capa, region: r, aqui: slug === CR.regionActual,
            puntaje: (n.indexOf(q) === 0 ? 1 : n.indexOf(q) >= 0 ? 2 : 3) + (capa.clave === "destinos" ? 0 : 1) });
        });
      });
    });
    // Primero las regiones que calzan, después lo de la región elegida y al final lo de las otras regiones abiertas.
    function grupo(x) { return x.tipo === "region" ? 0 : x.aqui ? 1 : 2; }
    out.sort(function (a, b) { return grupo(a) - grupo(b) || a.puntaje - b.puntaje; });
    var aqui = out.filter(function (x) { return grupo(x) < 2; }).slice(0, max || 40);
    var otras = out.filter(function (x) { return grupo(x) === 2; }).slice(0, aqui.length > 5 ? 12 : max || 40);
    return aqui.concat(otras);
  };
  // «cabañas» también encuentra «cabaña»; «hoteles», «hotel».
  function formas(w) {
    var f = [w];
    if (w.length > 4 && /es$/.test(w)) f.push(w.slice(0, -2));
    if (w.length > 3 && /s$/.test(w)) f.push(w.slice(0, -1));
    return f;
  }

  function abrirBuscador() {
    var el = CR.util.el;
    var entrada = el("input", { type: "search", id: "q-buscar", placeholder: "Cascada, cabañas, sushi, camping, comuna…", "aria-label": "Buscar", autocomplete: "off", clase: "campo-busqueda" });
    var res = el("div", { clase: "resultados", "aria-live": "polite" });
    function fila(nombre, sub, onclick, extra) {
      return el("button", { type: "button", clase: "fila-resultado", onclick: onclick }, [
        el("span", {}, [el("span", { clase: "nombre", texto: nombre }), el("span", { clase: "sub", texto: sub })]), extra || null
      ]);
    }
    function pintar() {
      res.textContent = "";
      var q = entrada.value;
      if (sinTildes(q).trim().length < 2) {
        var favs = listaFav();
        res.appendChild(el("h3", { texto: favs.length ? "Tus favoritos" : "Favoritos" }));
        if (!favs.length) res.appendChild(el("p", { clase: "nota", texto: "Marca ☆ Favorito en una ficha y aparecerá aquí." }));
        favs.forEach(function (f) {
          var r = CR.region(f.region);
          res.appendChild(fila("★ " + (f.nombre || "Sin nombre"), [CR.util.etiquetaTipo(f.tipo), r && r.nombre].filter(Boolean).join(" · "), function () {
            CR.cerrarHoja(); irAPunto(f);
          }));
        });
        return;
      }
      var hall = CR.buscar(q), actual = CR.region(CR.regionActual), nombreR = actual ? actual.nombre : "";
      if (!hall.length) {
        res.appendChild(el("p", { clase: "nota", texto: "Sin resultados" + (nombreR ? " en " + nombreR + " ni" : "") + " en las otras regiones abiertas." + (tienePase() ? "" : " Con el Pase buscas en todo Chile.") }));
        return;
      }
      var nAqui = hall.filter(function (h) { return h.tipo === "punto" && h.aqui; }).length, nOtras = hall.filter(function (h) { return h.tipo === "punto" && !h.aqui; }).length;
      var puestoAqui = false, puestoOtras = false;
      hall.forEach(function (h) {
        if (h.tipo === "punto" && h.aqui && !puestoAqui) { puestoAqui = true; res.appendChild(el("h3", { texto: "En " + nombreR })); }
        if (h.tipo === "punto" && !h.aqui && !puestoOtras) {
          puestoOtras = true;
          if (!nAqui && nombreR) res.appendChild(el("p", { clase: "nota", texto: "Sin resultados en " + nombreR + "." }));
          res.appendChild(el("h3", { texto: "En otras regiones abiertas" }));
        }
        if (h.tipo === "region") {
          var abierta = CR.desbloqueada(h.region.slug);
          res.appendChild(fila("Región de " + h.region.nombre, abierta ? "Ver la región" : "🔒 Con el Pase", function () {
            CR.cerrarHoja();
            if (abierta) { CR.cargarRegion(h.region.slug); if (CR.irAInicio) CR.irAInicio(); else location.hash = "#inicio"; } else CR.vistaPrevia(h.region);
          }));
        } else {
          res.appendChild(fila(h.p.nombre || h.capa.nombre, [h.capa.nombre, CR.util.etiquetaTipo(h.p.tipo), h.p.comuna && h.p.comuna !== "sin dato" ? h.p.comuna : null, h.region && h.region.nombre].filter(Boolean).join(" · "), function () {
            CR.cerrarHoja(); CR.verEnMapa(h.p);
          }));
        }
      });
    }
    entrada.addEventListener("input", pintar);
    var aquiR = CR.region(CR.regionActual);
    CR.abrirHoja([el("h2", { id: "hoja-titulo", texto: aquiR ? "Buscar en " + aquiR.nombre : "Buscar" }), entrada,
      el("p", { clase: "nota", texto: "Busca por nombre, comuna o tipo. Primero se muestra lo de " + (aquiR ? aquiR.nombre : "tu región") + "; para buscar en otra región, cámbiala arriba." }), res]);
    pintar();
    // Si los datos de la región elegida aún no terminan de cargar, se repinta cuando llegan.
    if (CR.regionActual && !CR.datos[CR.regionActual] && CR.desbloqueada(CR.regionActual)) {
      Promise.resolve(CR.cargarRegion(CR.regionActual)).then(pintar).catch(function () {});
    }
    setTimeout(function () { try { entrada.focus({ preventScroll: true }); } catch (e) {} }, 60);
  }
  CR.abrirBuscador = abrirBuscador;

  // Lleva a un punto guardado (favorito o parada): carga su región si hace falta.
  function irAPunto(f) {
    var listo = CR.datos[f.region] ? Promise.resolve() : CR.cargarRegion(f.region);
    Promise.resolve(listo).then(function () {
      var m = CR.marcadores[f.id];
      if (m) { var p = null; Object.keys(CR.datos).some(function (s) { return (CR.datos[s][f.capa] || []).some(function (x) { if (x._id === f.id) { p = x; return true; } return false; }); }); if (p) return CR.verEnMapa(p); }
      location.hash = "#mapa";
      setTimeout(function () { if (CR.mapa) CR.mapa.setView([f.lat, f.lon], 14); }, 150);
    });
  }
  CR.irAPunto = irAPunto;

  CR.modulos.push({
    nombre: "acceso",
    iniciar: function () {
      var b = document.getElementById("btn-buscar");
      if (b) { b.hidden = false; b.addEventListener("click", abrirBuscador); }
      // Si la llave guardada ya no sirve (se renovaron los datos), se limpia sin molestar.
      if (tienePase()) obtenerK().catch(function () { CR.pintarRegiones && CR.pintarRegiones(); });
      activarDesdeEnlace();
      estadoPortada();
      document.addEventListener("cr:pase", estadoPortada);
    }
  });
})();
