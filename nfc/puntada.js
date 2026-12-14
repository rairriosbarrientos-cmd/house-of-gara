/*
 * GARA · La Última Puntada — botón discreto "Abrir mi invitación" en la página de verificación.
 * La página ya sabe qué pieza es (folio en el título). No toca las URLs de las tarjetas NFC.
 * Solo aparece si el servidor confirma que la pieza tiene una invitación emitida.
 */
(function () {
  'use strict';
  if (window.__garaPuntada) return;
  window.__garaPuntada = true;
  var m = document.title.match(/(GA-[A-Z]{2}-\d{2}-\d{6})/);
  if (!m) return;
  var folio = m[1];
  var CSS = '.gp-inv{display:flex;justify-content:center;margin:18px auto 0}' +
    '.gp-inv a{display:inline-flex;align-items:center;gap:10px;padding:10px 18px;border:1px solid #c8a14e55;border-radius:999px;' +
    'color:#e6cf9c;font-size:10px;letter-spacing:.22em;text-transform:uppercase;text-decoration:none;background:#1a120c66;transition:border-color .3s,background .3s}' +
    '.gp-inv a:hover{border-color:#e6cf9c;background:#e6cf9c14}' +
    '.gp-inv svg{flex:none}';
  function ancla() {
    // el saludo del certificado ("Hola, X. Esta pieza es tuya y está registrada…"), no el de la animación de entrada
    var ps = document.querySelectorAll('p');
    for (var i = ps.length - 1; i >= 0; i--) {
      var p = ps[i];
      if (/Esta pieza es tuya/.test(p.textContent) && p.textContent.length < 200 && !p.closest('.nfc-verify') && !/nfc-verify/.test(p.className)) return p;
    }
    return null;
  }
  function poner(tuya) {
    if (document.querySelector('.gp-inv')) return true;
    var a = ancla();
    if (!a) return false;
    if (!document.getElementById('gp-css')) { var st = document.createElement('style'); st.id = 'gp-css'; st.textContent = CSS; document.head.appendChild(st); }
    var box = document.createElement('div');
    box.className = 'gp-inv';
    var link = document.createElement('a');
    link.href = '/puntada/?p=' + encodeURIComponent(folio);
    link.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">' +
      '<path d="M4 7h16v12H4z"/><path d="M4 7l8 6 8-6"/></svg>' + (tuya ? 'Abrir mi pieza' : 'Abrir mi invitación');
    box.appendChild(link);
    a.insertAdjacentElement('afterend', box);
    return true;
  }
  fetch('/api/puntada/estado?folio=' + encodeURIComponent(folio), { credentials: 'same-origin' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      if (!d || !d.invitacion) return;
      var n = 0;
      (function intento() { if (!poner(d.tuya) && ++n < 20) setTimeout(intento, 400); })();
    })
    .catch(function () {});
})();
