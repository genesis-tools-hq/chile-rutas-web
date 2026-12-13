/* Chile Rutas — instalar como aplicación (pantalla de inicio, pantalla completa, sin barra del navegador).
   - Android, Chrome y Edge de escritorio: usa el aviso nativo de instalación (beforeinstallprompt).
   - iPhone y iPad: Apple no permite instalar desde un botón; se muestran los pasos (Safari o Chrome).
   - Dentro de la app instalada no se muestra nada de esto (body.en-app). */
(function () {
  "use strict";
  var CR = window.CR = window.CR || {};
  CR.modulos = CR.modulos || [];
  var CLAVE_NO = "cr_instalar_no", DIAS_NO = 14;
  var aviso = null;  // evento beforeinstallprompt guardado para usarlo cuando el usuario toque «Instalar»

  function enApp() {
    try { if (window.matchMedia("(display-mode: standalone)").matches || window.matchMedia("(display-mode: fullscreen)").matches) return true; } catch (e) {}
    return window.navigator.standalone === true;
  }
  var ua = navigator.userAgent || "";
  var esIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var esChromeIOS = esIOS && /CriOS/.test(ua), esOtroIOS = esIOS && /FxiOS|EdgiOS|OPiOS/.test(ua);
  CR.instalacion = { enApp: enApp, esIOS: esIOS };

  function leer(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function escribir(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function descartadaHace() { var t = Number(leer(CLAVE_NO) || 0); return t ? (Date.now() - t) / 864e5 : Infinity; }

  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    aviso = e;
    pintar();
  });
  window.addEventListener("appinstalled", function () {
    aviso = null;
    document.body.classList.add("instalada");
    pintar();
    CR.aviso && CR.aviso("¡Listo! Chile Rutas quedó instalada. Ábrela desde el ícono en tu pantalla de inicio.");
  });

  function paso(n, nodos) {
    var el = CR.util.el;
    return el("li", { clase: "paso-instalar" }, [el("span", { clase: "num-paso", texto: String(n) }), el("span", {}, nodos)]);
  }
  function ico(n) { return el2("span", { clase: "ico-en-texto", "aria-hidden": "true" }, [CR.iconoNodo ? CR.iconoNodo(n, 18) : ""]); }
  function el2(t, a, h) { return CR.util.el(t, a, h); }

  function pasosIOS() {
    var el = CR.util.el, pasos;
    if (esChromeIOS) {
      pasos = [paso(1, ["Toca ", ico("compartir"), el("b", { texto: " Compartir" }), ", a la derecha de la barra de direcciones."]),
        paso(2, ["Elige ", el("b", { texto: "«Agregar a pantalla de inicio»" }), " (si no aparece, desliza la lista hacia abajo)."]),
        paso(3, ["Toca ", el("b", { texto: "«Agregar»" }), ". El ícono de Chile Rutas queda junto a tus otras apps."])];
    } else if (esOtroIOS) {
      pasos = [paso(1, ["Abre el menú del navegador ", ico("menu"), " o el botón ", ico("compartir"), el("b", { texto: " Compartir" }), "."]),
        paso(2, ["Elige ", el("b", { texto: "«Agregar a pantalla de inicio»" }), "."]),
        paso(3, ["Si no aparece, abre esta página en ", el("b", { texto: "Safari" }), " y repite."])];
    } else {
      pasos = [paso(1, ["Toca ", ico("compartir"), el("b", { texto: " Compartir" }), " en la barra de Safari (abajo, o arriba en iPad)."]),
        paso(2, ["Desliza y elige ", ico("agregar"), el("b", { texto: " «Agregar a inicio»" }), "."]),
        paso(3, ["Toca ", el("b", { texto: "«Agregar»" }), ". El ícono de Chile Rutas queda junto a tus otras apps."])];
    }
    return el("ol", { clase: "pasos-instalar" }, pasos);
  }

  function hojaInstalar() {
    var el = CR.util.el;
    var nodos = [el("h2", { id: "hoja-titulo", texto: "Instala Chile Rutas" }),
      el("p", { texto: "Queda como una app en tu teléfono: se abre desde su ícono, a pantalla completa, sin la barra del navegador y funciona sin señal en lo que ya viste." })];
    if (esIOS) {
      nodos.push(pasosIOS());
      nodos.push(el("p", { clase: "nota", texto: "En iPhone la app instalada guarda sus datos aparte del navegador: si ya activaste tu Pase, ábrela desde el ícono e ingresa tu código una vez en «Desbloquear Chile completo»." }));
    } else {
      nodos.push(el("ol", { clase: "pasos-instalar" }, [
        paso(1, ["Abre el menú del navegador ", ico("menu"), " (los tres puntos)."]),
        paso(2, ["Elige ", el("b", { texto: "«Instalar aplicación»" }), " o ", el("b", { texto: "«Agregar a la pantalla principal»" }), "."]),
        paso(3, ["Confirma con ", el("b", { texto: "«Instalar»" }), "."])
      ]));
    }
    CR.abrirHoja(nodos);
  }

  function instalar() {
    if (aviso) {
      var e = aviso; aviso = null;
      e.prompt();
      (e.userChoice || Promise.resolve({})).then(function (r) { if (!r || r.outcome !== "accepted") pintar(); });
      return;
    }
    hojaInstalar();
  }
  CR.instalarApp = instalar;
  CR.instalacion.hoja = hojaInstalar;

  function tarjeta() {
    var el = CR.util.el;
    return el("aside", { clase: "tarjeta instalar", id: "tarjeta-instalar", "aria-label": "Instalar la app" }, [
      el("span", { clase: "instalar-ico", "aria-hidden": "true" }, [el("img", { src: "icono-192.png", alt: "", width: "52", height: "52" })]),
      el("div", { clase: "instalar-texto" }, [
        el("b", { texto: "Lleva Chile Rutas como app" }),
        el("span", { texto: "Con su ícono en tu teléfono, a pantalla completa y lista para usar sin señal." })
      ]),
      el("div", { clase: "instalar-acciones" }, [
        el("button", { clase: "boton primario", type: "button", onclick: instalar }, [CR.iconoNodo ? CR.iconoNodo("instalar", 18) : "", "Instalar app"]),
        el("button", { clase: "boton secundario", type: "button", texto: "Ahora no", onclick: function () { escribir(CLAVE_NO, String(Date.now())); pintar(); } })
      ])
    ]);
  }

  function pintar() {
    var actual = document.getElementById("tarjeta-instalar");
    var mostrar = !enApp() && !CR.enPlay && !document.body.classList.contains("instalada") && descartadaHace() > DIAS_NO
      && (aviso || esIOS || /Android/.test(ua));
    if (!mostrar) { if (actual) actual.remove(); return; }
    if (actual) return;
    var ancla = document.querySelector("#vista-inicio .botones-inicio");
    if (ancla) ancla.parentNode.insertBefore(tarjeta(), ancla.nextSibling);
  }

  CR.modulos.push({
    nombre: "instalar",
    iniciar: function () {
      if (enApp()) document.body.classList.add("en-app");
      pintar();
      try { window.matchMedia("(display-mode: standalone)").addEventListener("change", function () { document.body.classList.toggle("en-app", enApp()); pintar(); }); } catch (e) {}
    }
  });
})();
