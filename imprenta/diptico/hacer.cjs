const {chromium}=require('/opt/node22/lib/node_modules/playwright');const fs=require('fs');
const F='/tmp/claude-0/-home-user-house-of-gara/1f419c9b-ba32-5ed4-947b-0eab44fd2d2f/scratchpad/fuente-wt/tools/carta-coleccion/fonts/';
const P={para:'Dante',saludo:'Querido Dante:',pieza:'Canto',folio:'GA-NC-26-000153'};
const html=`<html><head><style>
@font-face{font-family:CG;src:url(file://${F}CormorantGaramond.ttf);font-weight:300 700}
@font-face{font-family:CG;font-style:italic;src:url(file://${F}CormorantGaramond-Italic.ttf);font-weight:300 700}
@font-face{font-family:IN;src:url(file://${F}Inter-Regular.otf)}
@page{size:11in 8.5in;margin:0}
html,body{margin:0;width:11in;height:8.5in;background:#fff;color:#3a2418}
.p{position:absolute;top:0;width:5.5in;height:8.5in;box-sizing:border-box}
.izq{left:0;padding:2.55in .95in 0 1.55in}
.der{left:5.5in;display:flex;flex-direction:column;align-items:center;padding-top:2.5in}
.sal{font:italic 500 22pt CG;margin:0 0 20pt}
.t{font:400 13.2pt/1.5 CG;margin:0 0 13pt;color:#3a2418}
.firma{margin-top:52pt;width:2.3in;border-top:.6pt solid #b49a6a}
.rol{font:400 7.8pt IN;letter-spacing:.06em;color:#6b5444;margin-top:5pt}
.nom{font:500 31pt CG;letter-spacing:.42em;margin-right:-.42em;color:#4b2c1c}
.hp{font:italic 500 19pt CG;margin-top:20pt}
.fo{font:400 9.6pt IN;letter-spacing:.14em;margin-top:12pt;color:#3a2418}
.ln{width:.5in;border-top:.6pt solid #b49a6a;margin-top:14pt}
.nfc{position:absolute;bottom:1.25in;left:0;right:0;text-align:center;font:400 7.4pt IN;letter-spacing:.04em;color:#6b5444}
</style></head><body>
<div class="p izq"><p class="sal">${P.saludo}</p>
<p class="t">Antes de llegar a tus manos, esta pieza pasó por las nuestras.</p>
<p class="t">Con el tiempo, la piel guardará las huellas de tus viajes, de tus días y de todo lo que vivas con ella.</p>
<p class="t">La historia de ${P.pieza} empieza contigo.</p>
<p class="t">Con cariño,</p>
<div class="firma"></div><div class="rol">Fundador y artesano de GARA</div></div>
<div class="p der"><div class="nom">${P.pieza.toUpperCase()}</div><div class="hp">Hecha para ${P.para}</div><div class="fo">${P.folio}</div><div class="ln"></div>
<div class="nfc">Acerca tu celular para conocer la historia de tu pieza.</div></div>
</body></html>`;
(async()=>{const b=await chromium.launch();const p=await b.newPage();fs.writeFileSync(__dirname+'/d.html',html);await p.goto('file://'+__dirname+'/d.html');await p.evaluate(()=>document.fonts.ready);
await p.pdf({path:__dirname+'/GARA_Interior_Dante_Canto.pdf',width:'11in',height:'8.5in',printBackground:true});
await p.setViewportSize({width:1056,height:816});await p.screenshot({path:__dirname+'/vista.png'});await b.close();})();
