import json
S='../'
D={k:open(S+p).read() for k,p in {'Prueba chica (5 x 2 cm)':'svg/PRUEBA_brincos_50x20mm.svg','Eleazar sencillo (26 x 18 cm)':'piel/ELEAZAR_sencillo_260x180mm.svg','Eleazar detallado (26 x 18 cm)':'piel/ELEAZAR_detallado_260x180mm.svg','Beatriz sencillo (22 x 18 cm)':'piel/BEATRIZ_piel_220x180mm.svg','Beatriz detallado (22 x 18 cm)':'topo-viatrix/BEATRIZ_Viatrix_220x180mm.svg'}.items()}
h='''<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>GARA · archivos para láser</title>
<style>:root{color-scheme:light}body{margin:0;background:#f4efe6;color:#2b1a11;font:17px/1.5 Georgia,serif}main{max-width:720px;margin:0 auto;padding:28px 16px 60px}h1{font-size:30px;margin:0 0 4px;font-weight:500}p{margin:6px 0 14px}label{display:block;font-weight:700;margin-top:16px}small{color:#6a5644;display:block;font-size:14px}
input[type=number],select,input[type=file]{font:18px system-ui;width:100%;box-sizing:border-box;padding:11px;border:1px solid #b9a688;border-radius:8px;background:#fff;color:#2b1a11}button{font:700 18px system-ui;background:#2b1a11;color:#f4efe6;border:0;border-radius:8px;padding:14px 20px;margin-top:20px;width:100%;cursor:pointer}
#m{margin-top:14px;font:16px system-ui;min-height:1.5em}#m.e{color:#a11}canvas{width:100%;background:#fff;border:1px solid #d8c9b0;border-radius:8px;margin-top:10px}.f{position:absolute;left:-99999px;top:0}</style></head><body><main>
<h1>Archivos para láser</h1><p>Apaga el láser antes de cada brinco. Pon los mismos números que ya usas en LaserGRBL.</p>
<label for="d">Diseño</label><select id="d"></select><input type="file" id="u" accept=".svg" hidden>
<label for="s">Potencia (S-MAX)</label><input type="number" id="s" min="1" max="10000" inputmode="numeric"><small>El número que pones en S-MAX al abrir un SVG.</small>
<label for="v">Velocidad (mm/min)</label><input type="number" id="v" min="50" max="30000" inputmode="numeric"><small>El número que pones en Speed o Border Speed.</small>
<button id="b">Descargar archivo para LaserGRBL</button><div id="m" role="status"></div><canvas id="c" width="1320" height="1080"></canvas><small>En negro, lo que se graba. En rojo, los brincos con el láser apagado.</small><div class="f" id="f"></div></main>
<script>
const D=__D__;const $=i=>document.getElementById(i);const PX=96/25.4;
for(const k of [...Object.keys(D),'Otro SVG mío…'])$('d').add(new Option(k,k));
let propio=null,nombre='';
function dp(p,t){if(p.length<3)return p;const k=new Uint8Array(p.length);k[0]=k[p.length-1]=1;const st=[[0,p.length-1]];while(st.length){const[a,b]=st.pop();let m=0,q=-1;const[x1,y1]=p[a],[x2,y2]=p[b],L=Math.hypot(x2-x1,y2-y1);for(let i=a+1;i<b;i++){const d=L<1e-6?Math.hypot(p[i][0]-x1,p[i][1]-y1):Math.abs((x2-x1)*(y1-p[i][1])-(x1-p[i][0])*(y2-y1))/L;if(d>m){m=d;q=i}}if(m>t){k[q]=1;st.push([a,q],[q,b])}}return p.filter((_,i)=>k[i])}
function leer(txt){const f=$('f');f.innerHTML='';const doc=new DOMParser().parseFromString(txt,'image/svg+xml');if(doc.querySelector('parsererror'))throw Error('Ese SVG no se puede leer.');const s=document.importNode(doc.documentElement,true);f.append(s);
 if(s.querySelector('text'))throw Error('Ese SVG trae letras sin convertir a trazos. Pásamelo y te lo arreglo.');
 const r=s.getBoundingClientRect(),W=r.width/PX,H=r.height/PX,L=[];
 for(const e of s.querySelectorAll('path,line,rect,circle,ellipse,polyline,polygon')){if(e.closest('defs,clipPath,mask,symbol'))continue;const cs=getComputedStyle(e);if((cs.stroke==='none'&&cs.fill==='none')||cs.opacity==='0'||cs.display==='none'||cs.visibility==='hidden')continue;const n=e.getTotalLength();if(!n)continue;const M=e.getScreenCTM(),q=Math.hypot(M.a,M.b)/PX,ds=.12/q,N=Math.ceil(n/ds);let c=[],u=null;
  for(let i=0;i<=N;i++){const P=e.getPointAtLength(Math.min(n,i*n/N)).matrixTransform(M),x=(P.x-r.left)/PX,y=(P.y-r.top)/PX;if(u&&Math.hypot(x-u[0],y-u[1])>.3){if(c.length>1)L.push(c);c=[]}c.push(u=[x,y])}if(c.length>1)L.push(c)}
 f.innerHTML='';if(!L.length)throw Error('No encontré líneas en ese SVG.');return{W,H,L:L.map(p=>dp(p,.025))}}
function ordenar(L){L=L.slice();const o=[L.shift()];while(L.length){const e=o[o.length-1].at(-1);let m=1e9,k=0,z=0;L.forEach((p,i)=>{const a=Math.hypot(p[0][0]-e[0],p[0][1]-e[1]),b=Math.hypot(p.at(-1)[0]-e[0],p.at(-1)[1]-e[1]);if(a<m){m=a;k=i;z=0}if(b<m){m=b;k=i;z=1}});const p=L.splice(k,1)[0];o.push(z?p.slice().reverse():p)}return o}
function gcode(o,S,F){const n=v=>(+v.toFixed(3)).toString(),g=['G21','G90','M5 S0'];for(const p of o.L){g.push('M5 S0',`G0 X${n(p[0][0])} Y${n(o.H-p[0][1])} S0`,`M4 S${S}`);for(let i=1;i<p.length;i++)g.push(`G1 X${n(p[i][0])} Y${n(o.H-p[i][1])}`+(i==1?` S${S} F${F}`:''))}g.push('M5 S0','G0 X0 Y0 S0');return g.join('\\r\\n')+'\\r\\n'}
function dibuja(o){const c=$('c');c.height=Math.round(1320*o.H/o.W);const x=c.getContext('2d'),k=1320/o.W;x.clearRect(0,0,c.width,c.height);x.lineJoin='round';let u=null;for(const p of o.L){if(u){x.strokeStyle='#d33a';x.lineWidth=1;x.beginPath();x.moveTo(u[0]*k,u[1]*k);x.lineTo(p[0][0]*k,p[0][1]*k);x.stroke()}x.strokeStyle='#000';x.lineWidth=2;x.beginPath();p.forEach((q,i)=>x[i?'lineTo':'moveTo'](q[0]*k,q[1]*k));x.stroke();u=p.at(-1)}}
let act=null;function msg(t,e){$('m').textContent=t;$('m').className=e?'e':''}
function carga(){try{const k=$('d').value;$('u').hidden=!!D[k];const t=D[k]||propio;if(!t){act=null;msg('Escoge tu SVG.');return}act=leer(t);act.L=ordenar(act.L);dibuja(act);msg(`${act.W.toFixed(0)} × ${act.H.toFixed(0)} mm, ${act.L.length} líneas.`)}catch(e){act=null;msg(e.message,1)}}
$('d').onchange=carga;$('u').onchange=async e=>{const f=e.target.files[0];if(f){nombre=f.name.replace(/\\.svg$/i,'');propio=await f.text();carga()}};
window.hacer=()=>{const S=+$('s').value,F=+$('v').value;if(!act)return msg('Primero escoge un diseño.',1);if(!(S>0))return msg('Falta la potencia.',1);if(!(F>=50))return msg('Falta la velocidad.',1);return gcode(act,S,F)};
$('b').onclick=()=>{const g=hacer();if(!g)return;const k=$('d').value,a=document.createElement('a');a.href=URL.createObjectURL(new Blob([g],{type:'text/plain'}));a.download=((D[k]?k.split(' (')[0]:nombre)+`_S${$('s').value}_F${$('v').value}.nc`).replace(/ /g,'_');a.click();msg('Listo: '+a.download)};
carga();
</script></body></html>'''
open('GARA_archivos_laser.html','w').write(h.replace('__D__',json.dumps(D,ensure_ascii=False).replace('</','<\\/')))
