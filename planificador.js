/* Chile Rutas — «Planifica tu aventura»: itinerario día a día según origen, zona, duración e intereses.
   Todo se calcula en el teléfono con los datos de la app (OpenStreetMap, Wikipedia/Wikidata, fotos de Wikimedia
   Commons) y las distancias por camino de datos/cr_viajes.json (OSRM). Sin servicios externos ni cuentas.
   Solo usa regiones abiertas en el teléfono: Los Ríos gratis; el resto con el Pase. Tiempos entre bases y
   alojamientos son estimaciones y se rotulan así. Módulo independiente: la app funciona igual si falta. */
(function () {
  "use strict";
  var CR = window.CR = window.CR || {};
  CR.modulos = CR.modulos || [];

  var ZONAS = [
    { k: "norte-grande", n: "Norte Grande", r: ["arica-y-parinacota", "tarapaca", "antofagasta"] },
    { k: "norte-chico", n: "Norte Chico", r: ["atacama", "coquimbo"] },
    { k: "centro", n: "Zona central y costa", r: ["valparaiso", "metropolitana", "o-higgins"] },
    { k: "centro-sur", n: "Centro sur", r: ["maule", "nuble", "biobio"] },
    { k: "sur", n: "Sur de Chile", r: ["la-araucania", "los-rios", "los-lagos"] },
    { k: "patagonia", n: "Patagonia", r: ["aysen", "magallanes"] }
  ];
  var INTERESES = [["pesca", "Pesca"], ["naturaleza", "Naturaleza"], ["trekking", "Trekking"], ["camping", "Camping"], ["gastronomia", "Gastronomía"], ["familiar", "Viaje familiar"]];
  var DURACIONES = [3, 7, 15];
  var pref = { origen: "Santiago", zona: "sur", dias: 7, intereses: ["naturaleza"], medio: "auto" };
  // Aeropuertos con vuelos comerciales (código IATA). Coordenadas verificadas contra OpenStreetMap (Nominatim/OSM,
  // a menos de 1,5 km del recinto), 11-12-2026.
  var AEROPUERTOS = [
    { c: "ARI", n: "Chacalluta", ciudad: "Arica", lat: -18.3485, lon: -70.3387 },
    { c: "IQQ", n: "Diego Aracena", ciudad: "Iquique", lat: -20.5352, lon: -70.1813 },
    { c: "CJC", n: "El Loa", ciudad: "Calama", lat: -22.4982, lon: -68.9036 },
    { c: "ANF", n: "Andrés Sabella", ciudad: "Antofagasta", lat: -23.4445, lon: -70.4451 },
    { c: "CPO", n: "Desierto de Atacama", ciudad: "Copiapó", lat: -27.2612, lon: -70.7792 },
    { c: "LSC", n: "La Florida", ciudad: "La Serena", lat: -29.9162, lon: -71.1995 },
    { c: "SCL", n: "Arturo Merino Benítez", ciudad: "Santiago", lat: -33.3930, lon: -70.7858 },
    { c: "CCP", n: "Carriel Sur", ciudad: "Concepción", lat: -36.7727, lon: -73.0631 },
    { c: "ZCO", n: "La Araucanía", ciudad: "Temuco", lat: -38.9259, lon: -72.6515 },
    { c: "ZAL", n: "Pichoy", ciudad: "Valdivia", lat: -39.6500, lon: -73.0861 },
    { c: "ZOS", n: "Cañal Bajo", ciudad: "Osorno", lat: -40.6112, lon: -73.0610 },
    { c: "PMC", n: "El Tepual", ciudad: "Puerto Montt", lat: -41.4389, lon: -73.0940 },
    { c: "MHC", n: "Mocopulli", ciudad: "Castro", lat: -42.3404, lon: -73.7157 },
    { c: "BBA", n: "Balmaceda", ciudad: "Balmaceda", lat: -45.9161, lon: -71.6895 },
    { c: "PNT", n: "Teniente Julio Gallardo", ciudad: "Puerto Natales", lat: -51.6715, lon: -72.5284 },
    { c: "PUQ", n: "Carlos Ibáñez del Campo", ciudad: "Punta Arenas", lat: -53.0026, lon: -70.8546 }
  ];
  function aeropuertoCerca(p, max) {
    var m = null;
    AEROPUERTOS.forEach(function (a) { var d = km(p, a); if (d <= max && (!m || d < m.d)) m = { a: a, d: d }; });
    return m && m.a;
  }
  function nombreAerop(a) { return a.ciudad + " (" + a.c + ")"; }
  function enlaceVuelos(a, b) { return "https://www.google.com/travel/flights?hl=es-419&q=" + encodeURIComponent("vuelos de " + a.c + " a " + b.c); }
  try { var g = JSON.parse(localStorage.getItem("cr_plan") || "null"); if (g) Object.keys(pref).forEach(function (k) { if (g[k] != null) pref[k] = g[k]; }); } catch (e) { /* sin almacenamiento */ }
  function guardar() { try { localStorage.setItem("cr_plan", JSON.stringify(pref)); } catch (e) { /* nada */ } }

  var viajes = null;
  function datosViajes() {
    if (viajes) return Promise.resolve(viajes);
    return fetch("datos/cr_viajes.json").then(function (r) { if (!r.ok) throw new Error("viajes"); return r.json(); }).then(function (v) {
      // Ciudades, pueblos y villas de OpenStreetMap: las bases del plan se arman en ellas. Si no cargan, se usa el armado antiguo.
      return fetch("datos/cr_localidades.json").then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
        .then(function (l) {
          v.localidades = l && l.l ? l.l : [];
          // 13-12: comunas (Wikidata) para elegir origen y destino a nivel de comuna.
          return fetch("datos/cr_comunas.json").then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
        }).then(function (c) { v.comunas = c && c.l ? c.l : []; COMUNAS = v.comunas; viajes = v; return v; });
    });
  }

  // ---------- utilidades ----------
  function km(a, b) { return CR.util.distanciaKm(a.lat, a.lon, b.lat, b.lon); }
  function conCoord(p) { return p && typeof p.lat === "number" && typeof p.lon === "number"; }
  function tieneFoto(p) { return Array.isArray(p.fotos) && p.fotos.some(function (f) { return f && /^datos\/fotos\/[a-z0-9-]+\.jpg$/.test(f.url) && f.autor && f.licencia; }); }
  function sinNombre(p) {
    return !p.nombre || /^\s*sin dato/i.test(p.nombre) || p.nombre === CR.util.etiquetaTipo(p.tipo) ||
      /^\s*(mirador|cascadas?|saltos?|playa|r[ií]o|lago|laguna|camping|caba[ñn]as?)\s*\d*\s*$/i.test(p.nombre); // «Mirador 1», «Cascadas»
  }
  // Un mismo lugar puede estar como atractivo y como punto de pesca: se marca por id y por nombre.
  function clave(p) { return String(p.nombre || "").toLowerCase().trim(); }
  function usar(ya, p) { ya[p._id || p.nombre] = true; ya["n:" + clave(p)] = true; }
  function usado(ya, p) { return ya[p._id || p.nombre] || ya["n:" + clave(p)]; }
  function fmtMin(m) { m = Math.round(m / 5) * 5; return m < 60 ? m + " min" : Math.floor(m / 60) + " h" + (m % 60 ? " " + m % 60 + " min" : ""); }
  function fmtKm(k) { return Math.round(k).toLocaleString("es-CL") + " km"; }
  function capaDe(clave) { return (CR.CAPAS || []).filter(function (c) { return c.clave === clave; })[0]; }
  var COMUNAS = [];
  function comunaDe(n) { var c = COMUNAS.filter(function (x) { return x[0] === n; })[0]; return c ? { n: c[0], lat: c[1], lon: c[2], region: c[3] } : null; }
  function zonaDe(k) {
    if (/^c:/.test(k)) {
      var co = comunaDe(k.slice(2));
      if (co) return { k: k, n: co.n, r: [co.region], foco: co };
    }
    var z = ZONAS.filter(function (x) { return x.k === k; })[0];
    if (z) return z;
    var r = CR.region(k);
    return r ? { k: k, n: r.nombre, r: [k] } : ZONAS[4];
  }
  // Generador pseudoaleatorio con semilla: «Otra propuesta» cambia la semilla, el mismo pedido da el mismo plan.
  function azar(semilla) { var s = semilla % 2147483647 || 1; return function () { s = s * 16807 % 2147483647; return (s - 1) / 2147483646; }; }

  // ---------- puntaje según intereses ----------
  var RE = {
    naturaleza: /parque|reserva|cascad|salto|lago|laguna|volc|mirador|playa|bosque|glaciar|termas|r[ií]o|monumento|santuario|paisaje|salar|geiser|isla|valle|duna|humedal|cerro|cueva|formacion/,
    familiar: /playa|lago|laguna|termas|museo|parque|fuerte|castillo|mirador|cascad|salto|zoologico|acuario|entretenciones|acuatico|jardin/,
    trekking: /volc|parque|reserva|glaciar|cascad|salto|mirador|sendero|cerro/,
    pesca: /lago|laguna|r[ií]o|estero|embalse/
  };
  function puntaje(p, ints, rnd) {
    var t = String(p.tipo || "") + " " + String(p.nombre || "").toLowerCase(), s = 0;
    s += tieneFoto(p) ? 4 : 0;
    s += p.verificado ? 1 : 0;
    s += typeof p.resumen === "string" && p.resumen.length > 80 && !/^\s*sin dato/i.test(p.resumen) ? 1 : 0;
    if (ints.naturaleza && RE.naturaleza.test(t)) s += 4;
    if (ints.familiar) s += RE.familiar.test(t) ? 3 : (/volc|glaciar/.test(t) ? -2 : 0);
    if (ints.trekking && RE.trekking.test(t)) s += 2;
    if (ints.pesca && RE.pesca.test(t)) s += 2;
    if (/^mirador$/.test(p.tipo) && !tieneFoto(p)) s -= 2; // miradores sin foto ni ficha: relleno
    if (sinNombre(p)) s -= 4;
    // cerros, islas, humedales o parques urbanos sin foto ni resumen: relleno, no paradas de un plan
    if (/^(cerro|isla|humedal|embalse|area_protegida|plaza|parque|atractivo|formacion)$/.test(p.tipo) && !tieneFoto(p) && !(typeof p.resumen === "string" && p.resumen.length > 60)) s -= 3;
    return s + rnd() * 1.5;
  }

  // ---------- armado del plan ----------
  function ciudadCercana(v, p) {
    var m = null;
    v.ciudades.forEach(function (c) { var d = km(p, c); if (!m || d < m.d) m = { c: c, d: d }; });
    return m;
  }
  function ciudadesCercanas(v, p, n) {
    return v.ciudades.map(function (c) { return { c: c, d: km(p, c) }; }).sort(function (a, b) { return a.d - b.d; }).slice(0, n);
  }
  function tramo(v, desde, hasta) {
    // Por camino entre ciudades de cr_viajes (OSRM) + acercamiento estimado; se prueban las dos ciudades más cercanas de
    // cada punta y se queda el camino más corto (12-12: antes un pueblo podía quedar «colgado» de la ciudad equivocada,
    // p. ej. Puerto Ingeniero Ibáñez de Chile Chico, y el tramo salía 300 km más largo). Si ambas puntas comparten
    // ciudad o están cerca, línea recta × 1,35 a 50 km/h.
    var mejor = null, directo = km(desde, hasta);
    ciudadesCercanas(v, desde, 2).forEach(function (a) {
      ciudadesCercanas(v, hasta, 2).forEach(function (b) {
        if (a.c.n === b.c.n) return;
        var r = CR.calcularViaje(v, a.c.n, b.c.n, { rend: 12, precio: 0, ida: false });
        if (!r) return;
        var extra = (a.d + b.d) * 1.35, t = { km: r.km + extra, min: r.min + extra / 50 * 60, real: true, peajes: r.peajes, plazas: r.plazas.length };
        if (!mejor || t.km < mejor.km) mejor = t;
      });
    });
    var k = directo * 1.35, recta = { km: k, min: k / 50 * 60, real: false, peajes: 0, plazas: 0 };
    if (!mejor) return recta;
    var cerca = ciudadesCercanas(v, desde, 1)[0], cerca2 = ciudadesCercanas(v, hasta, 1)[0];
    if ((cerca && cerca2 && cerca.c.n === cerca2.c.n) || directo < 60) return recta.km < mejor.km ? recta : mejor;
    return mejor;
  }
  function nombreBase(p) {
    var e = CR.llegar && CR.llegar.estimacion ? CR.llegar.estimacion(p) : null;
    return e && e.d < 40 ? e.c : (p.comuna && !/sin dato/i.test(p.comuna) ? p.comuna : (p.lugar && p.lugar.localidad) || p.nombre);
  }

  function armar(v, datos, opc) {
    var ints = {}; opc.intereses.forEach(function (i) { ints[i] = true; });
    if (!opc.intereses.length || (!ints.pesca && !ints.trekking && !ints.naturaleza && !ints.familiar)) ints.naturaleza = true;
    var rnd = azar(opc.semilla), origen = v.ciudades.filter(function (c) { return c.n === opc.origen; })[0]
      || (function () { var c = (v.comunas || []).filter(function (x) { return x[0] === opc.origen; })[0]; return c ? { n: c[0], lat: c[1], lon: c[2] } : null; })() || v.ciudades[0];
    var dest = [], pesca = [], trek = [], camp = [], aloj = [], comida = [], benc = [];
    // Destino comuna: el plan gira en torno a ella (radio según los días) y la primera base queda en la comuna.
    var foco = opc.foco || null, radioFoco = opc.dias <= 3 ? 60 : opc.dias <= 7 ? 130 : 220;
    datos.forEach(function (d) {
      (d.destinos || []).forEach(function (p) { if (conCoord(p) && (!foco || km(p, foco) <= radioFoco)) dest.push({ p: p, s: puntaje(p, ints, rnd), capa: "destinos" }); });
      (d.pesca || []).forEach(function (p) { if (conCoord(p) && !sinNombre(p)) pesca.push({ p: p, s: (tieneFoto(p) ? 3 : 0) + (/slipway/.test(p.tipo) ? -1 : 1) + rnd(), capa: "pesca" }); });
      (d.trekking || []).forEach(function (p) { if (conCoord(p) && !sinNombre(p)) trek.push({ p: p, s: ((p.detalle || {}).largo_km ? 2 : 0) + rnd(), capa: "trekking" }); });
      (d.camping || []).forEach(function (p) { if (conCoord(p) && !sinNombre(p)) camp.push(p); });
      (d.alojamiento || []).forEach(function (p) { if (conCoord(p) && !sinNombre(p)) aloj.push(p); });
      (d.bencineras || []).forEach(function (p) { if (conCoord(p)) benc.push(p); });
      (d.comida || []).forEach(function (p) { if (conCoord(p) && !sinNombre(p) && /restaurant|cafe|comida/.test(String(p.tipo))) comida.push(p); });
    });
    dest.sort(function (a, b) { return b.s - a.s; });
    var pool = dest.slice(0, Math.max(40, opc.dias * 6)).filter(function (x) { return x.s > 2; });
    if (!pool.length) return null;

    // Bases en ciudades y pueblos reales (12-12): se eligen uno a uno los que suman más atractivos todavía no cubiertos
    // (a menos de 45 km), con un plus por ser ciudad o pueblo con alojamiento. Así el plan recorre la zona completa y
    // no se queda varios días en un mismo punto. Sin localidades cargadas, se usa el armado antiguo por grupos.
    var bases = [], usados = {}, R = 45, nBases;
    var locs = basesEnLocalidades();
    if (locs) bases = locs;
    else {
    nBases = opc.dias <= 3 ? 1 : opc.dias <= 7 ? 2 : 4;
    pool.forEach(function (sem) {
      if (bases.length >= nBases || usados[sem.p._id || sem.p.nombre]) return;
      if (bases.some(function (b) { return km(b.centro, sem.p) < 70; })) return;
      var miembros = pool.filter(function (x) { return !usados[x.p._id || x.p.nombre] && km(x.p, sem.p) <= 45; });
      miembros.forEach(function (x) { usados[x.p._id || x.p.nombre] = true; });
      var lat = 0, lon = 0; miembros.forEach(function (x) { lat += x.p.lat; lon += x.p.lon; });
      bases.push({ centro: { lat: lat / miembros.length, lon: lon / miembros.length }, miembros: miembros, peso: miembros.reduce(function (s, x) { return s + x.s; }, 0) });
    });
    }
    function basesEnLocalidades() {
      if (!(v.localidades || []).length) return null;
      var cob = dest.filter(function (x) { return x.s > 2; }).slice(0, Math.max(80, opc.dias * 12));
      if (!cob.length) return null;
      var la0 = 90, la1 = -90, lo0 = 180, lo1 = -180;
      cob.forEach(function (x) { la0 = Math.min(la0, x.p.lat); la1 = Math.max(la1, x.p.lat); lo0 = Math.min(lo0, x.p.lon); lo1 = Math.max(lo1, x.p.lon); });
      var camas = aloj.concat(camp), IMP = { c: 7, t: 4, v: 1 };
      var cand = v.localidades.filter(function (l) { return l[1] > la0 - 0.4 && l[1] < la1 + 0.4 && l[2] > lo0 - 0.5 && l[2] < lo1 + 0.5; }).map(function (l) {
        var q = { n: l[0], lat: l[1], lon: l[2], t: l[3], pob: l[4] || 0 };
        q.camas = camas.filter(function (p) { return Math.abs(p.lat - q.lat) < 0.12 && km(p, q) <= 12; }).length;
        return q;
      }).filter(function (q) { return q.camas > 0; });
      if (!cand.length) return null;
      var n = opc.dias <= 3 ? 1 : Math.min(8, Math.round(opc.dias / 2.4)), elegidos = [], cubierto = {};
      var id = function (x) { return x.p._id || x.p.nombre + "|" + x.p.lat; };
      if (foco) {
        var enComuna = cand.slice().sort(function (a, b) { return (km(a, foco) + (a.t === "v" ? 4 : 0)) - (km(b, foco) + (b.t === "v" ? 4 : 0)); })[0];
        var fq = enComuna && km(enComuna, foco) <= 20 ? enComuna : { n: foco.n, lat: foco.lat, lon: foco.lon, t: "t", camas: 0 };
        if (cand.indexOf(fq) < 0) cand.push(fq);
        elegidos.push(fq);
        cob.forEach(function (x) { if (km(x.p, fq) <= R) cubierto[id(x)] = true; });
      }
      var minB = opc.dias <= 3 ? 1 : Math.min(n, Math.ceil((opc.dias - 2) / 3)); // bases mínimas para no pasar de ~3 días en una
      while (elegidos.length < n) {
        var mejor = null;
        cand.forEach(function (q) {
          if (elegidos.indexOf(q) >= 0 || elegidos.some(function (e) { return km(e, q) < 35; })) return;
          var g = 0;
          cob.forEach(function (x) { if (!cubierto[id(x)]) { var d = km(x.p, q); if (d <= R) g += x.s * (1 - d / (R * 1.6)); } });
          if (elegidos.length >= minB && g < 12) return; // una base nueva tiene que sumar atractivos que todavía no estén cubiertos
          g += (IMP[q.t] || 0) * (opc.dias > 3 ? 1 : 0.5) + Math.min(3, Math.log(1 + q.camas));
          if (elegidos.length) { var lejos = Math.min.apply(null, elegidos.map(function (e) { return km(e, q); })); g -= Math.max(0, lejos - 220) / 15; }
          if (!mejor || g > mejor.g) mejor = { q: q, g: g };
        });
        if (!mejor || (elegidos.length >= minB && mejor.g < 4)) break;
        // Si ganó una villa con una ciudad o pueblo grande a menos de 20 km, se duerme en la ciudad (más servicios).
        if (mejor.q.t === "v") {
          var grande = cand.filter(function (q) { return q.t !== "v" && elegidos.indexOf(q) < 0 && km(q, mejor.q) <= 20 && !elegidos.some(function (e) { return km(e, q) < 35; }); })
            .sort(function (a, b) { return km(a, mejor.q) - km(b, mejor.q); })[0];
          if (grande) mejor.q = grande;
        }
        elegidos.push(mejor.q);
        cob.forEach(function (x) { if (km(x.p, mejor.q) <= R) cubierto[id(x)] = true; });
      }
      // Cada atractivo queda en la base más cercana (si está a menos de 60 km).
      var bs = elegidos.map(function (q) { return { centro: { lat: q.lat, lon: q.lon }, loc: q, miembros: [], peso: (IMP[q.t] || 0) / 2 + 1 }; });
      dest.slice(0, Math.max(120, opc.dias * 15)).filter(function (x) { return x.s > 2; }).forEach(function (x) {
        var m = null; bs.forEach(function (b) { var d = km(x.p, b.centro); if (d <= 60 && (!m || d < m.d)) m = { b: b, d: d }; });
        if (m) { m.b.miembros.push(x); m.b.peso += x.s * (m.d <= R ? 1 : 0.4); }
      });
      bs.forEach(function (b) { b.miembros.sort(function (a, c) { return (c.s - km(c.p, b.centro) / 20) - (a.s - km(a.p, b.centro) / 20); }); });
      return bs;
    }
    // Orden de recorrido: el vecino más cercano partiendo del origen.
    // En avión: vuelo al aeropuerto con más atractivos cerca, auto arrendado ahí, y el recorrido parte y termina en él.
    var vuelo = null, avisoMedio = "";
    if (opc.medio === "avion") {
      var aO = aeropuertoCerca(origen, 90);
      // 13-12: el aeropuerto se elige por tiempo real por camino (no en línea recta: Castro quedaba «cerca» de Futaleufú
      // pero son 845 km), y solo sirve si alguna base queda a menos de 6 h de manejo.
      var aD = AEROPUERTOS.filter(function (a) { return (!aO || a.c !== aO.c) && bases.some(function (b) { return km(a, b.centro) <= 400; }); }).map(function (a) {
        var t = Math.min.apply(null, bases.map(function (b) { return km(a, b.centro) <= 400 ? tramo(v, a, b.centro).min : 1e9; }));
        var peso = bases.reduce(function (s, b) { return s + (km(a, b.centro) <= 250 ? b.peso : 0); }, 0);
        return { a: a, t: t, peso: peso };
      }).filter(function (x) { return x.t <= 360; }).sort(function (x, y) { return (y.peso - y.t / 30) - (x.peso - x.t / 30); })[0];
      if (!aO) avisoMedio = "Desde " + origen.n + " no hay vuelos comerciales cercanos: el plan va en auto.";
      else if (!aD) avisoMedio = "No hay un aeropuerto comercial a menos de 6 horas por camino de estos lugares: el plan va en auto.";
      else if (km(aO, aD.a) < 300) avisoMedio = "De " + origen.n + " a esta zona conviene ir en auto: el plan va en auto.";
      else vuelo = { desde: aO, hasta: aD.a };
    }
    var inicio = vuelo ? { n: "aeropuerto de " + nombreAerop(vuelo.hasta), lat: vuelo.hasta.lat, lon: vuelo.hasta.lon } : origen;
    if (vuelo) bases = bases.filter(function (b) { return km(inicio, b.centro) <= 450; });
    var orden = [], actual = inicio, resto = bases.slice();
    while (resto.length) {
      resto.sort(function (a, b) { return km(actual, a.centro) - km(actual, b.centro); });
      var b0 = resto.shift(); orden.push(b0); actual = b0.centro;
    }
    // En avión se vuelve al mismo aeropuerto: se elige el circuito más corto (hasta 5 bases, todas las combinaciones),
    // para que el último día no termine lejos del vuelo de regreso.
    if (orden.length > 2 && orden.length <= 7) {
      var mejor = null;
      (function perm(hecho, quedan) {
        if (!quedan.length) {
          var k = km(inicio, hecho[0].centro) + km(hecho[hecho.length - 1].centro, inicio);
          for (var i = 1; i < hecho.length; i++) k += km(hecho[i - 1].centro, hecho[i].centro);
          if (!mejor || k < mejor.k) mejor = { k: k, o: hecho.slice() };
          return;
        }
        quedan.forEach(function (b, i) { perm(hecho.concat([b]), quedan.slice(0, i).concat(quedan.slice(i + 1))); });
      })([], orden);
      orden = mejor.o;
    }
    // Mismo circuito en el otro sentido: mejor manejar lejos el día de llegada que el día del vuelo de regreso.
    if (vuelo && orden.length > 1 && km(orden[orden.length - 1].centro, inicio) > km(orden[0].centro, inicio)) orden.reverse();
    orden.forEach(function (b) { b.nombre = b.loc ? b.loc.n : nombreBase(b.miembros[0].p); });

    var ida = tramo(v, inicio, orden[0].centro), vuelta = tramo(v, orden[orden.length - 1].centro, inicio);
    var largaIda = ida.min > 300, largaVuelta = vuelta.min > 300 && opc.dias > 3;
    // 12-12: en auto, un traslado de más de 11 h se reparte en varios días con noche en ciudades del camino troncal.
    function etapas(desde, hasta, t) {
      var nE = Math.ceil(t.min / 600); if (nE <= 1) return null;
      var tronco = v.ciudades.filter(function (c) { return c.n !== desde.n && c.n !== hasta.n; }), lista = [], prev = desde;
      for (var k = 1; k < nE; k++) {
        var meta = t.min * k / nE, m = null;
        tronco.forEach(function (c) {
          if (lista.some(function (e) { return e.hasta.n === c.n; })) return;
          var a = tramo(v, desde, c), b = tramo(v, c, hasta);
          if (a.min + b.min > t.min * 1.08 || a.min <= (lista.length ? tramo(v, desde, prev).min : 0)) return;
          var dif = Math.abs(a.min - meta); if (!m || dif < m.dif) m = { c: c, dif: dif };
        });
        if (!m) break;
        lista.push({ desde: prev, hasta: m.c }); prev = m.c;
      }
      lista.push({ desde: prev, hasta: hasta });
      return lista.map(function (e) { return { desde: e.desde, hasta: e.hasta, t: tramo(v, e.desde, e.hasta) }; });
    }
    var ultB = orden[orden.length - 1];
    var etIda = !vuelo && largaIda ? etapas(origen, { n: orden[0].nombre, lat: orden[0].centro.lat, lon: orden[0].centro.lon }, ida) : null;
    var etVta = !vuelo && largaVuelta ? etapas({ n: ultB.nombre, lat: ultB.centro.lat, lon: ultB.centro.lon }, origen, vuelta) : null;
    var diasTraslado = (largaIda ? (etIda ? etIda.length : 1) : 0) + (largaVuelta ? (etVta ? etVta.length : 1) : 0);
    // Viaje largo en auto: se arma también la alternativa en avión. Si en auto más de la mitad del viaje es manejar, se
    // propone directamente avión (avisando); si no, solo se sugiere. Sin aeropuerto útil, no se menciona el avión.
    if ((etIda || etVta) && !opc._sinAvion) {
      var alt = armar(v, datos, Object.assign({}, opc, { medio: "avion", _sinAvion: true }));
      if (alt && alt.vuelo) {
        if (diasTraslado > opc.dias / 2) {
          alt.avisoMedio = "En " + opc.dias + " días en auto desde " + origen.n + " pasarías " + diasTraslado + " manejando de ida y vuelta: te proponemos ir en avión y arrendar un auto allá. Si prefieres el auto, elige más días.";
          alt.cambioMedio = true;
          return alt;
        }
        if (!avisoMedio) avisoMedio = "En auto desde " + origen.n + " son " + diasTraslado + " días solo de manejo (ida y vuelta). Con «Avión + auto arrendado» esos días quedan para recorrer.";
      } else if (diasTraslado > opc.dias / 2 && !avisoMedio) avisoMedio = "Ojo: en auto desde " + origen.n + " son " + diasTraslado + " días solo de manejo (ida y vuelta) y no hay un vuelo que acorte el viaje. Considera más días.";
    }
    if (diasTraslado >= opc.dias - 1 && (etIda || etVta)) { etIda = etVta = null; diasTraslado = (largaIda ? 1 : 0) + (largaVuelta ? 1 : 0); }
    var diasActividad = Math.max(1, opc.dias - diasTraslado);
    // Reparto de días por base, proporcional a su peso (mínimo uno).
    var pesoT = orden.reduce(function (s, b) { return s + b.peso; }, 0);
    if (orden[0].loc) {
      // Con bases en pueblos: un día cada una y el resto donde hay más para ver, sin pasar de 3 por base si se puede.
      // Sobran bases: se quitan las de menos peso, sin tocar la primera ni la última (los traslados ya se calcularon con ellas).
      while (orden.length > diasActividad) { var menos = (orden.length > 2 ? orden.slice(1, -1) : orden.slice(1)).sort(function (a, b) { return a.peso - b.peso; })[0]; orden.splice(orden.indexOf(menos), 1); }
      orden.forEach(function (b) { b.dias = 1; });
      for (var dd = orden.length; dd < diasActividad; dd++) {
        var libres = orden.filter(function (b) { return b.dias < 3; });
        (libres.length ? libres : orden.slice()).sort(function (a, b) { return b.peso / b.dias - a.peso / a.dias; })[0].dias++;
      }
    } else orden.forEach(function (b) { b.dias = Math.max(1, Math.round(diasActividad * b.peso / pesoT)); });
    var suma = function () { return orden.reduce(function (s, b) { return s + b.dias; }, 0); };
    while (suma() > diasActividad) { var mx = orden.slice().sort(function (a, b) { return b.dias - a.dias; })[0]; if (mx.dias <= 1) break; mx.dias--; }
    while (suma() < diasActividad) orden.slice().sort(function (a, b) { return b.peso / b.dias - a.peso / a.dias; })[0].dias++;
    while (suma() > diasActividad && orden.length > 1) orden.pop(); // viajes cortos: menos bases

    function cercanos(lista, centro, max, n, excluir) {
      return lista.filter(function (x) { var p = x.p || x; return !usado(excluir, p) && km(p, centro) <= max; })
        .sort(function (a, b) { return ((b.s || 0) - km(b.p || b, centro) / 15) - ((a.s || 0) - km(a.p || a, centro) / 15); }).slice(0, n);
    }
    function dormir(centro) {
      var lista = ints.camping ? camp : aloj;
      var cand = lista.filter(function (p) { return km(p, centro) <= 25; }).map(function (p) {
        var det = p.detalle || {}, wa = CR.fichas && CR.fichas.enlaceWhatsApp ? CR.fichas.enlaceWhatsApp(p, det) : null;
        var s = (wa ? 3 : 0) + (det.telefono || p.sitio_web ? 1 : 0) - km(p, centro) / 8 + (CR.convenio && CR.convenio(p) ? 6 : 0);
        if (ints.familiar && /hotel|chalet|apartment|cabin|cabaña/i.test(String(p.tipo) + " " + p.nombre)) s += 2;
        return { p: p, s: s };
      }).sort(function (a, b) { return b.s - a.s; });
      // Primeras 3 de tipos distintos (cabañas, hostal, hotel…) para dar alternativas reales; luego el resto por puntaje.
      var primeros = [], tipos = {};
      cand.forEach(function (x) { var t = String(x.p.tipo || ""); if (primeros.length < 3 && !tipos[t]) { tipos[t] = true; primeros.push(x); } });
      cand.forEach(function (x) { if (primeros.length < 3 && primeros.indexOf(x) < 0) primeros.push(x); });
      var resto = cand.filter(function (x) { return primeros.indexOf(x) < 0; });
      return { capa: ints.camping ? "camping" : "alojamiento", lista: primeros.concat(resto).slice(0, 15).map(function (x) { return x.p; }), total: cand.length, centro: centro };
    }

    // Bencinera más cercana a un punto (solo datos de regiones abiertas; si no hay a menos de 40 km, se avisa).
    function bencina(punto) {
      var m = null;
      benc.forEach(function (p) { var d = km(p, punto); if (!m || d < m.d) m = { p: p, d: d }; });
      return m && m.d <= 40 ? m : { p: null, d: m ? m.d : null };
    }
    // Comercios con convenio real (datos/cr_convenios.json) a menos de 12 km de las paradas o de la base del día.
    function descuentos(puntos) {
      return (CR.convenios || []).filter(function (c) {
        return c && c.descuento > 0 && typeof c.lat === "number" && puntos.some(function (q) { return km(q, c) <= 12; });
      });
    }
    var sumaT = function (l, k) { return l.reduce(function (s, e) { return s + (e.t[k] || 0); }, 0); };
    var dias = [], ya = {}, n = 1;
    var totalKm = (etIda ? sumaT(etIda, "km") : ida.km) + (etVta ? sumaT(etVta, "km") : vuelta.km);
    var peajes = (etIda ? sumaT(etIda, "peajes") : ida.peajes || 0) + (etVta ? sumaT(etVta, "peajes") : vuelta.peajes || 0);
    if (etIda) etIda.forEach(function (e, i) {
      var fin = i === etIda.length - 1;
      dias.push({ n: n++, titulo: "Viaje a " + e.hasta.n, tramo: { desde: e.desde.n, hasta: e.hasta.n, t: e.t }, paradas: [],
        noche: fin ? dormir(orden[0].centro) : null, nocheEn: fin ? null : e.hasta.n, bencina: fin ? bencina(orden[0].centro) : null });
    });
    else if (largaIda) dias.push({ n: n++, titulo: (vuelo ? "Vuelo y traslado a " : "Viaje a ") + orden[0].nombre, vuelo: vuelo ? { desde: vuelo.desde, hasta: vuelo.hasta, ida: true } : null,
      tramo: { desde: vuelo ? nombreAerop(vuelo.hasta) : origen.n, hasta: orden[0].nombre, t: ida }, paradas: [], noche: dormir(orden[0].centro), bencina: bencina(orden[0].centro) });
    orden.forEach(function (b, bi) {
      var noche = dormir(b.centro);
      for (var i = 0; i < b.dias; i++) {
        var dia = { n: n++, titulo: b.nombre + " y alrededores", paradas: [], noche: noche, mismaBase: i > 0 || (bi === 0 && largaIda) };
        if (i === 0 && bi === 0 && !largaIda && (vuelo || ida.km >= 5)) {
          dia.tramo = { desde: vuelo ? nombreAerop(vuelo.hasta) : origen.n, hasta: b.nombre, t: ida };
          if (vuelo) { dia.vuelo = { desde: vuelo.desde, hasta: vuelo.hasta, ida: true }; dia.titulo = "Llegada en avión · " + dia.titulo; }
        }
        if (i === 0) dia.bencina = bencina(b.centro);
        if (i === 0 && bi > 0) { var t = tramo(v, orden[bi - 1].centro, b.centro); totalKm += t.km; peajes += t.peajes || 0; dia.tramo = { desde: orden[bi - 1].nombre, hasta: b.nombre, t: t }; }
        var cupo = dia.tramo && dia.tramo.t.min > 150 ? 1 : (ints.familiar ? 2 : 3);
        var semilla = cercanos(b.miembros, b.centro, 60, 1, ya)[0];
        if (semilla) {
          usar(ya, semilla.p); dia.paradas.push(semilla);
          cercanos(b.miembros, semilla.p, 35, cupo - 1, ya).forEach(function (x) { usar(ya, x.p); dia.paradas.push(x); });
        }
        var ref = dia.paradas[0] ? dia.paradas[0].p : b.centro;
        if (ints.pesca && (i % 2 === 0 || !dia.paradas.length)) cercanos(pesca, ref, 30, 1, ya).forEach(function (x) { usar(ya, x.p); dia.paradas.push(x); });
        if (ints.trekking && (i % 2 === 1 || !dia.paradas.length || b.dias === 1)) cercanos(trek, ref, 35, 1, ya).forEach(function (x) { usar(ya, x.p); dia.paradas.push(x); });
        if (ints.gastronomia) {
          var co = comida.filter(function (p) { return !usado(ya, p) && km(p, ref) <= 15; }).sort(function (a, c) {
            var da = ((a.detalle || {}).cocina ? -3 : 0) - (CR.convenio && CR.convenio(a) ? 8 : 0), dc = ((c.detalle || {}).cocina ? -3 : 0) - (CR.convenio && CR.convenio(c) ? 8 : 0); return (km(a, ref) + da) - (km(c, ref) + dc); })[0];
          if (co) { usar(ya, co); dia.comida = co; }
        }
        if (!dia.paradas.length) dia.libre = true;
        var vistos = {};
        dia.descuentos = descuentos([b.centro].concat(dia.paradas.map(function (x) { return x.p; }), dia.comida ? [dia.comida] : []))
          .filter(function (c) { if (vistos[c.nombre]) return false; vistos[c.nombre] = 1; return true; });
        dias.push(dia);
      }
    });
    var hastaFin = vuelo ? nombreAerop(vuelo.hasta) : origen.n;
    var vueloVuelta = vuelo ? { desde: vuelo.hasta, hasta: vuelo.desde, ida: false } : null;
    if (etVta) etVta.forEach(function (e, i) {
      var fin = i === etVta.length - 1;
      dias.push({ n: n++, titulo: fin ? "Regreso a " + origen.n : "Viaje a " + e.hasta.n, tramo: { desde: e.desde.n, hasta: e.hasta.n, t: e.t }, paradas: [], nocheEn: fin ? null : e.hasta.n });
    });
    else if (largaVuelta) dias.push({ n: n++, titulo: vuelo ? "Traslado al aeropuerto y vuelo a " + origen.n : "Regreso a " + origen.n, tramo: { desde: orden[orden.length - 1].nombre, hasta: hastaFin, t: vuelta }, paradas: [], vueloFin: vueloVuelta });
    else if (dias.length && (vuelo || vuelta.km >= 5)) { dias[dias.length - 1].regreso = { desde: orden[orden.length - 1].nombre, hasta: hastaFin, t: vuelta }; dias[dias.length - 1].vueloFin = vueloVuelta; }
    var conDesc = {}; dias.forEach(function (d) { (d.descuentos || []).forEach(function (c) { conDesc[c.nombre] = c; }); });
    return { dias: dias, bases: orden, totalKm: totalKm, peajes: peajes, noches: Math.max(0, dias.length - 1), descuentos: Object.keys(conDesc).map(function (k) { return conDesc[k]; }), origen: origen, ints: ints, vuelo: vuelo, avisoMedio: avisoMedio, pescaReglas: datos.some(function (d) { return (d.pesca_reglas || []).length; }) };
  }

  // ---------- pantalla ----------
  var semilla = 1, ultimo = null;
  function el() { return CR.util.el.apply(null, arguments); }
  function miniatura(x) {
    var p = x.p || x, capa = x.capa || p._capa, f = tieneFoto(p) ? p.fotos[0] : null, ent = !f && CR.fotoEntorno ? CR.fotoEntorno(p, capa) : null;
    var caja = el("span", { clase: "plan-foto" + (f || ent ? "" : " sin-foto") });
    if (f || ent) {
      var im = el("img", { src: (f || ent.f).url, alt: "", loading: "lazy", decoding: "async" });
      im.onerror = function () { im.remove(); };
      caja.appendChild(im);
      if (ent) caja.appendChild(el("span", { clase: "marca-entorno", texto: "Entorno" }));
    } else if (CR.iconoNodo) caja.appendChild(CR.iconoNodo(capa, 22));
    return caja;
  }
  function abrir(p, capa) { var c = capaDe(capa || p._capa); CR.fichaCompleta ? CR.fichaCompleta(p, c) : CR.verEnMapa(p); }
  function filaParada(x, etiqueta, extra) {
    var p = x.p || x, capa = x.capa || p._capa;
    var sub = [etiqueta || CR.util.etiquetaTipo(p.tipo) || (capaDe(capa) || {}).nombre, (p.lugar && p.lugar.localidad) || (p.comuna && !/sin dato/i.test(p.comuna) ? p.comuna : ""), extra].filter(Boolean).join(" · ");
    return el("button", { clase: "plan-parada", type: "button", onclick: function () { abrir(p, capa); } }, [
      miniatura(x), el("span", { clase: "plan-parada-txt" }, [el("b", { texto: p.nombre }), el("span", { texto: sub })])
    ]);
  }
  function lineaTramo(tr, pre) {
    return el("p", { clase: "plan-tramo" }, [CR.iconoNodo ? CR.iconoNodo("viaje", 16) : null,
      el("span", { texto: (pre || "") + tr.desde + " → " + tr.hasta + " · " + fmtKm(tr.t.km) + " · ~" + fmtMin(tr.t.min) + (tr.t.real ? " por camino" : " (estimado)") })]);
  }

  function lineaVuelo(vu) {
    return el("div", { clase: "plan-vuelo" }, [
      el("span", { clase: "plan-vuelo-ico", "aria-hidden": "true", texto: "✈" }),
      el("span", { clase: "plan-vuelo-txt" }, [
        el("b", { texto: "Vuelo " + nombreAerop(vu.desde) + " → " + nombreAerop(vu.hasta) }),
        el("small", { texto: vu.ida ? "Retira el auto arrendado en el aeropuerto " + vu.hasta.n + "." : "Devuelve el auto en el aeropuerto " + vu.desde.n + " antes de embarcar." }),
        vu.ida ? el("a", { href: enlaceVuelos(vu.desde, vu.hasta), target: "_blank", rel: "noopener", texto: "Buscar vuelos y horarios ↗" }) : null
      ])
    ]);
  }
  function pintarPlan(res, plan, zona, faltan) {
    res.textContent = "";
    if (!plan) { res.appendChild(el("p", { clase: "nota", texto: "No encontramos suficientes lugares para armar un plan con esos datos. Prueba otra zona o más intereses." })); return; }
    var regiones = {}; plan.dias.forEach(function (d) { d.paradas.forEach(function (x) { regiones[x.p._region] = true; }); });
    res.appendChild(el("div", { clase: "plan-resumen" }, [
      el("p", { clase: "antetitulo", texto: "Tu itinerario" }),
      el("h2", { texto: plan.dias.length + " días por " + zona.n }),
      el("p", { texto: plan.vuelo
        ? "Desde " + plan.origen.n + " en avión a " + nombreAerop(plan.vuelo.hasta) + " y auto arrendado · bases en " + plan.bases.map(function (b) { return b.nombre; }).join(", ") + " · ~" + fmtKm(plan.totalKm) + " en auto desde y hasta el aeropuerto."
        : "Desde " + plan.origen.n + " · bases en " + plan.bases.map(function (b) { return b.nombre; }).join(", ") + " · ~" + fmtKm(plan.totalKm) + " en auto (ida, vuelta y traslados)." }),
      plan.avisoMedio ? el("p", { clase: "plan-aviso", texto: plan.avisoMedio }) : null,
      el("p", { clase: "plan-desc-resumen", texto: plan.descuentos.length
        ? plan.descuentos.length + (plan.descuentos.length === 1 ? " comercio" : " comercios") + " con descuento para socios en tu recorrido."
        : "Comercios con descuento en tu recorrido: aún ninguno. Aparecerán aquí a medida que se sumen a la red." }),
      faltan.length ? el("p", { clase: "plan-pase" }, [el("span", { texto: "Con el Pase, este plan también recorre " + faltan.map(function (s) { return (CR.region(s) || {}).nombre || s; }).join(window.CR_IDIOMA && CR_IDIOMA.en ? " and " : " y ") + ". " }),
        el("button", { clase: "enlace", type: "button", texto: "Ver el Pase", onclick: function () { CR.avisoPase(); } })]) : null
    ]));
    plan.dias.forEach(function (d) {
      var hijos = [el("h3", {}, [el("span", { clase: "plan-n", texto: "Día " + d.n }), el("span", { texto: d.titulo })])];
      if (d.vuelo) hijos.push(lineaVuelo(d.vuelo));
      if (d.tramo) hijos.push(lineaTramo(d.tramo, d.vuelo ? "En auto arrendado: " : ""));
      d.paradas.forEach(function (x) { hijos.push(filaParada(x, x.capa === "pesca" ? "Pesca" : x.capa === "trekking" ? "Sendero" : null)); });
      if (d.comida) hijos.push(filaParada({ p: d.comida, capa: "comida" }, "Para comer"));
      if (d.libre) hijos.push(el("p", { clase: "nota", texto: "Día libre: descansa o vuelve a tu lugar favorito de la zona." }));
      if (d.nocheEn) hijos.push(el("p", { clase: "plan-noche-t", texto: "Noche en " + d.nocheEn }));
      if (d.noche && d.noche.lista.length && d.mismaBase) hijos.push(el("p", { clase: "plan-noche-t", texto: "Noche en la misma base" }));
      else if (d.noche && d.noche.lista.length) {
        var nn = d.noche, VISIBLES = 3;
        hijos.push(el("p", { clase: "plan-noche-t", texto: (nn.capa === "camping" ? "Dónde acampar" : "Dónde dormir") + (nn.total > 1 ? " · " + nn.total + " opciones" : "") }));
        var filaNoche = function (q) { return filaParada({ p: q, capa: nn.capa }, null, nn.centro ? "a " + CR.util.fmtKm(km(q, nn.centro)) + " de la base" : ""); };
        nn.lista.slice(0, VISIBLES).forEach(function (q) { hijos.push(filaNoche(q)); });
        if (nn.lista.length > VISIBLES) {
          var mas = el("button", { clase: "boton secundario ancho plan-mas", type: "button", texto: "Ver " + (nn.lista.length - VISIBLES) + " opciones más" });
          mas.addEventListener("click", function () {
            nn.lista.slice(VISIBLES).forEach(function (q) { mas.parentNode.insertBefore(filaNoche(q), mas); });
            if (nn.total > nn.lista.length) mas.parentNode.insertBefore(el("p", { clase: "nota", texto: "Hay " + (nn.total - nn.lista.length) + " más en el mapa: activa la categoría " + (nn.capa === "camping" ? "Camping" : "Alojamiento") + "." }), mas);
            mas.remove();
          });
          hijos.push(mas);
        }
      }
      if (d.bencina) {
        if (d.bencina.p) hijos.push(filaParada({ p: d.bencina.p, capa: "bencineras" }, "Bencinera · a " + CR.util.fmtKm(d.bencina.d) + " de la base"));
        else hijos.push(el("p", { clase: "plan-aviso", texto: "Ojo: no tenemos bencineras registradas a menos de 40 km de esta base. Llena el estanque antes de llegar." }));
      }
      (d.descuentos || []).forEach(function (c) {
        hijos.push(el("p", { clase: "plan-desc" }, [el("span", { clase: "plan-desc-pct", texto: c.descuento + "%" }), el("span", { texto: "Descuento socio en " + c.nombre + (c.detalle ? " · " + c.detalle : "") })]));
      });
      if (d.regreso) hijos.push(lineaTramo(d.regreso, d.vueloFin ? "Al aeropuerto: " : "Regreso: "));
      if (d.vueloFin) hijos.push(lineaVuelo(d.vueloFin));
      res.appendChild(el("section", { clase: "plan-dia" }, hijos));
    });
    res.appendChild(presupuesto(plan));
    var paradas = []; plan.dias.forEach(function (d) { d.paradas.forEach(function (x) { paradas.push(x); }); });
    res.appendChild(el("div", { clase: "plan-acciones" }, [
      el("button", { clase: "boton primario ancho", type: "button", texto: "Guardar paradas en Mi ruta", onclick: function () {
        if (!CR.ruta) return;
        var antes = CR.ruta.lista().length;
        paradas.slice(0, 25).forEach(function (x) { CR.ruta.agregar(x.p, capaDe(x.capa)); });
        var ahora = CR.ruta.lista().length;
        if (CR.toast) CR.toast(ahora > antes ? (ahora - antes) + " paradas guardadas en Mi ruta." : "Esas paradas ya estaban en Mi ruta.");
      } }),
      el("button", { clase: "boton secundario ancho", type: "button", texto: "Otra propuesta", onclick: function () { semilla++; generar(); } })
    ]));
    if (plan.ints.pesca) res.appendChild(el("p", { clase: "nota", texto: "Pesca: confirma la temporada, las vedas y el acceso en cada ficha y en Sernapesca antes de pescar." }));
    res.appendChild(el("p", { clase: "nota", texto: "Itinerario sugerido con datos de OpenStreetMap, Wikipedia y Wikimedia Commons. Distancias por camino entre ciudades (OSRM) más acercamientos estimados. Confirma horarios, accesos y reservas antes de ir." }));
  }

  // ---------- presupuesto estimado ----------
  // Combustible y peajes: kilómetros del plan y tarifas troncales de la Ruta 5 (cr_viajes.json, tablas MOP 2026).
  // Alojamiento y comida: no hay tarifas reales en los datos, así que son supuestos editables y se rotulan así.
  var gasto = { personas: 2, rend: 12, precio: 1540, noche: 45000, comida: 15000, pasaje: 150000, arriendo: 40000 };
  try {
    var gv = JSON.parse(localStorage.getItem("cr_viaje") || "null"); if (gv) { if (gv.rend) gasto.rend = gv.rend; if (gv.precio) gasto.precio = gv.precio; }
    var gp = JSON.parse(localStorage.getItem("cr_plan_gasto") || "null"); if (gp) Object.keys(gasto).forEach(function (k) { if (gp[k] > 0) gasto[k] = gp[k]; });
  } catch (e) { /* sin almacenamiento */ }
  function pesos(n) { return "$" + Math.round(n).toLocaleString("es-CL"); }
  CR.presupuestoPlan = function (plan, g) {
    var litros = plan.totalKm / Math.max(1, g.rend), comb = litros * g.precio, aloj = plan.noches * g.noche, com = plan.dias.length * g.comida * g.personas;
    var prom = plan.descuentos.length ? plan.descuentos.reduce(function (s, c) { return s + c.descuento; }, 0) / plan.descuentos.length : 0;
    var pas = plan.vuelo ? (g.pasaje || 0) * g.personas : 0, arr = plan.vuelo ? (g.arriendo || 0) * plan.dias.length : 0;
    var total = comb + plan.peajes + aloj + com + pas + arr;
    return { litros: litros, comb: comb, peajes: plan.peajes, aloj: aloj, comida: com, pasajes: pas, arriendo: arr, total: total, porPersona: total / Math.max(1, g.personas), promDesc: prom };
  };
  function presupuesto(plan) {
    var caja = el("section", { clase: "plan-presupuesto", "aria-labelledby": "plan-pres-t" });
    var tabla = el("div", { clase: "plan-pres-tabla", "aria-live": "polite" });
    function campo(k, txt, paso) {
      var i = el("input", { type: "number", inputmode: "numeric", min: "0", step: paso, value: String(gasto[k]) });
      i.addEventListener("input", function () { gasto[k] = Math.max(0, Number(i.value) || 0); try { localStorage.setItem("cr_plan_gasto", JSON.stringify(gasto)); } catch (e) { /* nada */ } calc(); });
      return el("label", {}, [el("span", { texto: txt }), i]);
    }
    function fila(a, b, c) { return el("div", { clase: "plan-pres-fila" }, [el("span", {}, [a, c ? el("small", { texto: c }) : null]), el("b", { texto: b })]); }
    function calc() {
      var r = CR.presupuestoPlan(plan, gasto);
      tabla.textContent = "";
      tabla.appendChild(fila("Bencina", pesos(r.comb), Math.round(plan.totalKm).toLocaleString("es-CL") + " km · " + Math.round(r.litros) + " l a " + pesos(gasto.precio) + "/l"));
      tabla.appendChild(fila("Peajes Ruta 5", pesos(r.peajes), "plazas troncales, tarifas 2026; sin TAG urbano"));
      tabla.appendChild(fila("Alojamiento", pesos(r.aloj), plan.noches + " noches × " + pesos(gasto.noche) + " (supuesto)"));
      tabla.appendChild(fila("Comida", pesos(r.comida), plan.dias.length + " días × " + gasto.personas + " pers. × " + pesos(gasto.comida) + " (supuesto)"));
      if (plan.vuelo) {
        tabla.appendChild(fila("Pasajes de avión", pesos(r.pasajes), gasto.personas + " pers. × " + pesos(gasto.pasaje) + " ida y vuelta (supuesto: revisa el precio real en «Buscar vuelos»)"));
        tabla.appendChild(fila("Arriendo de auto", pesos(r.arriendo), plan.dias.length + " días × " + pesos(gasto.arriendo) + " (supuesto)"));
      }
      tabla.appendChild(el("div", { clase: "plan-pres-total" }, [el("span", { texto: "Total estimado" }), el("b", { texto: pesos(r.total) })]));
      tabla.appendChild(el("p", { clase: "nota", texto: pesos(r.porPersona) + " por persona." + (r.promDesc ? " Con los descuentos de socio de tu ruta (promedio " + Math.round(r.promDesc) + "%) podrías gastar menos en alojamiento y comida." : "") }));
    }
    caja.appendChild(el("h3", { id: "plan-pres-t", texto: "Presupuesto estimado" }));
    caja.appendChild(el("div", { clase: "plan-pres-campos" }, [campo("personas", "Personas", "1"), campo("rend", "Rendimiento (km/l)", "0.5"), campo("precio", "Bencina ($/l)", "10"), campo("noche", "Alojamiento por noche ($)", "1000"), campo("comida", "Comida por persona al día ($)", "1000"),
      plan.vuelo ? campo("pasaje", "Pasaje ida y vuelta por persona ($)", "1000") : null, plan.vuelo ? campo("arriendo", "Arriendo de auto por día ($)", "1000") : null].filter(Boolean)));
    caja.appendChild(tabla);
    caja.appendChild(el("p", { clase: "nota", texto: "Bencina y peajes salen de los kilómetros del plan. " + (plan.vuelo ? "Pasajes, arriendo, alojamiento y comida" : "Alojamiento y comida") + " son supuestos editables, no tarifas reales: ajústalos a lo que esperas gastar." }));
    calc();
    return caja;
  }

  var resultado = null;
  function generar() {
    if (!resultado) return;
    if (/^c:/.test(pref.zona) && !COMUNAS.length) { datosViajes().then(generar).catch(function () { CR.toast && CR.toast("No pudimos cargar las comunas."); }); return; }
    var zona = zonaDe(pref.zona), abiertas = zona.r.filter(function (s) { return CR.desbloqueada(s); }), faltan = zona.r.filter(function (s) { return !CR.desbloqueada(s); });
    if (!abiertas.length) { resultado.textContent = ""; CR.avisoPase(); return; }
    resultado.textContent = "";
    resultado.appendChild(el("p", { clase: "nota", texto: "Armando tu itinerario…" }));
    // cargarDatos trae los datos sin cambiar la región que el usuario tiene elegida.
    var cargas = abiertas.map(function (s) { return CR.datos[s] ? Promise.resolve(CR.datos[s]) : (CR.cargarDatos || CR.cargarRegion)(s); });
    Promise.all([datosViajes()].concat(cargas)).then(function (r) {
      var v = r[0], datos = r.slice(1).filter(Boolean);
      ultimo = armar(v, datos, { origen: pref.origen, dias: pref.dias, intereses: pref.intereses, medio: pref.medio, foco: zona.foco || null, semilla: semilla * 7919 + pref.dias });
      pintarPlan(resultado, ultimo, zona, faltan);
      resultado.scrollIntoView({ behavior: "smooth", block: "start" });
    }).catch(function () { resultado.textContent = ""; resultado.appendChild(el("p", { clase: "nota", texto: "No pudimos cargar los datos. Revisa tu conexión e inténtalo de nuevo." })); });
  }

  function pintar(cont) {
    cont.textContent = "";
    cont.appendChild(el("div", { clase: "plan-hero" }, [
      el("p", { clase: "antetitulo", texto: "Nuevo" }),
      el("h1", { texto: "Planifica tu aventura" }),
      el("p", { texto: "Cuéntanos desde dónde sales, a dónde vas y qué te gusta: armamos tu itinerario día a día con lugares reales, dónde dormir y cuánto manejas." })
    ]));
    var form = el("form", { clase: "plan-form", novalidate: "novalidate" });
    form.addEventListener("submit", function (e) { e.preventDefault(); semilla = 1; generar(); });
    var sO = el("select", { id: "plan-origen", "aria-label": "Desde dónde sales" });
    var sZ = el("select", { id: "plan-zona", "aria-label": "Hacia dónde quieres viajar" });
    datosViajes().then(function (v) {
      var gc = el("optgroup", { label: "Ciudades principales" }), esCiudad = {};
      v.ciudades.map(function (c) { return c.n; }).sort(function (a, b) { return a.localeCompare(b, "es"); }).forEach(function (n) {
        esCiudad[n] = true;
        var o = el("option", { value: n, texto: n }); if (n === pref.origen) o.selected = true; gc.appendChild(o);
      });
      sO.appendChild(gc);
      // Comunas por región: en el origen solo las que no están ya como ciudad; en el destino, todas.
      (CR.regiones || []).forEach(function (r) {
        var lista = (v.comunas || []).filter(function (c) { return c[3] === r.slug; }).sort(function (a, b) { return a[0].localeCompare(b[0], "es"); });
        if (!lista.length) return;
        var go = el("optgroup", { label: "Comunas · " + r.nombre }), gd = el("optgroup", { label: "Comunas · " + r.nombre + (CR.desbloqueada(r.slug) ? "" : " (con Pase)") });
        lista.forEach(function (c) {
          if (!esCiudad[c[0]]) { var o = el("option", { value: c[0], texto: c[0] }); if (c[0] === pref.origen) o.selected = true; go.appendChild(o); }
          var d = el("option", { value: "c:" + c[0], texto: c[0] }); if ("c:" + c[0] === pref.zona) d.selected = true; gd.appendChild(d);
        });
        if (go.children.length) sO.appendChild(go);
        sZ.appendChild(gd);
      });
    }).catch(function () { sO.appendChild(el("option", { value: "Santiago", texto: "Santiago" })); });
    var gz = el("optgroup", { label: "Zonas" }), gr = el("optgroup", { label: "Una región" });
    ZONAS.forEach(function (z) { var o = el("option", { value: z.k, texto: z.n }); if (z.k === pref.zona) o.selected = true; gz.appendChild(o); });
    (CR.regiones || []).forEach(function (r) { var o = el("option", { value: r.slug, texto: r.nombre + (CR.desbloqueada(r.slug) ? "" : " · con Pase") }); if (r.slug === pref.zona) o.selected = true; gr.appendChild(o); });
    sZ.appendChild(gz); sZ.appendChild(gr);
    sO.addEventListener("change", function () { pref.origen = sO.value; guardar(); });
    sZ.addEventListener("change", function () { pref.zona = sZ.value; guardar(); });
    var medio = el("div", { clase: "plan-opciones", role: "radiogroup", "aria-label": "Cómo viajas" }, [["auto", "🚗 En auto"], ["avion", "✈ Avión + auto arrendado"]].map(function (m) {
      var i = el("input", { type: "radio", name: "plan-medio", value: m[0] }); i.checked = (pref.medio || "auto") === m[0];
      i.addEventListener("change", function () { pref.medio = m[0]; guardar(); });
      return el("label", { clase: "plan-chip" }, [i, el("span", { texto: m[1] })]);
    }));
    var dur = el("div", { clase: "plan-opciones", role: "radiogroup", "aria-label": "Duración del viaje" }, DURACIONES.map(function (d) {
      var i = el("input", { type: "radio", name: "plan-dias", value: String(d) }); i.checked = pref.dias === d;
      i.addEventListener("change", function () { pref.dias = d; guardar(); });
      return el("label", { clase: "plan-chip" }, [i, el("span", { texto: d + " días" })]);
    }));
    var ints = el("div", { clase: "plan-opciones plan-intereses", role: "group", "aria-label": "Qué te interesa" }, INTERESES.map(function (x) {
      var i = el("input", { type: "checkbox", value: x[0] }); i.checked = pref.intereses.indexOf(x[0]) >= 0;
      i.addEventListener("change", function () {
        pref.intereses = pref.intereses.filter(function (k) { return k !== x[0]; });
        if (i.checked) pref.intereses.push(x[0]);
        guardar();
      });
      return el("label", { clase: "plan-chip" }, [i, el("span", { texto: x[1] })]);
    }));
    [["¿Desde dónde sales?", sO], ["¿Hacia dónde quieres viajar?", sZ], ["¿Cómo viajas?", medio], ["Duración del viaje", dur], ["¿Qué te interesa?", ints]].forEach(function (f) {
      form.appendChild(el("div", { clase: "plan-campo" }, [el("p", { clase: "plan-etiqueta", texto: f[0] }), f[1]]));
    });
    form.appendChild(el("button", { clase: "boton primario ancho", type: "submit", texto: "Generar itinerario personalizado" }));
    cont.appendChild(form);
    resultado = el("div", { clase: "plan-resultado", id: "plan-resultado", "aria-live": "polite" });
    cont.appendChild(resultado);
    if (ultimo) pintarPlan(resultado, ultimo, zonaDe(pref.zona), zonaDe(pref.zona).r.filter(function (s) { return !CR.desbloqueada(s); }));
  }

  // Acceso destacado en la portada, bajo los cuatro botones principales.
  function tarjetaInicio() {
    var bot = document.querySelector("#vista-inicio .botones-inicio");
    if (!bot || document.getElementById("tarjeta-planifica")) return;
    var a = el("a", { clase: "tarjeta-planifica", id: "tarjeta-planifica", href: "#planifica" }, [
      el("span", { clase: "tp-ico", "aria-hidden": "true" }, [CR.iconoNodo ? CR.iconoNodo("ruta", 26) : null]),
      el("span", { clase: "tp-txt" }, [el("b", { texto: "Planifica tu aventura" }), el("span", { texto: "Tu itinerario día a día según lo que te gusta" })]),
      el("span", { clase: "tp-flecha", "aria-hidden": "true", texto: "›" })
    ]);
    bot.parentNode.insertBefore(a, bot.nextSibling);
  }

  CR.planificador = { armar: armar, zonas: ZONAS, pref: pref, generar: generar };

  CR.modulos.push({
    nombre: "planificador",
    iniciar: function () {
      tarjetaInicio();
      if (CR.registrarVista) CR.registrarVista("planifica", pintar);
      document.addEventListener("cr:pase", function () { if (location.hash === "#planifica") pintar(document.getElementById("vista-planifica")); });
    }
  });
})();
