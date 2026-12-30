# Tapas de lujo Ezer: interior con su tierra y exterior con monograma. 170 x 170 mm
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
A=gaussian_filter(np.where(mar|lagm,0,np.clip(M,0,None)),5); A=np.where(mar|lagm,0,A)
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
            if not(505<=k[0]<1110 and 380<=k[1]<800):continue
            n=d+C[k]*(1.41 if a and b else 1)
            if n<D.get(k,1e18):D[k]=n;P[k]=(y,x);heapq.heappush(q,(n,k))
    r=[e]
    while r[-1]!=s:r.append(P[r[-1]])
    return np.array(r)[:,::-1].astype(float)
sub=M[560:640,500:720];iy,ix=np.unravel_index(np.argmin(M[512:518,560:680]),(6,120))
R=rio(s,(512+iy,560+ix)); R=suave([tuple(p) for p in R[::3]]+[(500.,1099.)],s=250,n=500)
W=170;mx0=mx1=my0=my1=0
pt=lambda mm:mm*72/25.4
def linea(p,mm):# recorte geométrico al marco (LaserGRBL no respeta clip-path)
    n=np.linspace(0,len(p)-1,len(p)*20);u=np.arange(len(p));p=np.c_[np.interp(n,u,p[:,0]),np.interp(n,u,p[:,1])]
    p=np.where(((p[:,0]>=mx0)&(p[:,0]<=mx1)&(p[:,1]>=my0)&(p[:,1]<=my1))[:,None],p,np.nan)
    ok=np.isfinite(p[:,0]).astype(int);a=np.flatnonzero(np.diff(np.r_[0,ok,0]))
    for s_,e_ in zip(a[::2],a[1::2]):
        q=p[s_:e_];q=np.vstack([q[:-1:8],q[-1:]]);ax.plot(q[:,0],q[:,1],color='k',lw=pt(mm),solid_capstyle='round',clip_on=False)

K=json.load(open('lujo/flor.json'))
def lienzo():
    global fig,ax
    fig=plt.figure(figsize=(W/25.4,W/25.4));ax=fig.add_axes([0,0,1,1]);ax.set_xlim(0,W);ax.set_ylim(W,0);ax.axis('off')
def rel(p): return ar(p)>0
ar=lambda p:.5*np.sum(p[:-1,0]*p[1:,1]-p[1:,0]*p[:-1,1])
fpol=[np.vstack([q,q[:1]]) if (q[0]!=q[-1]).any() else q for q in parse_path(K['ext']+K['pet']).to_polygons(closed_only=True)]
a_=np.linspace(0,2*np.pi,90);fpol.append(np.c_[np.cos(a_),np.sin(a_)]*K['cen'])
fpol=[(p if (ar(p)>0)==(n_==0) else p[::-1]) for n_,p in enumerate(fpol)]
def flor(cx,cy,w):
    v=np.vstack([p*w/2+[cx,cy] for p in fpol]);c=sum([[MP.MOVETO]+[MP.LINETO]*(len(p)-2)+[MP.CLOSEPOLY] for p in fpol],[])
    ax.add_patch(PathPatch(MP(v,c),color='k',lw=0))
def marco(a,b,c,d,lw): ax.add_patch(plt.Rectangle((a,b),c,d,fill=False,color='k',lw=pt(lw)))
def guarda(n):
    import re
    for q in ax.get_children(): q.set_clip_on(False)
    fig.savefig(n+'.svg',transparent=True);s=open(n+'.svg').read()
    open(n+'.svg','w').write(re.sub(r'width="[\d.]+pt" height="[\d.]+pt"','width="170mm" height="170mm"',s,count=1))
    fig.savefig('lujo/hi.png',dpi=1016,facecolor='w');im=Image.open('lujo/hi.png').convert('L').resize((3400,3400),Image.BOX);im.save('lujo/'+n[-6:]+'-gris.png')
    im.resize((1700,1700),Image.BOX).point(lambda v:0 if v<150 else 255).convert('1').save(n+'.png',dpi=(254,254));plt.close(fig)
# ---------- interior: su tierra ----------
W=170;pt=lambda mm:mm*72/25.4
mx0=my0=6.4;mx1=my1=W-6.4;w=h=700;k=(mx1-mx0)/w;x0=464-350;y0=530
T=lambda p:np.c_[mx0+(p[:,0]-x0)*k,my0+(p[:,1]-y0)*k]
lienzo();sl=np.s_[y0:y0+h,x0:x0+w];X=mx0+np.arange(w)*k;Y=my0+np.arange(h)*k
X[-1]=mx1;Y[-1]=my1
B=np.array(A[sl]);print('max',B.max())
P=T(np.array([[464.,958.]]))[0]
import contourpy
g_=contourpy.contour_generator(X,Y,B)
for l in range(40,900,60):
    for q in g_.lines(l):# sin puntitos: solo curvas de más de 7 mm
        if np.hypot(*np.diff(q,axis=0).T).sum()>7: ax.plot(q[:,0],q[:,1],color='k',lw=pt(.22),solid_joinstyle='round')
linea(T(coast),.6);linea(T(lag),.3);linea(T(R),.34)
d=distance_transform_edt(mar);d=gaussian_filter(np.where(mar,d,0),2);ax.contour(X,Y,d[sl],levels=[9,20],colors='k',linewidths=pt(.22))
flor(P[0]-.3,P[1],10.6)
esp(P[0]-8.6,P[1]+1.1,'Aquí empezó todo',cg(11.5,'CGI-500.ttf'),0,'right')
esp(15,145.5,'EZER',cg(30,'CG-500.ttf'),4.2,'left')
esp(15.4,153.6,'para Eleazar',cg(15,'CGI-500.ttf'),0,'left')
marco(6.4,6.4,W-12.8,W-12.8,.22);marco(4.6,4.6,W-9.2,W-9.2,.5)
guarda('GARA_tapa_interior_Ezer')
# ---------- exterior: monograma, sirve para todas las cajas ----------
lienzo();sp=W/12
for r in range(13):
    for c in range(13):
        x,y=c*sp,r*sp
        if 32<x<138 and 52<y<118: continue
        if (r+c)%2: ax.add_patch(plt.Polygon([(x,y-2.2),(x+1,y),(x,y+2.2),(x-1,y)],fill=False,color='k',lw=pt(.22)))
        else: flor(x,y,9.2)
marco(40,59,90,52,.5);marco(41.8,60.8,86.4,48.4,.22)
esp(W/2,86.3,'GARA',cg(41,'CG-500.ttf'),6.2);esp(W/2,96.6,'Hecho a mano en México',cg(14.5,'CGI-500.ttf'))
guarda('GARA_tapa_exterior_monograma')
