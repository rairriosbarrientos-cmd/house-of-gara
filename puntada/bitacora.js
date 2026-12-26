// GARA · La Última Puntada — Bitácora de viaje de la pieza (diario + pasaporte de sellos).
// Solo el dueño la ve y la llena (sesión con Face ID). El celular manda su ubicación una vez,
// el servidor la convierte en el poblado más cercano y guarda solo ese nombre: nunca la ubicación exacta.
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var NS = 'http://www.w3.org/2000/svg';
  // Silueta de México (Natural Earth, dominio público) proyectada a 320×210: lon -118…-86, lat 14…33.
  var MEXICO = 'M208.6 78.8L204.7 88.5L203 96.5L202.2 111.3L201.3 116.7L203 122.7L206.1 128.1L208.1 136.7L214.7 144.9L217.1 151.2L221 156.6L231.6 159.6L235.7 164.2L244.5 161.1L252.1 160L259.6 158L265.9 156.1L272.3 151.6L274.7 145.1L275.5 135.9L277.2 132.6L284 129.7L294.6 127.2L303.4 127.6L309.5 126.6L311.9 129L311.5 134.3L306.2 140.9L303.8 147.6L305.6 149.5L304.1 154.3L301.6 162.9L299.1 160.1L297 160.3L295.1 160.4L291.5 167.1L289.7 165.8L288.5 166.3L288.6 167.9L279.3 167.8L270 167.8L270 174L265.5 174.1L269.2 177.7L272.9 180.3L274 182.7L275.6 183.4L275.4 187.1L262.5 187.2L257.7 196.2L259.1 198.2L258 200.8L257.7 204L246.4 192.1L241.2 188.6L233.1 185.7L227.5 186.5L219.5 190.6L214.4 191.7L207.4 188.8L199.9 186.7L190.5 181.6L183 180.1L171.7 175L163.3 169.7L160.8 166.7L155.2 166.1L145 162.6L140.8 157.5L130.1 151.2L125.1 144.3L122.7 138.9L126 137.8L125 134.7L127.3 131.8L127.3 128L124 123L123.1 118.6L119.7 113L110.9 102L100.8 93.4L96 86.5L87.4 82L85.6 79.3L87.1 72.5L82 69.9L76.1 64.5L73.6 56.8L68.2 55.9L62.4 50.1L57.7 44.7L57.3 41.3L51.9 32.9L48.4 24.5L48.5 20.2L41.3 15.8L37.9 16.3L32.2 13.3L30.6 17.8L32.3 23.1L33.3 31.4L36.7 35.9L44.1 43.5L45.8 46.1L47.3 46.9L48.6 50.7L50.4 50.6L52.4 57.7L55.4 60.5L57.6 64.4L63.8 70L67.2 80.3L70.1 85.2L72.9 90.3L73.4 96.2L78.3 96.5L82.3 101.6L85.9 106.5L85.7 108.5L81.5 112.5L79.7 112.5L77 105.8L70.5 99.5L63.3 94.1L58.2 91.3L58.5 83.2L57 77.2L52.2 73.8L45.4 68.9L44 70.3L41.5 67.4L35.3 64.7L29.4 58.3L30.2 57.5L34.3 58.1L38 54L38.4 49L30.7 41.1L24.8 38.1L21.1 31.2L17.4 23.9L12.8 15.1L8.7 5.1L20.1 4.3L32.8 3.1L31.9 5.2L47 10.6L69.8 18.4L89.7 18.3L97.6 18.3L97.6 13.8L114.9 13.8L118.6 17.7L123.7 21.2L129.6 26L132.9 31.8L135.4 37.9L140.6 41.2L148.9 44.5L155.2 35.8L163.4 35.6L170.4 40L175.4 47.6L178.9 54L184.8 60.3L187 68.1L189.8 73.3L197.6 76.7L204.7 79.1L208.6 78.8Z';
  var W = 320, H = 210, LON0 = -118, LON1 = -86, LAT0 = 14, LAT1 = 33;
  function xy(l) { return [(l.lon - LON0) / (LON1 - LON0) * W, (LAT1 - l.lat) / (LAT1 - LAT0) * H]; }
  function dentro(l) { return !l.fuera && l.lon > LON0 && l.lon < LON1 && l.lat > LAT0 && l.lat < LAT1; }
  var MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  function fecha(iso) { var d = new Date(iso); return isNaN(d) ? '' : d.getDate() + ' ' + MESES[d.getMonth()] + ' ' + d.getFullYear(); }
  function el(tag, attrs, svg) {
    var e = svg ? document.createElementNS(NS, tag) : document.createElement(tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }
  function api(ruta, datos) {
    var op = datos ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(datos), credentials: 'same-origin' } : { credentials: 'same-origin' };
    return fetch('/api/puntada/' + ruta, op).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) { d.status = r.status; return d; });
    }).catch(function () { return { ok: false, status: 0, error: 'Sin conexión. Intenta de nuevo.' }; });
  }
  // Un número estable a partir del id del lugar: cada sello conserva su forma, tinta y giro.
  function semilla(s) { var h = 7; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }
  var TINTAS = ['#e2bf78', '#d98c7a', '#9fc0a8', '#cdb7e0', '#efe3c8', '#e6a25c'];
  var FORMAS = ['', 'circulo', 'ovalo'];

  var folio = null, ocupado = false;

  function tiempo(desde) {
    var t = desde ? (Date.now() - Date.parse(desde)) / 86400000 : 0;
    if (!(t > 0)) t = 0;
    if (t < 60) return [Math.floor(t), Math.floor(t) === 1 ? 'Día juntos' : 'Días juntos'];
    var m = Math.floor(t / 30.44);
    if (m < 24) return [m, 'Meses juntos'];
    return [Math.floor(m / 12), 'Años juntos'];
  }

  function mapa(d) {
    var s = $('bt-mapa'); while (s.firstChild) s.removeChild(s.firstChild);
    var defs = el('defs', {}, true);
    var g = el('linearGradient', { id: 'bt-oro', x1: '0', y1: '0', x2: '1', y2: '1' }, true);
    g.appendChild(el('stop', { offset: '0', 'stop-color': '#fff1c9' }, true));
    g.appendChild(el('stop', { offset: '.5', 'stop-color': '#e2bf78' }, true));
    g.appendChild(el('stop', { offset: '1', 'stop-color': '#b38443' }, true));
    defs.appendChild(g);
    var f = el('filter', { id: 'bt-brillo', x: '-20%', y: '-20%', width: '140%', height: '140%' }, true);
    f.appendChild(el('feGaussianBlur', { stdDeviation: '2', result: 'b' }, true));
    var m = el('feMerge', {}, true); m.appendChild(el('feMergeNode', { 'in': 'b' }, true)); m.appendChild(el('feMergeNode', { 'in': 'SourceGraphic' }, true));
    f.appendChild(m); defs.appendChild(f); s.appendChild(defs);
    // retícula de meridianos y paralelos cada 4°
    var red = '';
    for (var lo = -116; lo < LON1; lo += 4) { var x = xy({ lon: lo, lat: LAT0 })[0].toFixed(1); red += 'M' + x + ' 0V' + H; }
    for (var la = 16; la < LAT1; la += 4) { var y = xy({ lon: LON0, lat: la })[1].toFixed(1); red += 'M0 ' + y + 'H' + W; }
    s.appendChild(el('path', { d: red, 'class': 'bt-red' }, true));
    s.appendChild(el('path', { d: MEXICO, 'class': 'bt-pais' }, true));
    var pts = [d.origen].concat(d.lugares).filter(dentro).map(xy);
    if (pts.length > 1) s.appendChild(el('path', { d: 'M' + pts.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('L'), 'class': 'bt-ruta', pathLength: '1' }, true));
    pts.forEach(function (p, i) {
      if (i === 0) {
        s.appendChild(el('circle', { cx: p[0].toFixed(1), cy: p[1].toFixed(1), r: 7.5, fill: '#170d07', stroke: '#e2bf78', 'stroke-width': '.8' }, true));
        s.appendChild(el('image', { href: '/brand/gara-flower-official.png', x: (p[0] - 6).toFixed(1), y: (p[1] - 6).toFixed(1), width: 12, height: 12, 'class': 'bt-flor' }, true));
        return;
      }
      var ult = i === pts.length - 1, retraso = (0.4 + 2.2 * i / pts.length).toFixed(2) + 's';
      if (ult) s.appendChild(el('circle', { cx: p[0].toFixed(1), cy: p[1].toFixed(1), r: 3.2, 'class': 'bt-halo' }, true));
      s.appendChild(el('circle', { cx: p[0].toFixed(1), cy: p[1].toFixed(1), r: ult ? 3.6 : 2.6, 'class': 'bt-pt', style: 'animation-delay:' + retraso }, true));
    });
  }

  function sello(x, origen) {
    var n = semilla(x.id || 'taller');
    var li = el('li', { 'class': 'bt-sello ' + (origen ? 'origen circulo' : FORMAS[n % FORMAS.length]) });
    li.style.setProperty('--giro', ((n % 15) - 7) + 'deg');
    if (!origen) li.style.color = TINTAS[(n >> 3) % TINTAS.length];
    var top = el('span', { 'class': 's-top' }); top.textContent = origen ? 'Origen' : (x.estado || 'Lugar'); li.appendChild(top);
    if (origen) li.appendChild(el('img', { src: '/brand/gara-flower-official.png', alt: '' }));
    var nom = el('span', { 'class': 's-nombre' }); nom.textContent = x.nombre; li.appendChild(nom);
    var fe = el('span', { 'class': 's-fecha' }); fe.textContent = origen ? (x.estado.split(',')[0] + (x.fecha ? ' · ' + fecha(x.fecha) : '')) : fecha(x.fecha); li.appendChild(fe);
    if (!origen) {
      var q = el('button', { type: 'button', 'class': 'bt-quitar', 'aria-label': 'Quitar ' + x.nombre }); q.textContent = '×';
      q.onclick = function () {
        if (!confirm('¿Quitar ' + x.nombre + ' de tu diario?')) return;
        api('bitacora/quitar', { folio: folio, id: x.id }).then(function (r) { if (r.ok) pintar(r); else aviso(r.error, true); });
      };
      li.appendChild(q);
    }
    return li;
  }

  function lista(d) {
    var l = $('bt-lista'); l.innerHTML = '';
    d.lugares.slice().reverse().forEach(function (x) { l.appendChild(sello(x, false)); });
    l.appendChild(sello({ nombre: d.origen.nombre, estado: d.origen.estado, fecha: d.desde }, true));
  }

  function contar(id, fin) {
    var e = $(id), ini = parseInt((e.textContent || '0').replace(/\D/g, ''), 10) || 0, t0 = null;
    if (ini === fin || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { e.textContent = fin.toLocaleString('es-MX'); return; }
    function paso(t) { if (!t0) t0 = t; var k = Math.min(1, (t - t0) / 900); e.textContent = Math.round(ini + (fin - ini) * (1 - Math.pow(1 - k, 3))).toLocaleString('es-MX'); if (k < 1) requestAnimationFrame(paso); }
    requestAnimationFrame(paso);
  }

  function pintar(d) {
    mapa(d); lista(d);
    contar('bt-lugares', d.lugares.length); contar('bt-km', d.km);
    var t = tiempo(d.desde); contar('bt-tiempo', t[0]); $('bt-tiempo-u').textContent = t[1];
  }
  function aviso(t, error) { var a = $('bt-aviso'); a.textContent = t || ''; a.className = 'aviso' + (error ? ' error' : ''); }

  function registrar() {
    if (ocupado) return;
    if (!navigator.geolocation) { aviso('Este navegador no puede compartir la ubicación.', true); return; }
    ocupado = true; var b = $('bt-registrar'); b.disabled = true; aviso('Buscando dónde estás…');
    navigator.geolocation.getCurrentPosition(function (pos) {
      api('bitacora/agregar', { folio: folio, lat: pos.coords.latitude, lon: pos.coords.longitude }).then(function (r) {
        ocupado = false; b.disabled = false;
        if (!r.ok) { aviso(r.error || 'Algo falló. Intenta de nuevo.', true); return; }
        pintar(r);
        var u = r.lugares[r.lugares.length - 1];
        aviso(r.repetido ? 'Este lugar ya está sellado en tu diario.' : (u ? 'Sellado: ' + u.nombre + (u.estado ? ', ' + u.estado : '') + '.' : ''));
      });
    }, function (e) {
      ocupado = false; b.disabled = false;
      aviso(e && e.code === 1 ? 'Para sellar el lugar, permite la ubicación para este sitio en tu navegador.' : 'No pudimos saber dónde estás. Intenta de nuevo.', true);
    }, { enableHighAccuracy: false, timeout: 20000, maximumAge: 0 });
  }

  window.GaraBitacora = {
    cargar: function (f, pieza) {
      folio = f;
      if (pieza) $('bt-pieza').textContent = pieza;
      return api('bitacora?folio=' + encodeURIComponent(f)).then(function (d) {
        var caja = $('ar-bitacora-caja');
        if (!d.ok) { caja.classList.add('oculto'); return; }
        caja.classList.remove('oculto'); pintar(d); aviso('');
      });
    }
  };
  $('bt-registrar').addEventListener('click', registrar);
})();
