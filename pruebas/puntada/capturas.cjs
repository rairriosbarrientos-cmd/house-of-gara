const {chromium,devices}=require('/opt/node22/lib/node_modules/playwright');
const B='http://localhost:8120',CLAVE='clave-taller-prueba',OUT=__dirname+'/final/';require('fs').mkdirSync(OUT,{recursive:true});
const taller=(a,d)=>fetch(B+'/api/puntada/taller/'+a,{method:'POST',headers:{'content-type':'application/json','x-gara-taller':CLAVE},body:JSON.stringify(d||{})}).then(r=>r.json());
const buzon=async()=>(await (await fetch(B+'/api/puntada/prueba/buzon')).json()).correos;
(async()=>{const b=await chromium.launch();const dev={...devices['iPhone 13']};
const c=(await taller('contenido',{folio:'GA-BD-26-000130'})).contenido;for(const f of c.fotos)await taller('borrar-foto',{folio:'GA-BD-26-000130',id:f.id});
// verificación con botón (saltando la apertura)
let ctx=await b.newContext(dev);let p=await ctx.newPage();await p.goto(B+'/verify/ga-nc-26-000134-nfc/');await p.waitForTimeout(5500);
await p.mouse.click(195,400).catch(()=>{});await p.waitForTimeout(2500);
await p.locator('.gp-inv').scrollIntoViewIfNeeded();await p.evaluate(()=>scrollBy(0,-220));await p.waitForTimeout(600);await p.screenshot({path:OUT+'1-verificacion.png'});
// invitación nueva para Eclipse y flujo
const e=await taller('sustituir',{folio:'GA-BD-26-000130'});
ctx=await b.newContext(dev);p=await ctx.newPage();await p.goto(B+'/puntada/?p=GA-BD-26-000130');await p.waitForSelector('#v-invitacion:not(.oculto)');
await p.fill('#codigo',e.codigo);await p.fill('#correo','ana@ejemplo.com');await p.screenshot({path:OUT+'2-invitacion.png'});
await p.click('#f-canjear button');await p.waitForSelector('#v-enviado:not(.oculto)');await p.screenshot({path:OUT+'3-correo.png'});
await p.goto((await buzon()).filter(x=>x.para==='ana@ejemplo.com').pop().enlace);await p.waitForSelector('#v-archivo:not(.oculto)');await p.waitForTimeout(400);
await p.screenshot({path:OUT+'4-archivo.png',fullPage:true});
const q=await (await b.newContext(dev)).newPage();await q.goto(B+'/puntada/?p=GA-BD-26-000130');await q.waitForTimeout(1200);await q.screenshot({path:OUT+'5-otra-persona.png'});
const t=await (await b.newContext({...dev})).newPage();await t.goto(B+'/taller/');await t.fill('#clave',CLAVE);await t.click('#f-clave button');await t.waitForSelector('#panel:not(.oculto)');
await t.selectOption('#pieza','GA-NC-26-000133');await t.waitForTimeout(300);await t.click('#emitir');await t.waitForSelector('#codigo-nuevo:not(.oculto)');await t.waitForTimeout(300);await t.screenshot({path:OUT+'6-taller.png'});
await b.close();})();
