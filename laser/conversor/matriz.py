import numpy as np
from HersheyFonts import HersheyFonts
hf=HersheyFonts();hf.load_default_font('futural')
G=['G21','G90','M5 S0'];V=[]
def tr(p,S,F,c=None):
    n=lambda v:f'{v:.3f}'.rstrip('0').rstrip('.')
    G.extend(['M5 S0',f'G0 X{n(p[0][0])} Y{n(p[0][1])} S0',f'M4 S{S}'])
    for i,(x,y) in enumerate(p[1:]):G.append(f'G1 X{n(x)} Y{n(y)}'+(f' S{S} F{F}' if i==0 else ''))
    V.append((p,c))
def txt(x,y,t,h,S=300,F=1500,ha='c'):
    k=h/21;u=0;o=[]
    for ch in t:
        if ch==' ':u+=h*.6;continue
        s=[np.array(q,float) for q in hf.strokes_for_text(ch)];P=np.vstack(s);a,b=P[:,0].min(),P[:,0].max()
        for q in s:o.append(np.c_[(q[:,0]-a)*k+u,(9-q[:,1])*k])
        u+=(b-a)*k+h*.3
    u-=h*.3;dx={'c':-u/2,'d':-u}[ha]
    for q in o:tr([(x+dx+a,y+b) for a,b in q],S,F)
P=[10,20,30,40,60,80];F=[1000,2000,3000];c=9;g=3
for j,f in enumerate(F):
    y=6+(2-j)*(c+g);txt(14,y+3.2,str(f),2.8,ha='d')
    for i,p in enumerate(P):
        x=17+i*(c+g);S=p*10
        tr([(x,y),(x+c,y),(x+c,y+c),(x,y+c),(x,y)],S,f,p/100)
        tr([(x+2,y+2),(x+4.5,y+7),(x+7,y+2)],S,f,p/100);tr([(x+3,y+4),(x+6,y+4)],S,f,p/100)
for i,p in enumerate(P):txt(17+i*(c+g)+c/2,43.5,str(p),2.8)
txt(17+3*(c+g)-1.5,49,'POTENCIA %',2.8);txt(9,43.5,'VEL',2.4)
G+=['M5 S0','G0 X0 Y0 S0'];open('PRUEBA_potencia_y_velocidad.nc','w',newline='').write('\r\n'.join(G)+'\r\n')
on=False;mal=0;b=[9e9,9e9,-9e9,-9e9]
for l in G:
    if l[:2]=='M5':on=False
    elif l[:2]=='M4':on=True
    elif l[:2]=='G0':mal+=on
    elif l[:2]=='G1':
        mal+=not on;x,y=[float(q[1:]) for q in l.split()[1:3]];b=[min(b[0],x),min(b[1],y),max(b[2],x),max(b[3],y)]
print('errores',mal,'límites',b,len(G))
s=''.join('<polyline fill="none" stroke="#2a1409" stroke-opacity="%.2f" stroke-width=".35" points="%s"/>'%(min(1,.15+(q or .6)*1.05),' '.join(f'{x:.2f},{54-y:.2f}' for x,y in p)) for p,q in V)
open('m.svg','w').write('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 92 54" width="1380" height="810"><rect width="92" height="54" fill="#cdbfa8"/>'+s+'</svg>')
