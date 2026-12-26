// Pruebas de la Bitácora de viaje (Face ID simulado + ubicación simulada).
const {chromium,devices}=require('/opt/node22/lib/node_modules/playwright');
const assert=require('node:assert/strict');const fs=require('fs'),path=require('path');
const B='http://localhost:8120',CLAVE='clave-taller-prueba',F1='GA-CB-26-000150',F2='GA-TJ-26-000152',OUT=__dirname+'/final/',ALM=process.env.GARA_ALMACEN_DIR;
let n=0;const ok=m=>console.log(`  ✓ ${++n}. ${m}`);
const taller=(a,d)=>fetch(B+'/api/puntada/taller/'+a,{method:'POST',headers:{'content-type':'application/json','x-gara-taller':CLAVE},body:JSON.stringify(d||{})}).then(r=>r.json());
async function telefono(b){const ctx=await b.newContext({...devices['iPhone 13'],permissions:['geolocation'],geolocation:{latitude:16.85,longitude:-99.88}});const p=await ctx.newPage();
 const cdp=await ctx.newCDPSession(p);await cdp.send('WebAuthn.enable');
 await cdp.send('WebAuthn.addVirtualAuthenticator',{options:{protocol:'ctap2',transport:'internal',hasResidentKey:true,hasUserVerification:true,isUserVerified:true,automaticPresenceSimulation:true}});
 p.on('dialog',d=>d.accept());return {ctx,p};}
const lugares=(t,n)=>t.p.waitForFunction(x=>document.getElementById('bt-lugares').textContent===x,String(n),{timeout:5000});
const api=(p,ruta,datos)=>p.evaluate(([r,d])=>fetch('/api/puntada/'+r,d?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(d)}:{}).then(async x=>({status:x.status,d:await x.json()})),[ruta,datos]);
async function abrir(b,folio,codigo){const e=codigo?{codigo}:await taller('emitir',{folio});const t=await telefono(b);await t.p.goto(B+'/puntada/?p='+folio);await t.p.waitForSelector('#v-invitacion:not(.oculto)');
 await t.p.fill('#codigo',e.codigo);await t.p.click('#f-canjear button');await t.p.waitForSelector('#v-archivo:not(.oculto)',{timeout:15000});await t.p.waitForSelector('#ar-bitacora-caja:not(.oculto)',{timeout:8000});return t;}
async function registrar(t,lat,lon){await t.ctx.setGeolocation({latitude:lat,longitude:lon});await t.p.click('#bt-registrar');await t.p.waitForFunction(()=>{const a=document.getElementById('bt-aviso').textContent;return a&&!/Buscando/.test(a)},null,{timeout:10000});return t.p.textContent('#bt-aviso');}
(async()=>{const b=await chromium.launch();const errs=[];
 console.log('\nBitácora de viaje');
 await taller('guardar',{folio:F1,pieza:'Atlante',para:'Guillermo',firma:'Rair Rios',nota:'Prueba',historia:[]});
 const t=await abrir(b,F1);t.p.on('pageerror',x=>errs.push(String(x)));
 await lugares(t,0);assert.match(await t.p.textContent('#bt-lista'),/Taller GARA/);assert.match(await t.p.textContent('#bt-pieza'),/Atlante/);
 ok('el dueño entra y ve su Bitácora vacía, que arranca en el Taller GARA de Acapulco');
 let a=await registrar(t,22.151234,-100.975678);assert.match(a,/San Luis Potos/);await lugares(t,1);
 ok('registra dónde está (San Luis Potosí): aparece en la lista y en el mapa → "'+a.trim()+'"');
 a=await registrar(t,22.1512,-100.9757);assert.match(a,/ya está/);await lugares(t,1);ok('registrar el mismo lugar otra vez no lo duplica');
 a=await registrar(t,25.6866,-100.3161);assert.match(a,/Monterrey|Nuevo León/);a=await registrar(t,21.1619,-86.8515);
 await lugares(t,3);await t.p.waitForTimeout(1200);const kmTxt=await t.p.textContent('#bt-km');assert.ok(parseInt(kmTxt.replace(/\D/g,''))>2000);
 ok('Monterrey y Cancún: 3 lugares y '+kmTxt+' km sumados desde el taller');
 a=await registrar(t,35.6762,139.6503);assert.match(a,/Fuera de México/);ok('fuera de México se guarda como "Fuera de México" (aprox.)');
 await t.p.waitForTimeout(3000);await t.p.screenshot({path:OUT+'bitacora-1.png',fullPage:true});
 await t.p.waitForTimeout(3000);const dots=await t.p.locator('#bt-mapa .bt-pt').count();assert.equal(dots,3);assert.equal(await t.p.locator('#bt-mapa image').count(),1);ok('el mapa dibuja el taller + 3 puntos en México (el de fuera no se pinta)');
 await t.p.locator('.bt-quitar').first().click();await t.p.waitForFunction(()=>document.getElementById('bt-lugares').textContent==='3');ok('"Quitar" borra un lugar de la bitácora');
 const disco=fs.readdirSync(path.join(ALM,'gara-puntada')).filter(x=>decodeURIComponent(x).startsWith('bitacora/'+F1+'/'));assert.equal(disco.length,1);
 const guardado=fs.readFileSync(path.join(ALM,'gara-puntada',disco[0]),'utf8');assert.ok(!guardado.includes('22.151234')&&!guardado.includes('100.975678')&&!guardado.includes('139.65'));
 ok('en el almacén solo queda el poblado: la ubicación exacta del celular no se guarda');
 const extra=await b.newPage();await extra.goto(B+'/');
 let r=await api(extra,'bitacora?folio='+F1);assert.equal(r.status,401);
 r=await api(extra,'bitacora/agregar',{folio:F1,lat:19.43,lon:-99.13});assert.equal(r.status,401);ok('sin sesión: no se puede leer ni agregar (401)');
 const otro=await abrir(b,F2);r=await api(otro.p,'bitacora?folio='+F1);assert.equal(r.status,403);
 r=await api(otro.p,'bitacora/agregar',{folio:F1,lat:19.43,lon:-99.13});assert.equal(r.status,403);
 r=await api(otro.p,'bitacora/quitar',{folio:F1,id:'x'});assert.equal(r.status,403);ok('el dueño de otra pieza: 403 al leer, agregar o quitar');
 r=await api(t.p,'bitacora/agregar',{folio:F1,lat:'abc',lon:5});assert.equal(r.status,400);ok('una ubicación inválida se rechaza');
 await t.ctx.clearPermissions();await t.p.click('#bt-registrar');await t.p.waitForFunction(()=>/permite la ubicación/.test(document.getElementById('bt-aviso').textContent),null,{timeout:10000});
 ok('si el dueño no da permiso de ubicación, solo ve un aviso; no se guarda nada');
 const su=await taller('sustituir',{folio:F1});const nuevo=await abrir(b,F1,su.codigo);await lugares(nuevo,0);
 ok('si la pieza cambia de dueño (sustituir), el nuevo empieza su propia bitácora: no ve los lugares del anterior');
 await nuevo.p.screenshot({path:OUT+'bitacora-2-nuevo-dueno.png',fullPage:true});
 assert.deepEqual(errs,[]);ok('sin errores en la página');
 await b.close();console.log(`\n${n} comprobaciones de la bitácora pasaron.`);
})().catch(e=>{console.error('FALLÓ:',e.message);process.exit(1)});
