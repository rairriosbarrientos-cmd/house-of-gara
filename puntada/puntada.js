// GARA · La Última Puntada — página privada del dueño.
// El acceso es con Face ID / huella (passkey). Todo el contenido privado llega del servidor solo con la sesión del dueño.
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var W = window.SimpleWebAuthnBrowser;
  var vistas = ['v-invitacion', 'v-acceso', 'v-mias', 'v-archivo', 'v-mensaje'];
  function ver(id) { vistas.forEach(function (v) { $(v).classList.toggle('oculto', v !== id); }); window.scrollTo(0, 0); }
  function mensaje(t) { $('mensaje-texto').textContent = t; ver('v-mensaje'); }
  function api(ruta, datos) {
    var op = datos ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(datos), credentials: 'same-origin' } : { credentials: 'same-origin' };
    return fetch('/api/puntada/' + ruta, op).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) { d.status = r.status; return d; });
    }).catch(function () { return { ok: false, status: 0, error: 'Sin conexión. Intenta de nuevo.' }; });
  }
  var folio = (new URLSearchParams(location.search).get('p') || '').toUpperCase();
  var soportado = !!(W && W.browserSupportsWebAuthn && W.browserSupportsWebAuthn());
  function textoError(e) {
    var n = e && e.name;
    if (n === 'NotAllowedError' || n === 'AbortError') return 'Se canceló. Toca el botón para intentarlo otra vez.';
    if (n === 'InvalidStateError') return 'Este celular ya está registrado para esta pieza. Usa "Entrar con Face ID".';
    return 'Tu celular no pudo usar Face ID o huella. Intenta otra vez.';
  }

  function pie(sesion, verify) {
    var p = $('pie'); p.innerHTML = '';
    if (verify) { var a = document.createElement('a'); a.href = verify; a.textContent = 'Ver el registro público de la pieza'; p.appendChild(a); p.appendChild(document.createElement('br')); }
    if (sesion) {
      var b = document.createElement('button'); b.className = 'enlace'; b.type = 'button'; b.textContent = 'Cerrar sesión en este celular';
      b.onclick = function () { api('salir', {}).then(function () { location.reload(); }); };
      p.appendChild(b);
    }
  }
  function titulos(nombre, f) {
    document.querySelectorAll('.t-pieza').forEach(function (e) { e.textContent = nombre.toUpperCase(); });
    document.querySelectorAll('.t-folio').forEach(function (e) { e.textContent = f; });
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
      $('ar-regalo-caja').classList.toggle('oculto', !d.regalo);
      if (d.regalo) { $('ar-regalo').textContent = '“' + d.regalo.texto + '”'; $('ar-regalo-de').textContent = d.regalo.de ? 'Un mensaje de ' + d.regalo.de : 'Un mensaje para ti'; }
      $('ar-nota-caja').classList.toggle('oculto', !(d.nota && d.nota.trim()));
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
      ver('v-archivo'); pie(true, d.verify);
      if (window.GaraBitacora) window.GaraBitacora.cargar(d.folio, d.pieza);
      return d;
    });
  }

  function puerta(f) {
    return api('estado?folio=' + encodeURIComponent(f)).then(function (e) {
      if (e.tuya) return archivo(f);
      if (!e.nombre) { mensaje('No encontramos esta pieza.'); return; }
      titulos(e.nombre, f);
      if (!e.invitacion) { mensaje('Esta pieza no tiene una invitación activa.'); return; }
      ver(e.activada ? 'v-acceso' : 'v-invitacion');
      if (!soportado) {
        var t = 'Este navegador no puede usar Face ID. Ábrelo en Safari (iPhone) o Chrome (Android).';
        $(e.activada ? 'a-acceso' : 'a-canjear').textContent = t;
      }
    });
  }

  function mias() {
    return api('mias').then(function (d) {
      if (!d.sesion || !d.piezas.length) { mensaje('Acerca tu celular a tu pieza GARA para abrirla.'); pie(false); return; }
      if (d.piezas.length === 1) { folio = d.piezas[0].folio; history.replaceState(null, '', '/puntada/?p=' + encodeURIComponent(folio)); return archivo(folio); }
      var l = $('mias-lista'); l.innerHTML = '';
      d.piezas.forEach(function (x) {
        var a = document.createElement('a'); a.href = '/puntada/?p=' + encodeURIComponent(x.folio);
        a.textContent = x.pieza; var s = document.createElement('small'); s.textContent = x.folio + (x.para ? ' · Hecha para ' + x.para : ''); a.appendChild(s); l.appendChild(a);
      });
      ver('v-mias'); pie(true);
    });
  }

  // ---- canjear el código y registrar Face ID ----
  $('codigo').addEventListener('input', function (e) {
    var v = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
    e.target.value = v.replace(/(.{4})(?=.)/g, '$1-');
  });
  $('f-canjear').addEventListener('submit', function (e) {
    e.preventDefault();
    var b = e.target.querySelector('button'), a = $('a-canjear');
    if (!soportado) return;
    b.disabled = true; a.className = 'aviso'; a.textContent = '';
    api('canjear', { folio: folio, codigo: $('codigo').value }).then(function (d) {
      if (!d.ok) { b.disabled = false; a.className = 'aviso error'; a.textContent = d.error || 'Algo falló. Intenta de nuevo.'; if (d.yaActivada) setTimeout(function () { ver('v-acceso'); }, 1600); return; }
      return W.startRegistration({ optionsJSON: d.opciones }).then(function (resp) {
        a.textContent = 'Abriendo…';
        return api('registrar', { token: d.token, respuesta: resp });
      }).then(function (r) {
        b.disabled = false;
        if (!r.ok) { a.className = 'aviso error'; a.textContent = r.error; return; }
        archivo(r.folio);
      }).catch(function (er) { b.disabled = false; a.className = 'aviso error'; a.textContent = textoError(er) + ' Tu código sigue sin usarse.'; });
    });
  });

  // ---- volver a entrar con Face ID ----
  $('b-acceso').addEventListener('click', function () {
    var b = this, a = $('a-acceso');
    if (!soportado) return;
    b.disabled = true; a.className = 'aviso'; a.textContent = '';
    api('acceso-opciones', { folio: folio }).then(function (d) {
      if (!d.ok) { b.disabled = false; a.className = 'aviso error'; a.textContent = d.error; return; }
      return W.startAuthentication({ optionsJSON: d.opciones }).then(function (resp) {
        return api('acceso', { token: d.token, respuesta: resp });
      }).then(function (r) {
        b.disabled = false;
        if (!r.ok) { a.className = 'aviso error'; a.textContent = r.error; return; }
        archivo(r.folio);
      }).catch(function (er) { b.disabled = false; a.className = 'aviso error'; a.textContent = (er && er.name === 'NotAllowedError') ? 'No te reconoció. Si esta pieza es tuya, vuelve a intentarlo; si cambiaste de celular, escríbenos.' : textoError(er); });
    });
  });

  // ---- arranque ----
  if (folio) {
    api('archivo?folio=' + encodeURIComponent(folio)).then(function (d) { return d.ok ? archivo(folio) : puerta(folio); });
  } else {
    mias();
  }
})();
