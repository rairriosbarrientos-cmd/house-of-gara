# Tapa "Su tierra" de Ezer: Cahuatitán, Coyuca de Benítez. 170 x 170 mm (caja 20 x 20 cm).
import numpy as np, matplotlib, json, heapq, os
matplotlib.use('agg')
import matplotlib.pyplot as plt
from matplotlib.font_manager import FontProperties as FP
from matplotlib.path import Path; from matplotlib.path import Path as MP
from matplotlib.patches import PathPatch
from matplotlib.transforms import Affine2D
from svgpath2mpl import parse_path
from scipy.ndimage import gaussian_filter, minimum_filter, distance_transform_edt
from scipy.interpolate import splprep, splev
from PIL import Image
plt.rcParams['svg.fonttype']='path'
HERE=os.path.dirname(os.path.abspath(__file__)); F=os.environ.get('GARA_FONTS',HERE)+'/'; LC=HERE+'/'
cg=lambda s,f='CG-600.ttf':FP(fname=F+f,size=s)
from matplotlib.textpath import TextPath
def esp(x,y,t,fp,tr=0,ha='center'):# texto como trazos directos; y = línea base
    s=fp.get_size()*25.4/72;f_=lambda q:q.get_extents().x1
    adv=lambda c:f_(TextPath((0,0),c+'n',size=s,prop=fp))-f_(TextPath((0,0),'n',size=s,prop=fp))
    if tr==0: q=TextPath((0,0),t,size=s,prop=fp);ps=[(q,0)];u=f_(q)
    else:
        ps=[];u=0
        for c in t:
            if c!=' ':ps.append((TextPath((0,0),c,size=s,prop=fp),u))
            u+=adv(c)+tr
        u-=tr
    x-={'center':u/2,'left':0,'right':u}[ha]
    for q,o in ps:ax.add_patch(PathPatch(MP(np.c_[x+o+q.vertices[:,0],y-q.vertices[:,1]],q.codes),color='k',lw=0))
M=np.load('M.npy')
coast=[(60,926),(90,940),(140,962),(200,982),(250,998),(300,1018),(350,1045),(400,1065),(450,1085),(490,1099),(520,1102),(560,1112),(610,1128),(660,1142),(700,1157),(750,1172),(800,1190),(850,1212),(900,1238)]
lag=[(640,1103),(660,1106),(675,1097),(690,1072),(705,1062),(720,1048),(745,1043),(775,1055),(800,1058),(830,1060),(848,1085),(862,1115),(880,1135),(893,1165),(893,1200),(870,1196),(820,1177),(760,1156),(700,1135),(660,1119)]
def suave(p,cerr=False,s=60,n=300):
    p=np.array(p+([p[0]] if cerr else []),float);t,_=splprep(p.T,s=s,per=cerr);return np.array(splev(np.linspace(0,1,n),t)).T
coast=suave(coast); lag=suave(lag,True)
Yg,Xg=np.mgrid[0:M.shape[0],0:M.shape[1]]
mar=Yg>np.interp(Xg,coast[:,0],coast[:,1])
lagm=Path(lag).contains_points(np.c_[Xg.ravel(),Yg.ravel()]).reshape(M.shape)
A=gaussian_filter(np.where(mar|lagm,0,np.clip(M,0,None)),2.6); A=np.where(mar|lagm,0,A)
# río Coyuca: camino por el fondo del valle
C=1+7*np.clip(M-minimum_filter(M,31),0,40); C[mar|lagm]=500
s,e=(1090,500),(600,610)
def rio(s,e):
    D={s:0};P={};q=[(0,s)]
    while q:
        d,(y,x)=heapq.heappop(q)
        if (y,x)==e:break
        if d>D[(y,x)]:continue
        for a,b in((1,0),(-1,0),(0,1),(0,-1),(1,1),(1,-1),(-1,1),(-1,-1)):
            k=(y+a,x+b)
            if not(560<=k[0]<1110 and 380<=k[1]<800):continue
            n=d+C[k]*(1.41 if a and b else 1)
            if n<D.get(k,1e18):D[k]=n;P[k]=(y,x);heapq.heappush(q,(n,k))
    r=[e]
    while r[-1]!=s:r.append(P[r[-1]])
    return np.array(r)[:,::-1].astype(float)
sub=M[560:640,500:720];iy,ix=np.unravel_index(np.argmin(M[590:600,560:680]),(10,120))
R=rio(s,(590+iy,560+ix)); R=suave([tuple(p) for p in R[::3]]+[(500.,1099.)],s=250,n=500)
W=170; mx0,mx1,my0,my1=9,161,27,141
x0,y0=112,612; k=(mx1-mx0)/704; w=704; h=int((my1-my0)/k)
T=lambda p:np.c_[mx0+(p[:,0]-x0)*k,my0+(p[:,1]-y0)*k]
fig=plt.figure(figsize=(W/25.4,W/25.4));ax=fig.add_axes([0,0,1,1]);ax.set_xlim(0,W);ax.set_ylim(W,0);ax.axis('off')
pt=lambda mm:mm*72/25.4
clip=plt.Rectangle((mx0,my0),mx1-mx0,my1-my0,transform=ax.transData)
def linea(p,mm):# recorte geométrico al marco (LaserGRBL no respeta clip-path)
    n=np.linspace(0,len(p)-1,len(p)*20);u=np.arange(len(p));p=np.c_[np.interp(n,u,p[:,0]),np.interp(n,u,p[:,1])]
    p=np.where(((p[:,0]>=mx0)&(p[:,0]<=mx1)&(p[:,1]>=my0)&(p[:,1]<=my1))[:,None],p,np.nan)
    ok=np.isfinite(p[:,0]).astype(int);a=np.flatnonzero(np.diff(np.r_[0,ok,0]))
    for s_,e_ in zip(a[::2],a[1::2]):
        q=p[s_:e_];q=np.vstack([q[:-1:8],q[-1:]]);ax.plot(q[:,0],q[:,1],color='k',lw=pt(mm),solid_capstyle='round',clip_on=False)
sl=np.s_[y0:y0+h,x0:x0+w]; X=mx0+np.arange(w)*k; Y=my0+np.arange(h)*k
px,py=464.0,958.0; P=T(np.array([[px,py]]))[0]
B=np.array(A[sl]);print('alt max',B.max())
ax.contour(X,Y,B,levels=[l for l in range(25,1500,50) if (l-225)%250],colors='k',linewidths=pt(.13))
ax.contour(X,Y,B,levels=[l for l in range(225,1500,250)],colors='k',linewidths=pt(.32))
linea(T(coast),.5); q=T(lag);linea(q,.35)
linea(T(R),.42)
# líneas de agua paralelas a la costa y a la orilla de la laguna
d=distance_transform_edt(mar);ax.contour(X,Y,np.where(mar,d,0)[sl],levels=[6,13,22,33],colors='k',linewidths=pt(.13),linestyles='solid')
d=distance_transform_edt(lagm);ax.contour(X,Y,np.where(lagm,d,0)[sl],levels=[5,12,21],colors='k',linewidths=pt(.13))
K=json.load(open(os.path.join(HERE,'lujo/flor.json')));ar_=lambda p:.5*np.sum(p[:-1,0]*p[1:,1]-p[1:,0]*p[:-1,1])
fq=[np.vstack([q,q[:1]]) if (q[0]!=q[-1]).any() else q for q in parse_path(K['ext']+K['pet']).to_polygons(closed_only=True)]
a_=np.linspace(0,2*np.pi,90);fq.append(np.c_[np.cos(a_),np.sin(a_)]*K['cen'])
fq=[(p if (ar_(p)>0)==(n_==0) else p[::-1]) for n_,p in enumerate(fq)]
ax.add_patch(PathPatch(MP(np.vstack([p*4.7+P for p in fq]),sum([[MP.MOVETO]+[MP.LINETO]*(len(p)-2)+[MP.CLOSEPOLY] for p in fq],[])),color='k',lw=0,zorder=5))
esp(P[0]-6.4,P[1]+.95,'AQUÍ EMPEZÓ TODO',cg(8.2),.12,'right')
esp(mx0+7,my1-5.1,'OCÉANO PACÍFICO',cg(8),.12,'left')
ax.add_patch(plt.Rectangle((mx0,my0),mx1-mx0,my1-my0,fill=False,color='k',lw=pt(.3)))
ax.add_patch(plt.Rectangle((3,3),W-6,W-6,fill=False,color='k',lw=pt(.5)))
ax.add_patch(plt.Rectangle((4.4,4.4),W-8.8,W-8.8,fill=False,color='k',lw=pt(.2)))
# flor oficial
J=json.load(open(LC+'flor-trace.json'));fp=parse_path(J['d']);v=fp.vertices[np.isfinite(fp.vertices).all(1)];a0,b0=v.min(0);a1,b1=v.max(0);fw=9.5;sc=fw/(a1-a0)
from matplotlib.path import Path as MP
polys=[p for p in fp.to_polygons(closed_only=True) if len(p)>3]
ar=lambda p:.5*np.sum(p[:-1,0]*p[1:,1]-p[1:,0]*p[:-1,1])
pp=[MP(p) for p in polys]; vs=[];cs=[]
for n_,p in enumerate(polys):# par-impar -> orientación alterna, para que los huecos queden huecos
    dep=sum(q.contains_point(p[0]) for m_,q in enumerate(pp) if m_!=n_)
    if (ar(p)>0)==(dep%2==1): p=p[::-1]
    vs.append(np.c_[W/2-fw/2+(p[:,0]-a0)*sc,6.6+(p[:,1]-b0)*sc]);cs+=[MP.MOVETO]+[MP.LINETO]*(len(p)-2)+[MP.CLOSEPOLY]
ax.add_patch(PathPatch(MP(np.vstack(vs),cs),color='k',lw=0))
esp(W/2,22.6,'GARA',cg(15),2.0)
esp(W/2,150.6,'CAHUATITÁN',cg(20),1.5)
esp(W/2,155.8,'Coyuca de Benítez · Guerrero',cg(10.5,'CGI-500.ttf'))
mono=FP(fname=F+'IBMPlexMono-Medium.ttf',size=6.6)
esp(W/2,161.4,'16°59′ N   100°07′ O',mono)
esp(10,161.4,'EZER',mono,0,'left');esp(W-10,161.4,'PARA ELEAZAR',mono,0,'right')
n='GARA_tapa_Ezer_Cahuatitan_FLOR_170x170mm'
for a_ in ax.get_children(): a_.set_clip_on(False)
fig.savefig(n+'.svg',transparent=True)
import re
s_=open(n+'.svg').read();s_=re.sub(r'width="[\d.]+pt" height="[\d.]+pt"','width="170mm" height="170mm"',s_,count=1);open(n+'.svg','w').write(s_)
fig.savefig('hi.png',dpi=1016,facecolor='w')
g=Image.open('hi.png').convert('L').resize((1700,1700),Image.BOX).point(lambda v:0 if v<150 else 255).convert('1');g.save(n+'.png',dpi=(254,254))

# vista simulada en MDF dentro de la tapa negra
r=np.random.default_rng(3);b=gaussian_filter(r.normal(size=(1700,1700)),(1.2,5))*26+gaussian_filter(r.normal(size=(1700,1700)),60)*260
mdf=np.array([196,156,108])[None,None]+b[...,None]*np.array([1,.95,.85]);m=gaussian_filter((np.asarray(g.convert('L'))<128).astype(float),.8)[...,None]
im=np.clip(mdf*(1-m*.92)+np.array([48,26,14])*m*.92,0,255).astype(np.uint8)
from PIL import ImageFilter,ImageDraw
c=Image.new('RGB',(2100,2100),(24,21,20));sh=Image.new('L',c.size,0);ImageDraw.Draw(sh).rectangle((205,212,1912,1920),fill=200);c.paste((0,0,0),mask=sh.filter(ImageFilter.GaussianBlur(22)));c.paste(Image.fromarray(im),(200,200));c.resize((1400,1400),Image.LANCZOS).save('vista-tapa-ezer.jpg',quality=90)
