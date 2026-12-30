# Caja de envío GARA en cartón kraft: por fuera la flor, por dentro la bahía de Acapulco. 170 x 170 mm.
import numpy as np,matplotlib,json,os,re
matplotlib.use('agg')
import matplotlib.pyplot as plt,contourpy
from matplotlib.font_manager import FontProperties as FP
from matplotlib.path import Path as MP;from matplotlib.patches import PathPatch
from matplotlib.textpath import TextPath
from svgpath2mpl import parse_path
from scipy.ndimage import gaussian_filter
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__));F=os.environ.get('GARA_FONTS',HERE+'/../laser-caja/fonts')+'/'
K=json.load(open(os.environ.get('GARA_FLOR',HERE+'/../topo-ezer/lujo/flor.json')))
cg=lambda s,f='CG-600.ttf':FP(fname=F+f,size=s)
W=170;pt=lambda mm:mm*72/25.4
def lienzo():
    global fig,ax
    fig=plt.figure(figsize=(W/25.4,W/25.4));ax=fig.add_axes([0,0,1,1]);ax.set_xlim(0,W);ax.set_ylim(W,0);ax.axis('off')
def esp(x,y,t,fp,tr=0,ha='center'):
    s=fp.get_size()*25.4/72;f_=lambda q:q.get_extents().x1
    adv=lambda c:f_(TextPath((0,0),c+'n',size=s,prop=fp))-f_(TextPath((0,0),'n',size=s,prop=fp))
    if tr==0:q=TextPath((0,0),t,size=s,prop=fp);ps=[(q,0)];u=f_(q)
    else:
        ps=[];u=0
        for c in t:
            if c!=' ':ps.append((TextPath((0,0),c,size=s,prop=fp),u))
            u+=adv(c)+tr
        u-=tr
    x-={'center':u/2,'left':0,'right':u}[ha]
    for q,o in ps:ax.add_patch(PathPatch(MP(np.c_[x+o+q.vertices[:,0],y-q.vertices[:,1]],q.codes),color='k',lw=0))
ar=lambda p:.5*np.sum(p[:-1,0]*p[1:,1]-p[1:,0]*p[:-1,1])
fq=[np.vstack([q,q[:1]]) if (q[0]!=q[-1]).any() else q for q in parse_path(K['ext']+K['pet']).to_polygons(closed_only=True)]
a_=np.linspace(0,2*np.pi,90);fq.append(np.c_[np.cos(a_),np.sin(a_)]*K['cen']);fq=[(p if (ar(p)>0)==(n==0) else p[::-1]) for n,p in enumerate(fq)]
def flor(x,y,w):ax.add_patch(PathPatch(MP(np.vstack([p*w/2+[x,y] for p in fq]),sum([[MP.MOVETO]+[MP.LINETO]*(len(p)-2)+[MP.CLOSEPOLY] for p in fq],[])),color='k',lw=0))
def marco(x,y,w,h,l):ax.add_patch(plt.Rectangle((x,y),w,h,fill=False,color='k',lw=pt(l)))

from scipy.interpolate import splprep,splev
def guarda(n):
    for q in ax.get_children():q.set_clip_on(False)
    fig.savefig(n+'.svg',transparent=True);t=open(n+'.svg').read();open(n+'.svg','w').write(re.sub(r'width="[\d.]+pt" height="[\d.]+pt"','width="170mm" height="170mm"',t,count=1))
    fig.savefig('hi.png',dpi=1016,facecolor='w');Image.open('hi.png').convert('L').resize((1700,1700),Image.BOX).point(lambda v:0 if v<150 else 255).convert('1').save(n+'.png',dpi=(254,254));plt.close(fig)
# ---------- por dentro ----------
M=np.load('A.npy')
c=[(90,455),(130,495),(180,525),(215,560),(240,585),(270,604),(282,628),(290,652),(289,680),(304,698),(322,691),(331,676),(346,684),(367,679),(371,661),(352,656),(336,651),(333,640),(348,620),(375,607),(405,603),(435,607),(460,620),(480,638),(488,655),(480,668),(462,674),(446,690),(445,712),(432,728),(417,742),(430,752),(455,758),(476,766),(500,757),(520,764),(534,778),(520,789),(498,792),(470,795),(490,810),(515,829),(536,833),(556,819),(585,814),(606,828),(627,852),(642,880),(680,905),(725,945),(760,980)]
def suave(p,cerr=False,s=90,n=1200):
    p=np.array(p+([p[0]] if cerr else []),float);t,_=splprep(p.T,s=s,per=cerr);return np.array(splev(np.linspace(0,1,n),t)).T
C=suave(c);I=suave([(293,712),(305,707),(328,708),(342,715),(332,728),(306,722)],True,6,200)
yy,xx=np.mgrid[0:M.shape[0],0:M.shape[1]];pts=np.c_[xx.ravel(),yy.ravel()]
mar=MP(np.vstack([C,[(760,1279),(0,1279),(0,455)]])).contains_points(pts).reshape(M.shape)
A=gaussian_filter(np.where(mar,0,np.clip(M,0,None)),4)
x0,y0=150,436;w=540;mx0,mx1,my0,my1=9,161,9,121;k=(mx1-mx0)/w;h=int((my1-my0)/k)
T=lambda p:np.c_[mx0+(p[:,0]-x0)*k,my0+(p[:,1]-y0)*k]
def linea(p,mm):
    ok=((p[:,0]>=mx0)&(p[:,0]<=mx1)&(p[:,1]>=my0)&(p[:,1]<=my1)).astype(int);e=np.diff(np.r_[0,ok,0])
    for i,j in zip(np.flatnonzero(e==1),np.flatnonzero(e==-1)):ax.plot(p[i:j,0],p[i:j,1],color='k',lw=pt(mm),solid_capstyle='round',solid_joinstyle='round',clip_on=False)
lienzo();X=np.linspace(mx0,mx1,w);Y=np.linspace(my0,my1,h);B=A[y0:y0+h,x0:x0+w]
f0=T(np.array([[388.,579.]]))[0];g=contourpy.contour_generator(X,Y,B)
for l in range(50,1000,70):
    for q in g.lines(l):
        if np.hypot(*np.diff(q,axis=0).T).sum()<9:continue
        ok=np.hypot(q[:,0]-f0[0],q[:,1]-f0[1])>6.8;e=np.diff(np.r_[0,ok.astype(int),0])
        for i,j in zip(np.flatnonzero(e==1),np.flatnonzero(e==-1)):
            if j-i>8:ax.plot(q[i:j,0],q[i:j,1],color='k',lw=pt(.34),solid_joinstyle='round',clip_on=False)
from scipy.ndimage import distance_transform_edt
linea(T(C),.85);linea(T(I),.6)
d=gaussian_filter(distance_transform_edt(mar)*1.,1.5)[y0:y0+h,x0:x0+w];g=contourpy.contour_generator(X,Y,d)
for l,mm in((9,.34),):
    for q in g.lines(l):ax.plot(q[:,0],q[:,1],color='k',lw=pt(mm),clip_on=False) if len(q)>60 else None
flor(*f0,9.4)
esp(16,102,'Aquí nace',cg(16,'CGI-500.ttf'),0,'left');esp(16,109.5,'cada pieza.',cg(16,'CGI-500.ttf'),0,'left')
marco(mx0,my0,mx1-mx0,my1-my0,.45);marco(3.5,3.5,W-7,W-7,.7)
esp(W/2,136.5,'ACAPULCO',cg(29),2.8)
esp(W/2,147.5,'La última puntada fue nuestra.',cg(14.5,'CGI-500.ttf'));esp(W/2,154.6,'La historia es tuya.',cg(14.5,'CGI-500.ttf'))
guarda('GARA_carton_dentro_170x170mm')
# ---------- por fuera ----------
lienzo()
for p in fq:q=p*31+[W/2,72];ax.plot(q[:,0],q[:,1],color='k',lw=pt(.75),solid_joinstyle='round')
esp(W/2,126,'ÁBRELA DESPACIO',cg(17),2.0)
esp(W/2,135,'Hecho a mano en México',cg(14.5,'CGI-500.ttf'))
guarda('GARA_carton_fuera_170x170mm')
# ---------- simulación ----------
r=np.random.default_rng(5);N=1100;L=Image.new('RGB',(N+200,2*N+330),(236,232,225))
from PIL import ImageDraw,ImageFilter
for n,f in enumerate(('fuera','dentro')):
    m=1-np.asarray(Image.open(f'GARA_carton_{f}_170x170mm.png').convert('L').resize((N,N),Image.LANCZOS)).astype(float)/255
    b=gaussian_filter(r.normal(size=(N,N)),(1,2))*9+gaussian_filter(r.normal(size=(N,N)),50)*150+2.6*np.sin(np.arange(N)/N*170/7*2*np.pi)[None,:]
    fib=(gaussian_filter(r.normal(size=(N,N)),(.6,3))>.62)*-13
    im=np.array([197,160,115])+(b+fib)[...,None]*np.array([1,.96,.88]);im*=1-gaussian_filter(m,4)[...,None]*.22;im=im*(1-m[...,None]*.88)+np.array([66,37,19])*m[...,None]*.88
    y=80+n*(N+110);sh=Image.new('L',L.size,0);ImageDraw.Draw(sh).rectangle((106,y+14,94+N,y+N+18),fill=130);L.paste((40,28,16),mask=sh.filter(ImageFilter.GaussianBlur(18)));L.paste(Image.fromarray(np.clip(im,0,255).astype(np.uint8)),(100,y))
L.save('GARA_carton_vista.jpg',quality=90)
