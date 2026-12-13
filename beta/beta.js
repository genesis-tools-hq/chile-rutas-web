/* Solo beta: fotos desde la app principal (no se duplican 200 MB). */
(function () {
  function fijar(el) { var s = el.getAttribute && el.getAttribute("src"); if (s && /^datos\/fotos\//.test(s)) el.setAttribute("src", "/" + s); }
  new MutationObserver(function (ms) { ms.forEach(function (m) {
    if (m.type === "attributes") fijar(m.target);
    else m.addedNodes.forEach(function (n) { if (n.nodeType === 1) { fijar(n); if (n.querySelectorAll) n.querySelectorAll("img[src^='datos/fotos/']").forEach(fijar); } });
  }); }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["src"] });
})();
