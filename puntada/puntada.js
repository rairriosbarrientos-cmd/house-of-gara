// GARA · La Última Puntada — página privada del dueño.
// Todo el contenido privado llega del servidor solo con la sesión del dueño; esta página no guarda nada.
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var vistas = ['v-invitacion', 'v-enviado', 'v-enlace', 'v-mias', 'v-archivo', 'v-mensaje'];
  function ver(id) { vistas.forEach(function (v) { $(v).classList.toggle('oculto', v !== id); }); window.scrollTo(0, 0); }
  function mensaje(t) { $('mensaje-texto').textContent = t; ver('v-mensaje'); }
  function api(ruta, datos) {
    var op = datos ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(datos), credentials: 'same-origin' } : { credentials: 'same-origin' };
    return fetch('/api/puntada/' + ruta, op).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) { d.status = r.status; return d; });
    }).catch(function () { return { ok: false, status: 0, error: 'Sin conexión. Intenta de nuevo.' }; });
  }
  var qs = new URLSearchParams(location.search);
  var folio = (qs.get('p') || '').toUpperCase();
  var hash = new URLSearchParams(location.hash.slice(1));
  // borrar el token de la barra de direcciones en cuanto lo leemos
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);

  function pie(sesion) {
    var p = $('pie'); p.innerHTML = '';
    if (sesion) {
      var b = document.createElement('button'); b.className = 'enlace'; b.type = 'button'; b.textContent = 'Cerrar sesión';
      b.onclick = function () { api('salir', {}).then(function () { location.href = folio ? '/puntada/?p=' + encodeURIComponent(folio) : '/puntada/'; }); };
      p.appendChild(b);
    }
  }

  function archivo(f) {
    mensaje('Abriendo…');
    return api('archivo?folio=' + encodeURIComponent(f)).then(function (d) {
      if (!d.ok) return d;
      document.title = d.pieza + ' · GARA';
      $('ar-pieza').textContent = d.pieza.toUpperCase();
      $('ar-para').textContent = d.para ? 'Hecha para ' + d.para : '';
      $('ar-para').classList.toggle('oculto', !d.para);
      $('ar-folio').textContent = d.folio;
      var hayNota = !!(d.nota && d.nota.trim());
      $('ar-nota-caja').classList.toggle('oculto', !hayNota);
      $('ar-nota').textContent = d.nota || '';
      var fi = $('ar-firma'); fi.textContent = '';
      if (d.firma) { fi.appendChild(document.createTextNode(d.firma)); var s = document.createElement('small'); s.textContent = 'GARA · Hecho a mano en México'; fi.appendChild(s); }
      var h = $('ar-historia'); h.innerHTML = '';
      (d.historia || []).forEach(function (x) {
        if (x.titulo) { var t = document.createElement('h3'); t.textContent = x.titulo; h.appendChild(t); }
        var p = document.createElement('p'); p.textContent = x.texto; h.appendChild(p);
      });
      $('ar-historia-caja').classList.toggle('oculto', !(d.historia || []).length);
      var fo = $('ar-fotos'); fo.innerHTML = '';
      (d.fotos || []).forEach(function (x) {
        var fig = document.createElement('figure'); var im = document.createElement('img');
        im.src = x.url; im.alt = x.pie || ''; im.loading = 'lazy'; fig.appendChild(im);
        if (x.pie) { var c = document.createElement('figcaption'); c.textContent = x.pie; fig.appendChild(c); }
        fo.appendChild(fig);
      });
      $('ar-fotos-caja').classList.toggle('oculto', !(d.fotos || []).length);
      ver('v-archivo');
      pie(true);
      if (d.verify) { var a = document.createElement('a'); a.href = d.verify; a.textContent = 'Ver el registro público de la pieza'; var p = $('pie'); p.insertBefore(document.createElement('br'), p.firstChild); p.insertBefore(a, p.firstChild); }
      return d;
    });
  }

  function invitacion(f) {
    return api('estado?folio=' + encodeURIComponent(f)).then(function (e) {
      if (e.tuya) return archivo(f);
      if (!e.nombre) { mensaje('No encontramos esta pieza.'); return; }
      $('inv-pieza').textContent = e.nombre.toUpperCase();
      $('inv-folio').textContent = f;
      if (!e.invitacion) { mensaje('Esta pieza no tiene una invitación activa.'); return; }
      ver('v-invitacion');
      // si ya tiene sesión pero esta pieza no es suya, igual puede canjear
    });
  }

  function mias() {
    return api('mias').then(function (d) {
      if (!d.sesion) { ver('v-enlace'); pie(false); return; }
      if (d.piezas.length === 1) { folio = d.piezas[0].folio; history.replaceState(null, '', '/puntada/?p=' + encodeURIComponent(folio)); return archivo(folio); }
      var l = $('mias-lista'); l.innerHTML = '';
      d.piezas.forEach(function (x) {
        var a = document.createElement('a'); a.href = '/puntada/?p=' + encodeURIComponent(x.folio);
        a.textContent = x.pieza; var s = document.createElement('small'); s.textContent = x.folio + (x.para ? ' · Hecha para ' + x.para : ''); a.appendChild(s); l.appendChild(a);
      });
      if (!d.piezas.length) { mensaje('Todavía no tienes piezas vinculadas a ' + d.correo + '.'); pie(true); return; }
      ver('v-mias'); pie(true);
    });
  }

  // ---- formularios ----
  $('codigo').addEventListener('input', function (e) {
    var v = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
    e.target.value = v.replace(/(.{4})(?=.)/g, '$1-');
  });
  $('f-canjear').addEventListener('submit', function (e) {
    e.preventDefault();
    var b = e.target.querySelector('button'), a = $('a-canjear');
    b.disabled = true; a.className = 'aviso'; a.textContent = '';
    api('canjear', { folio: folio, codigo: $('codigo').value, correo: $('correo').value }).then(function (d) {
      b.disabled = false;
      if (d.ok) { $('enviado-texto').textContent = d.mensaje; ver('v-enviado'); return; }
      a.className = 'aviso error'; a.textContent = d.error || 'Algo falló. Intenta de nuevo.';
      if (d.yaActivada) { a.textContent += ' '; }
    });
  });
  $('f-enlace').addEventListener('submit', function (e) {
    e.preventDefault();
    var b = e.target.querySelector('button'), a = $('a-enlace');
    b.disabled = true; a.className = 'aviso'; a.textContent = '';
    api('enlace', { correo: $('correo2').value }).then(function (d) {
      b.disabled = false;
      if (d.ok) { $('enviado-texto').textContent = d.mensaje; ver('v-enviado'); return; }
      a.className = 'aviso error'; a.textContent = d.error || 'Algo falló. Intenta de nuevo.';
    });
  });
  document.querySelectorAll('[data-ir]').forEach(function (b) { b.onclick = function () { ver(b.getAttribute('data-ir')); }; });

  // ---- arranque ----
  if (hash.get('activar')) {
    mensaje('Confirmando tu correo…');
    api('confirmar', { token: hash.get('activar') }).then(function (d) {
      if (!d.ok) { mensaje(d.error || 'No se pudo confirmar.'); return; }
      folio = d.folio; history.replaceState(null, '', '/puntada/?p=' + encodeURIComponent(folio));
      archivo(folio);
    });
  } else if (hash.get('entrar')) {
    mensaje('Entrando…');
    api('entrar', { token: hash.get('entrar') }).then(function (d) {
      if (!d.ok) { mensaje(d.error || 'No se pudo entrar.'); $('pie').innerHTML = ''; var b = document.createElement('button'); b.className = 'enlace'; b.textContent = 'Pedir un enlace nuevo'; b.onclick = function () { ver('v-enlace'); }; $('pie').appendChild(b); return; }
      folio ? archivo(folio) : mias();
    });
  } else if (folio) {
    // ¿ya es el dueño con sesión? si no, mostrar la invitación
    api('archivo?folio=' + encodeURIComponent(folio)).then(function (d) {
      if (d.ok) return archivo(folio);
      return invitacion(folio);
    });
  } else {
    mias();
  }
})();
