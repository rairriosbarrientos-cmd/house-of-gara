# Versión para gamuza: trazo único, letras de una línea (Hershey), separación mínima garantizada entre líneas. 220 x 180 mm.
import numpy as np,json,re,sys,contourpy,unicodedata
from HersheyFonts import HersheyFonts
from scipy.ndimage import gaussian_filter,map_coordinates
from scipy.spatial import cKDTree
from scipy.interpolate import splprep,splev
W,H=220,180;S='../'
K=json.load(open(S+'topo-ezer/lujo/flor.json'))
pet=[np.array([[float(a),float(b)] for a,b in re.findall(r'(-?\d+\.\d+) (-?\d+\.\d+)',x)]) for x in K['pet'].split('Z') if x]
hf=HersheyFonts();hf.load_default_font('futural')
class Hoja:
    def __init__(s):s.L=[];s.ocup=[]
    def add(s,p,ocupa=False):
        p=np.asarray(p,float);s.L.append(p)
        if ocupa:s.ocup.append(dens(p))
    def rect(s,x,y,w,h):s.add([(x,y),(x+w,y),(x+w,y+h),(x,y+h),(x,y)])
    def flor(s,x,y,d,oc=True):
        for q in pet:c=q.mean(0);q=(q-c)*[.84,.84]+c*1.03;s.add(np.vstack([q,q[:1]])*d/2+[x,y])
        a=np.linspace(0,2*np.pi,24);s.add(np.c_[np.cos(a),np.sin(a)]*d*.045+[x,y])
        if oc:s.ocup.append(np.c_[np.cos(np.linspace(0,6.3,60)),np.sin(np.linspace(0,6.3,60))]*(d/2+.6)+[x,y])
    def texto(s,x,y,t,h,tr=.35,ha='c',oc=False):# y = línea base; h = altura de mayúscula
        k=h/21.;out=[];u=0
        for ch in t:
            b=unicodedata.normalize('NFD',ch);seg=[np.array(q,float) for q in hf.strokes_for_text(b[0])] if ch!=' ' else []
            if ch==' ':u+=h*.62;continue
            P=np.vstack(seg);x0,x1=P[:,0].min(),P[:,0].max();hf.normalize_rendering
            for q in seg:out.append(np.c_[(q[:,0]-x0)*k+u,q[:,1]*k])
            if len(b)>1:
                m=u+(x1-x0)*k/2;top=min(o[:,1].min() for o in out[-len(seg):]);out.append(np.array([[m-h*.02,top-h*.14],[m+h*.17,top-h*.36]]))
            u+=(x1-x0)*k+h*tr
        u-=h*tr;ys=np.concatenate([o[:,1] for o in out]);base=BASE*k;ox={'c':-u/2,'d':-u,'i':0}[ha]
        out=[o+[x+ox,y-base] for o in out]
        for o in out:s.add(o,oc)
    def svg(s,n):
        L=orden(s.L);d=''.join('<path d="M%s" fill="none" stroke="#000000" stroke-width="0.2"/>\n'%'L'.join(f'{a:.2f} {b:.2f}' for a,b in p) for p in L)
        open(n+'.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}mm" height="{H}mm" viewBox="0 0 {W} {H}">\n{d}</svg>');print(n,len(L),'trazos')
def dens(p,ds=.35):
    s_=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))];t=np.arange(0,s_[-1]+ds,ds);return np.c_[np.interp(t,s_,p[:,0]),np.interp(t,s_,p[:,1])]
def orden(L):# vecino más cercano: brincos cortos
    L=[*L];o=[L.pop(0)]
    while L:
        e=o[-1][-1];d=[min((np.hypot(*(p[0]-e)),0),(np.hypot(*(p[-1]-e)),1)) for p in L];i=min(range(len(L)),key=lambda j:d[j][0]);p=L.pop(i);o.append(p[::-1] if d[i][1] else p)
    return o
b=np.vstack([np.array(q,float) for q in hf.strokes_for_text('H')]);BASE=b[:,1].max();print('caja H',b.min(0),b.max(0))
def relieve(h,B,x0,x1,y0,y1,lv,sep=2.0,minl=16):
    X=np.linspace(x0,x1,B.shape[1]);Y=np.linspace(y0,y1,B.shape[0]);g=contourpy.contour_generator(X,Y,B)
    for l in lv:
        for q in sorted(g.lines(l),key=len,reverse=True):
            q=dens(q)
            if len(q)*.35<minl:continue
            T=cKDTree(np.vstack(h.ocup)) if h.ocup else None
            ok=(T.query(q)[0]>sep) if T else np.ones(len(q),bool)
            e=np.diff(np.r_[0,ok.astype(int),0])
            for i,j in zip(np.flatnonzero(e==1),np.flatnonzero(e==-1)):
                if (j-i)*.35>minl*.7:
                    p=q[i:j];c=np.allclose(p[0],p[-1],atol=.5);p=np.vstack([p[::2],p[-1:]]);h.add(p);h.ocup.append(q[i:j])
def recorta(h,p,x0,x1,y0,y1):
    p=dens(p,.3);ok=(p[:,0]>=x0)&(p[:,0]<=x1)&(p[:,1]>=y0)&(p[:,1]<=y1);e=np.diff(np.r_[0,ok.astype(int),0])
    for i,j in zip(np.flatnonzero(e==1),np.flatnonzero(e==-1)):h.add(p[i:j:2],True)
# ===== BEATRIZ =====
h=Hoja();h.rect(4,4,W-8,H-8);h.flor(W/2,15.8,16.5,False);h.texto(W/2,33.5,'GARA',7,.75)
y0,y1=56,136;xa,xb,pw=10,113.5,96.5;mp=.185
h.rect(xa,y0,pw,y1-y0);h.rect(xb,y0,pw,y1-y0)
pa,pb,way=np.array([xa+55,y0+46.]),np.array([xb+48,y0+48.]),np.array([110,48.5])
bez=lambda a,b_,c,d_,n=300:(lambda t:(1-t)**3*a+3*(1-t)**2*t*b_+3*(1-t)*t*t*c+t**3*d_)(np.linspace(0,1,n)[:,None])
R=np.vstack([bez(pa,pa+[-8,-34],way+[-26,-1],way),bez(way,way+[26,-1],pb+[8,-34],pb)]);R=dens(R,.2)
h.ocup.append(R[::3]);h.flor(*pa,17);h.flor(*pb,17)
i=0
while i<len(R):
    q=R[i:i+18]
    if len(q)>10 and min(np.hypot(*(q-c).T).min() for c in(pa,pb))>10 and np.hypot(*(q-way).T).min()>3.6:h.add(q)
    i+=30
a=np.linspace(0,2*np.pi,40);h.add(np.c_[np.cos(a),np.sin(a)]*2+way)
h.texto(W/2,43.3,'CAROLINA DEL NORTE',3.6,.5)
for f,c,x0,p,lv in(('G',(512.4,471.6),xa,pa,range(1750,2500,85)),('C',(346.2,426.0),xb,pb,range(60,1500,110))):
    M=gaussian_filter(np.load(S+f'topo-viatrix/{f}.npy'),6);nx,ny=int(pw/mp),int((y1-y0)/mp);gx,gy=np.meshgrid(np.linspace(0,pw,nx),np.linspace(0,y1-y0,ny))
    B=map_coordinates(M,[c[1]+(gy-(p[1]-y0))/mp,c[0]+(gx-(p[0]-x0))/mp],order=1);relieve(h,B,x0,x0+pw,y0,y1,lv)
h.texto(xa+pw/2,145.5,'MANUEL DOBLADO',4.6,.5);h.texto(xb+pw/2,145.5,'EL CIRUELAR',4.6,.5)
h.texto(W/2,162,'VIATRIX',9.5,.8);h.texto(W/2,171,'PARA BEATRIZ',3.8,.6);h.svg('BEATRIZ_piel_220x180mm')
# ===== ELEAZAR =====
src=open(S+'topo-ezer/tapa220.py').read();ns={'__file__':S+'topo-ezer/tapa220.py'}
import os;cwd=os.getcwd();os.chdir(S+'topo-ezer');exec(src[:src.index('sl=np.s_[')],ns);os.chdir(cwd)
h=Hoja();h.rect(4,4,W-8,H-8);h.flor(W/2,15.8,16.5,False);h.texto(W/2,33.5,'GARA',7,.75)
x0,x1,y0,y1=10,210,40,146;k=200/930;X0,Y0=44,650;wd,hd=930,int(106/k);h.rect(x0,y0,200,106)
T=lambda p:np.c_[x0+(p[:,0]-X0)*k,y0+(p[:,1]-Y0)*k]
P=T(np.array([[464.,958.]]))[0]+[-1.5,-1];h.flor(*P,16.5)
C=T(ns['coast']);recorta(h,C,x0,x1,y0,y1);recorta(h,C+[-1.0,3.0],x0,x1,y0,y1);recorta(h,T(ns['lag']),x0,x1,y0,y1);recorta(h,T(ns['R']),x0,x1,y0,y1)
h.texto(P[0]-11,P[1]-.8,'AQUÍ EMPEZÓ',3.6,.42,'d',True);h.texto(P[0]-11,P[1]+5.2,'TODO',3.6,.42,'d',True)
M=np.where(ns['mar']|ns['lagm'],0,np.clip(ns['M'],0,None));B=gaussian_filter(M,6)[Y0:Y0+hd,X0:X0+wd];relieve(h,B,x0,x1,y0,y1,range(45,1000,95))
h.texto(W/2,159,'CAHUATITÁN',8,.7);h.texto(W/2,170,'EZER  PARA ELEAZAR',3.8,.6);h.svg('ELEAZAR_piel_220x180mm')
