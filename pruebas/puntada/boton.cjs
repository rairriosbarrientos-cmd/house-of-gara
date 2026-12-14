const {chromium,devices}=require('/opt/node22/lib/node_modules/playwright');
(async()=>{const b=await chromium.launch();const p=await (await b.newContext(devices['iPhone 13'])).newPage();const errs=[];
p.on('pageerror',e=>errs.push(String(e)));p.on('console',m=>{if(m.type()==='error'&&/418|hydrat/i.test(m.text()))errs.push(m.text())});
await p.goto('http://localhost:8120/verify/ga-nc-26-000133-nfc/');await p.waitForTimeout(7000);
const box=p.locator('.gp-inv');console.log('botón:',await box.count(),'visible:',await box.isVisible(),'errores hidratación:',errs);
for(let i=0;i<4&&await p.locator('[aria-label="Bienvenida GARA"]').count();i++){await p.mouse.click(195,600);await p.waitForTimeout(1800);}
await box.scrollIntoViewIfNeeded();await p.evaluate(()=>scrollBy(0,-260));await p.waitForTimeout(700);
await p.screenshot({path:__dirname+'/final/1-verificacion.png'});
await p.click('.gp-inv a');await p.waitForTimeout(1500);console.log('al tocar →',p.url());await b.close();})();
