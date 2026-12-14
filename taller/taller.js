// GARA · panel del taller de La Última Puntada. Todo pasa por el servidor con la clave del taller.
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var clave = '';
  try { clave = sessionStorage.getItem('gara-taller') || ''; } catch (e) {}
  var piezas = [];
  var NOMBRE_ESTADO = { pendiente: 'Pendiente', activada: 'Activada', revocada: 'Revocada' };

  function api(accion, datos) {
    return fetch('/api/puntada/taller/' + accion, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-gara-taller': clave },
      body: JSON.stringify(datos || {}), credentials: 'same-origin'
    }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { d.status = r.status; return d; }); })
      .catch(function () { return { ok: false, error: 'Sin conexión.' }; });
  }
  function aviso(id, t, error) { var a = $(id); a.textContent = t || ''; a.className = 'aviso' + (error ? ' error' : ''); }
  var folio = function () { return $('pieza').value; };

  function cargar(sel) {
    return api('piezas').then(function (d) {
      if (!d.ok) { if (d.status === 401) { salirClave(d.error); } return; }
      piezas = d.piezas;
      var s = $('pieza'), actual = sel || s.value;
      s.innerHTML = '';
      piezas.forEach(function (p) {
        var o = document.createElement('option'); o.value = p.folio;
        o.textContent = p.nombre + ' · ' + p.folio + (p.prueba ? ' (prueba)' : '') + (p.invitacion ? ' — ' + NOMBRE_ESTADO[p.invitacion.estado] : '');
        s.appendChild(o);
      });
      if (actual) s.value = actual;
      tabla(); mostrar();
    });
  }
  function tabla() {
    var t = $('tabla'); t.innerHTML = '';
    piezas.forEach(function (p) {
      var tr = document.createElement('tr'), e = p.invitacion ? p.invitacion.estado : 'ninguna';
      tr.innerHTML = '<td></td><td></td><td><span class="chip ' + e + '"></span></td>';
      tr.children[0].textContent = p.nombre; tr.children[1].textContent = p.folio;
      tr.children[2].firstChild.textContent = NOMBRE_ESTADO[e] || 'Sin invitación';
      t.appendChild(tr);
    });
  }
  function mostrar() {
    var p = piezas.filter(function (x) { return x.folio === folio(); })[0];
    if (!p) return;
    var i = p.invitacion, e = i ? i.estado : 'ninguna';
    $('estado').className = 'chip ' + e;
    $('estado').textContent = NOMBRE_ESTADO[e] || 'Sin invitación';
    var det = [];
    if (i) {
      det.push('Emitida ' + new Date(i.emitida).toLocaleDateString('es-MX'));
      if (i.activada) det.push('Abierta el ' + new Date(i.activada).toLocaleDateString('es-MX') + ' con ' + i.dispositivos + ' Face ID');
      if (i.revocada) det.push('Revocada ' + new Date(i.revocada).toLocaleDateString('es-MX'));
    }
    $('estado-detalle').textContent = det.join(' · ');
    $('emitir').disabled = !!(i && i.estado !== 'revocada');
    $('sustituir').disabled = !(i && i.estado !== 'revocada');
    $('revocar').disabled = !(i && i.estado !== 'revocada');
    contenido();
  }
  function emitir(accion) {
    if (accion === 'sustituir' && !confirm('El código anterior dejará de servir' + (/activada/.test($('estado').className) ? ' y el dueño actual perderá el acceso' : '') + '. ¿Sustituir?')) return;
    aviso('a-inv', '');
    api(accion, { folio: folio() }).then(function (d) {
      if (!d.ok) return aviso('a-inv', d.error, true);
      $('codigo-texto').textContent = d.codigo;
      $('codigo-nuevo').classList.remove('oculto');
      cargar(folio());
    });
  }
  $('emitir').onclick = function () { emitir('emitir'); };
  $('sustituir').onclick = function () { emitir('sustituir'); };
  $('revocar').onclick = function () {
    if (!confirm('El código dejará de servir y, si ya estaba abierta, el dueño perderá el acceso. ¿Revocar?')) return;
    api('revocar', { folio: folio() }).then(function (d) { if (!d.ok) return aviso('a-inv', d.error, true); aviso('a-inv', 'Revocada.'); cargar(folio()); });
  };
  $('copiar').onclick = function () {
    var t = $('codigo-texto').textContent;
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { aviso('a-inv', 'Código copiado.'); }, function () { aviso('a-inv', 'Selecciónalo y cópialo a mano.'); });
  };
  $('pieza').onchange = function () { $('codigo-nuevo').classList.add('oculto'); aviso('a-inv', ''); mostrar(); };

  // ---- contenido privado ----
  function filaHist(h) {
    var d = document.createElement('div'); d.className = 'hist';
    var t = document.createElement('input'); t.className = 'correo'; t.placeholder = 'Título (opcional)'; t.value = h.titulo || '';
    var x = document.createElement('textarea'); x.placeholder = 'Qué se hizo en este paso'; x.value = h.texto || ''; x.style.minHeight = '90px';
    var b = document.createElement('button'); b.type = 'button'; b.className = 'secundario peq'; b.textContent = 'Quitar'; b.onclick = function () { d.remove(); };
    d.appendChild(t); d.appendChild(x); d.appendChild(b); $('c-historia').appendChild(d);
  }
  $('agregar-hist').onclick = function () { filaHist({}); };
  function contenido() {
    api('contenido', { folio: folio() }).then(function (d) {
      if (!d.ok) return;
      var c = d.contenido;
      $('c-pieza').value = c.pieza || ''; $('c-para').value = c.para || ''; $('c-regalo').value = (c.regalo && c.regalo.texto) || ''; $('c-regalo-de').value = (c.regalo && c.regalo.de) || ''; $('c-nota').value = c.nota || ''; $('c-firma').value = c.firma || '';
      $('c-historia').innerHTML = ''; (c.historia || []).forEach(filaHist);
      var fo = $('c-fotos'); fo.innerHTML = '';
      (c.fotos || []).forEach(function (f) {
        var fig = document.createElement('figure'); var im = document.createElement('img'); fig.appendChild(im);
        api('foto', { folio: folio(), id: f.id }).then(function (r) { if (r.ok) im.src = 'data:' + r.tipo + ';base64,' + r.datos; });
        var cap = document.createElement('div'); cap.textContent = f.pie || ''; fig.appendChild(cap);
        var b = document.createElement('button'); b.type = 'button'; b.className = 'secundario peq'; b.textContent = 'Borrar';
        b.onclick = function () { if (confirm('¿Borrar esta foto?')) api('borrar-foto', { folio: folio(), id: f.id }).then(contenido); };
        fig.appendChild(b); fo.appendChild(fig);
      });
    });
  }
  $('guardar').onclick = function () {
    var historia = [].map.call(document.querySelectorAll('#c-historia .hist'), function (d) { return { titulo: d.querySelector('input').value, texto: d.querySelector('textarea').value }; });
    api('guardar', { folio: folio(), pieza: $('c-pieza').value, para: $('c-para').value, nota: $('c-nota').value, firma: $('c-firma').value, regalo: { texto: $('c-regalo').value, de: $('c-regalo-de').value }, historia: historia })
      .then(function (d) { aviso('a-guardar', d.ok ? 'Guardado.' : d.error, !d.ok); });
  };
  $('f-archivo').onchange = function (e) {
    var f = e.target.files[0]; if (!f) return;
    aviso('a-foto', 'Preparando foto…');
    var img = new Image(), url = URL.createObjectURL(f);
    img.onload = function () {
      var max = 1800, s = Math.min(1, max / Math.max(img.width, img.height));
      var c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      var datos = c.toDataURL('image/jpeg', 0.86).split(',')[1];
      URL.revokeObjectURL(url);
      api('subir-foto', { folio: folio(), tipo: 'image/jpeg', datos: datos, pie: $('f-pie').value }).then(function (d) {
        aviso('a-foto', d.ok ? 'Foto subida.' : d.error, !d.ok); e.target.value = ''; $('f-pie').value = ''; contenido();
      });
    };
    img.onerror = function () { aviso('a-foto', 'No se pudo leer la foto.', true); };
    img.src = url;
  };

  // ---- clave ----
  function salirClave(msg) { $('panel').classList.add('oculto'); $('f-clave').classList.remove('oculto'); aviso('a-clave', msg || '', true); try { sessionStorage.removeItem('gara-taller'); } catch (e) {} }
  $('f-clave').onsubmit = function (e) {
    e.preventDefault(); clave = $('clave').value;
    api('piezas').then(function (d) {
      if (!d.ok) return aviso('a-clave', d.error || 'No se pudo entrar.', true);
      try { sessionStorage.setItem('gara-taller', clave); } catch (er) {}
      $('f-clave').classList.add('oculto'); $('panel').classList.remove('oculto'); cargar();
    });
  };
  if (clave) { $('f-clave').classList.add('oculto'); $('panel').classList.remove('oculto'); cargar(); }
})();
