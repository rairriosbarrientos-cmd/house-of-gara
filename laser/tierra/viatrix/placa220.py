# Placa de Viatrix: Manuel Doblado -> Carolina del Norte -> El Ciruelar. 170 x 170 mm, MDF natural.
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
W=220;HH=180;pt=lambda mm:mm*72/25.4
fig=plt.figure(figsize=(W/25.4,HH/25.4));ax=fig.add_axes([0,0,1,1]);ax.set_xlim(0,W);ax.set_ylim(HH,0);ax.axis('off')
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
y0,y1=47,134;pw=98;xa,xb=9,113
def bez(p0,p1,p2,p3,n=400):
    t=np.linspace(0,1,n)[:,None];return (1-t)**3*p0+3*(1-t)**2*t*p1+3*(1-t)*t*t*p2+t**3*p3
def panel(M,cx,cy,x0,ox,oy,mm_px,lv,s=3):
    # (cx,cy) px del pueblo queda en (ox,oy) mm dentro del panel
    A=gaussian_filter(M,s);nx=int(pw/mm_px);ny=int((y1-y0)/mm_px);sx=cx-ox/mm_px;sy=cy-oy/mm_px
    from scipy.ndimage import map_coordinates
    gx=np.linspace(0,pw,nx);gy=np.linspace(0,y1-y0,ny);X,Y=np.meshgrid(gx,gy);B=map_coordinates(A,[sy+Y/mm_px,sx+X/mm_px],order=1)
    print(B.min(),B.max(),sx,sy,sx+nx,sy+ny);return gx+x0,gy+y0,B
mp=.185
pa=np.array([xa+56,y0+49.]);pb=np.array([xb+49,y0+51.]);way=np.array([110,37.5])
ra=bez(pa,pa+[-9,-34],way+[-25,-2],way);rb=bez(way,way+[26,-2],pb+[6,-34],pb);ruta=np.vstack([ra,rb])
def curvas(M,c,x0,p,lv,gr,s=4):
    X,Y,B=panel(M,c[0],c[1],x0,p[0]-x0,p[1]-y0,mp,lv,s);g=contourpy.contour_generator(X,Y,B)
    for l in lv:
        for q in g.lines(l):
            L=np.hypot(*np.diff(q,axis=0).T).sum()
            if L<6:continue
            d=np.min(np.hypot(q[:,None,0]-ruta[None,::4,0],q[:,None,1]-ruta[None,::4,1]),1);ok=(d>1.5)&(np.hypot(q[:,0]-p[0],q[:,1]-p[1])>7.2)
            z=np.where(ok[:,None],q,np.nan);e=np.diff(np.r_[0,ok.astype(int),0]);
            for i,j in zip(np.flatnonzero(e==1),np.flatnonzero(e==-1)):
                if j-i>4 and np.hypot(*np.diff(q[i:j],axis=0).T).sum()>4:ax.plot(q[i:j,0],q[i:j,1],color='k',lw=pt(.42 if (l-gr[0])%gr[1]==0 else .19),solid_capstyle='round',clip_on=False)
curvas(np.load('G.npy'),(512.4,471.6),xa,pa,range(1745,2500,35),(1745,175))
curvas(np.load('C.npy'),(346.2,426.0),xb,pb,range(40,1500,40),(40,200))
marco(xa,y0,pw,y1-y0,.32);marco(xb,y0,pw,y1-y0,.32);marco(3,3,W-6,HH-6,.5);marco(4.4,4.4,W-8.8,HH-8.8,.2)
# ruta punteada
s=np.r_[0,np.cumsum(np.hypot(*np.diff(ruta,axis=0).T))];T=s[-1];p_=2.6;u=6.6
while u<T-6.4:
    v=np.linspace(u,u+1.45,6);x=np.interp(v,s,ruta[:,0]);y=np.interp(v,s,ruta[:,1])
    if np.hypot(x-way[0],y-way[1]).min()>2.4:ax.plot(x,y,color='k',lw=pt(.5),solid_capstyle='round',clip_on=False)
    u+=p_
ax.add_patch(plt.Circle(way,.8,color='k'));ax.add_patch(plt.Circle(way,1.75,fill=False,color='k',lw=pt(.28)))
flor(*pa,9.6);flor(*pb,9.6)
flor(W/2,11.2,8.6);esp(W/2,21.6,'GARA',cg(14),1.9)
esp(W/2,33,'CAROLINA DEL NORTE',cg(7.6),.35)
esp(W/2,43.4,'donde se encontraron',cg(8.6,'CGI-500.ttf'))
for x,a,b in((xa+pw/2,'MANUEL DOBLADO','Guanajuato'),(xb+pw/2,'EL CIRUELAR','Guerrero')):
    esp(x,141.2,a,cg(11.5),.7);esp(x,146.2,b,cg(10,'CGI-500.ttf'))
esp(W/2,161.6,'VIATRIX',cg(24),2.6);esp(W/2,169.2,'para Beatriz',cg(12.5,'CGI-500.ttf'))
n='BEATRIZ_Viatrix_220x180mm'
for q in ax.get_children():q.set_clip_on(False)
fig.savefig(n+'.svg',transparent=True);t=open(n+'.svg').read();open(n+'.svg','w').write(re.sub(r'width="[\d.]+pt" height="[\d.]+pt"','width="220mm" height="180mm"',t,count=1))
fig.savefig('hi.png',dpi=1016,facecolor='w');Image.open('hi.png').convert('L').resize((2200,1800),Image.BOX).point(lambda v:0 if v<150 else 255).convert('1').save(n+'.png',dpi=(254,254))
Image.open(n+'.png').convert('L').save('v.png')
