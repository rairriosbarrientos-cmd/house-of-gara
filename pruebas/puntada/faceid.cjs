// Pruebas de La Última Puntada con Face ID simulado (autenticador virtual de Chrome).
const {chromium,devices}=require('/opt/node22/lib/node_modules/playwright');
const assert=require('node:assert/strict');
const B='http://localhost:8120',CLAVE='clave-taller-prueba',ECL='GA-BD-26-000130',OUT=__dirname+'/final/';
let n=0;const ok=m=>console.log(`  ✓ ${++n}. ${m}`);
const taller=(a,d)=>fetch(B+'/api/puntada/taller/'+a,{method:'POST',headers:{'content-type':'application/json','x-gara-taller':CLAVE},body:JSON.stringify(d||{})}).then(r=>r.json());
const estadoInv=async f=>(await taller('piezas')).piezas.find(p=>p.folio===f).invitacion;
async function telefono(b,nombre){const ctx=await b.newContext({...devices['iPhone 13']});const p=await ctx.newPage();
 const cdp=await ctx.newCDPSession(p);await cdp.send('WebAuthn.enable');
 await cdp.send('WebAuthn.addVirtualAuthenticator',{options:{protocol:'ctap2',transport:'internal',hasResidentKey:true,hasUserVerification:true,isUserVerified:true,automaticPresenceSimulation:true}});
 return {ctx,p,nombre};}
const api=(p,ruta,datos)=>p.evaluate(([r,d])=>fetch('/api/puntada/'+r,d?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(d)}:{}).then(async x=>({status:x.status,d:await x.json()})),[ruta,datos]);
(async()=>{const b=await chromium.launch();
 console.log('\nTaller');
 const e=await taller('emitir',{folio:ECL});assert.ok(e.ok);ok('emite el código de Eclipse: '+e.codigo);
 await taller('guardar',{folio:ECL,pieza:'Eclipse',para:'Ana',firma:'Rair Rios',regalo:{texto:'Para que cada viaje te recuerde que alguien piensa en ti.',de:'Leslie'},nota:'Querida Ana:\n\nAntes de llegar a tus manos, esta pieza pasó por las nuestras.\n\nCon el tiempo, la piel guardará las huellas de tus viajes, de tus días y de todo lo que vivas con ella.\n\nLa historia de Eclipse empieza contigo.\n\nCon cariño,',historia:[]});
 ok('guarda nota firmada y mensaje de regalo (sin historia ni fotos)');

 console.log('\n2 · El código solo se canjea una vez');
 const curioso=await telefono(b,'curioso');await curioso.p.goto(B+'/puntada/?p='+ECL);await curioso.p.waitForSelector('#v-invitacion:not(.oculto)');
 const r0=await api(curioso.p,'canjear',{folio:ECL,codigo:e.codigo});assert.equal(r0.status,200);
 assert.equal((await estadoInv(ECL)).estado,'pendiente');ok('alguien escribe el código pero no termina el Face ID → el código NO se gasta');
 const ana=await telefono(b,'ana');await ana.p.goto(B+'/puntada/?p='+ECL);await ana.p.waitForSelector('#v-invitacion:not(.oculto)');
 await ana.p.fill('#codigo',e.codigo.toLowerCase());await ana.p.screenshot({path:OUT+'fid-1-invitacion.png'});
 await ana.p.click('#f-canjear button');await ana.p.waitForSelector('#v-archivo:not(.oculto)',{timeout:15000});
 assert.equal(await ana.p.textContent('#ar-pieza'),'ECLIPSE');assert.equal(await ana.p.textContent('#ar-para'),'Hecha para Ana');
 ok('Ana escribe el código, registra su Face ID y entra: "ECLIPSE · Hecha para Ana"');
 assert.equal(await ana.p.isVisible('#ar-historia-caja'),false);assert.equal(await ana.p.isVisible('#ar-fotos-caja'),false);assert.equal(await ana.p.isVisible('#ar-regalo-caja'),true);
 ok('se ven la nota y el mensaje de Leslie; historia y fotos no aparecen porque están vacías');
 await ana.p.screenshot({path:OUT+'fid-2-archivo.png',fullPage:true});
 const inv=await estadoInv(ECL);assert.equal(inv.estado,'activada');assert.equal(inv.dispositivos,1);ok('el taller la ve "Activada" con 1 Face ID');
 const otro=await telefono(b,'otro');await otro.p.goto(B+'/puntada/?p='+ECL);await otro.p.waitForSelector('#v-acceso:not(.oculto)');
 const r1=await api(otro.p,'canjear',{folio:ECL,codigo:e.codigo});assert.equal(r1.status,409);ok('el mismo código en otro celular: rechazado (ya fue abierta)');
 const tarde=await curioso.p.evaluate(async([op,tok])=>{const resp=await SimpleWebAuthnBrowser.startRegistration({optionsJSON:op});const x=await fetch('/api/puntada/registrar',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token:tok,respuesta:resp})});return x.status;},[r0.d.opciones,r0.d.token]);
 assert.equal(tarde,409);ok('quien empezó antes y termina su Face ID tarde ya no puede quedarse con la pieza (409)');

 console.log('\n3 · El dueño vuelve a entrar con Face ID');
 await ana.ctx.clearCookies();await ana.p.goto(B+'/puntada/?p='+ECL);await ana.p.waitForSelector('#v-acceso:not(.oculto)');
 await ana.p.screenshot({path:OUT+'fid-3-volver.png'});ok('sin sesión, Ana ve "Entrar con Face ID" (no le pedimos el código de papel)');
 await ana.p.click('#b-acceso');await ana.p.waitForSelector('#v-archivo:not(.oculto)',{timeout:15000});ok('toca el botón, su Face ID la reconoce y entra');

 console.log('\n4 · Otra persona con el enlace no ve el archivo');
 await otro.p.click('#b-acceso');await otro.p.waitForTimeout(2500);
 assert.equal(await otro.p.isVisible('#v-archivo'),false);ok('otro celular toca "Entrar con Face ID": no lo reconoce y no entra');
 await otro.p.screenshot({path:OUT+'fid-4-otra-persona.png'});
 let r=await api(otro.p,'archivo?folio='+ECL);assert.equal(r.status,401);ok('el archivo pedido directo al servidor: 401');
 const html=await (await fetch(B+'/puntada/?p='+ECL)).text();assert.ok(!html.includes('Querida Ana')&&!html.includes('Leslie'));ok('el HTML de la página no trae nada privado');
 const e2=await taller('emitir',{folio:'GA-CB-26-000149'});const beto=await telefono(b,'beto');await beto.p.goto(B+'/puntada/?p=GA-CB-26-000149');
 await beto.p.waitForSelector('#v-invitacion:not(.oculto)');await beto.p.fill('#codigo',e2.codigo);await beto.p.click('#f-canjear button');await beto.p.waitForSelector('#v-archivo:not(.oculto)',{timeout:15000});
 r=await api(beto.p,'archivo?folio='+ECL);assert.equal(r.status,403);ok('el dueño de OTRA pieza, con su sesión válida: 403 en Eclipse');
 const opt=await api(beto.p,'acceso-opciones',{folio:ECL});assert.equal(opt.status,200);
 const fake=await api(beto.p,'acceso',{token:opt.d.token,respuesta:{id:'inventado',rawId:'inventado',type:'public-key',response:{}}});assert.equal(fake.status,403);ok('un Face ID que no es de la pieza: 403');
 await otro.ctx.addCookies([{name:'gara_puntada',value:'eyJkIjoiYWJjIiwiZXhwIjo5OTk5OTk5OTk5OTk5fQ.falsa',url:B}]);r=await api(otro.p,'archivo?folio='+ECL);assert.equal(r.status,401);ok('una cookie falsificada: 401');

 console.log('\nLímites, revocación y página pública');
 for(let i=0;i<7;i++)r=await api(otro.p,'canjear',{folio:'GA-NC-26-000147',codigo:'AAAA-BBBB-CCCC'});assert.equal(r.status,429);ok('tras 6 códigos equivocados en una pieza: bloqueo de 30 min');
 await taller('revocar',{folio:'GA-CB-26-000149'});r=await api(beto.p,'archivo?folio=GA-CB-26-000149');assert.equal(r.status,403);ok('al revocar, el dueño pierde el acceso al momento');
 const pub=await b.newPage({...devices['iPhone 13']});const errs=[];pub.on('pageerror',x=>errs.push(String(x)));
 const resp=await pub.goto(B+'/verify/ga-bd-26-000130-nfc/').catch(()=>null);
 await pub.goto(B+'/verify/ga-nc-26-000133-nfc/');await pub.waitForTimeout(6500);
 await taller('emitir',{folio:'GA-NC-26-000133'}).catch(()=>{});await pub.reload();await pub.waitForTimeout(6500);
 assert.equal(await pub.locator('.gp-inv').count(),1);assert.equal(await pub.getAttribute('.gp-inv a','href'),'/puntada/?p=GA-NC-26-000133');assert.deepEqual(errs,[]);
 ok('la página NFC pública sigue igual (misma URL, sin errores) y muestra "Abrir mi invitación"');
 await b.close();console.log(`\n${n} comprobaciones pasaron.`);
})().catch(e=>{console.error('FALLÓ:',e.message);process.exit(1)});
