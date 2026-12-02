const {chromium}=require('/opt/node22/lib/node_modules/playwright');
const sharp=require('../tools/node_modules/sharp');
const fs=require('fs'),path=require('path');
const SITIO='/home/user/house-of-gara',F='/tmp/claude-0/-home-user-house-of-gara/1f419c9b-ba32-5ed4-947b-0eab44fd2d2f/scratchpad/fuente-wt/tools/carta-coleccion/fonts/';
const posts=JSON.parse(fs.readFileSync(process.argv[2]||'posts.json','utf8'));
(async()=>{
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--enable-webgl']});
 // mapa
 const m=await b.newPage({viewport:{width:600,height:800},deviceScaleFactor:2});
 await m.goto('http://localhost:8099/mapa/',{waitUntil:'load'});
 await m.waitForFunction(()=>!/CARGANDO/i.test(document.body.innerText),{timeout:90000}).catch(()=>{});await m.waitForTimeout(2500);
 await m.getByText('México',{exact:true}).first().click().catch(()=>{});await m.waitForTimeout(7500);
 await m.addStyleTag({content:'button,[class*=hint],[class*=ayuda],#info{visibility:hidden!important}'});await m.evaluate(()=>document.querySelectorAll('*').forEach(e=>{if(!e.children.length&&/toca un punto|arrastra|gira/i.test(e.textContent||''))e.style.visibility='hidden'}));await (await m.$('canvas')).screenshot({path:'mapa-canvas.png'});await m.close();
 const flor='data:image/png;base64,'+fs.readFileSync(SITIO+'/brand/gara-flower-official.png').toString('base64');
 const p=await b.newPage({viewport:{width:1080,height:1350},deviceScaleFactor:1});
 for(const x of posts){
  const src=x.foto==='MAPA'?path.resolve('mapa-canvas.png'):SITIO+'/'+x.foto;
  const base=x.foto==='MAPA'?await sharp(src).metadata().then(async mt=>sharp(src).extract({left:0,top:150,width:mt.width,height:mt.height-150}).toBuffer()):src;
  const buf=await sharp(base).resize(1080,1350,{fit:'cover',position:x.foto==='MAPA'?'centre':'attention'}).jpeg({quality:92}).toBuffer();
  const html=`<style>@font-face{font-family:CG;src:url(file://${F}CormorantGaramond.ttf);font-weight:300 700}@font-face{font-family:CG;src:url(file://${F}CormorantGaramond-Italic.ttf);font-weight:300 700;font-style:italic}@font-face{font-family:PM;src:url(file://${F}IBMPlexMono-Medium.ttf)}*{margin:0}body{width:1080px;height:1350px;position:relative;overflow:hidden;background:#0a0806}
img.f{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.v{position:absolute;inset:0;background:linear-gradient(180deg,rgba(8,5,3,.55) 0,rgba(8,5,3,0) 20%,rgba(8,5,3,0) 46%,rgba(8,5,3,.9) 100%)}
.l{position:absolute;left:60px;top:54px;display:flex;align-items:center;gap:16px;color:#ecd09a;font:600 40px CG;letter-spacing:.38em}.l img{width:58px}
.b{position:absolute;left:60px;right:60px;bottom:64px;color:#f4ecdc}.e{font:500 22px PM;letter-spacing:.26em;text-transform:uppercase;color:#d8b06a}
h1{font:500 ${x.t.length>28?84:112}px/1.02 CG;letter-spacing:-.02em;margin-top:18px}.u{margin-top:30px;font:500 20px PM;letter-spacing:.22em;color:#cdbf9f}</style>
<img class="f" src="data:image/jpeg;base64,${buf.toString('base64')}"><div class="v"></div><div class="l"><img src="${flor}">GARA</div>
<div class="b"><div class="e">${x.ey}</div><h1>${x.t}</h1><div class="u">GARALEATHERGOODS.MX</div></div>`;
  await p.setContent(html);await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(300);
  await p.screenshot({path:`${SITIO}/marketing/'+(process.argv[3]||'2026-12')+'/${x.id}.jpg`,type:'jpeg',quality:88});
 }
 await b.close();console.log('imágenes:',posts.length);
})();
