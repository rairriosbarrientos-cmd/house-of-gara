# Flor oficial con curvas limpias: promedia los 8 pétalos trazados y los refleja.
import numpy as np,json
from svgpath2mpl import parse_path
from scipy.ndimage import gaussian_filter1d
P=[p for p in parse_path(json.load(open('../laser-caja/flor-trace.json'))['d']).to_polygons(closed_only=True) if len(p)>5]
A=lambda p:abs(.5*np.sum(p[:-1,0]*p[1:,1]-p[1:,0]*p[:-1,1]))
P=sorted(P,key=A,reverse=True);print(len(P),[round(A(p)) for p in P[:12]])
ext=P[0];cen=min(P[1:12],key=lambda p:np.hypot(*(p.mean(0)-(ext.min(0)+ext.max(0))/2)));C=(cen.min(0)+cen.max(0))/2
pet=[p for p in P[1:10] if p is not cen][:8];print('petalos',len(pet),'radio',np.ptp(ext,0)/2)
def polar(p,c,n=1440):
    q=p-c;t=np.arctan2(q[:,1],q[:,0]);r=np.hypot(*q.T);o=np.linspace(-np.pi,np.pi,n,endpoint=False);best=np.zeros(n)
    for i in range(len(q)-1):# mayor radio por ángulo, muestreando cada tramo
        for u in np.linspace(0,1,max(2,int(np.hypot(*(q[i+1]-q[i]))/2))):
            v=q[i]+(q[i+1]-q[i])*u;k=int(round((np.arctan2(v[1],v[0])+np.pi)/(2*np.pi)*n))%n;best[k]=max(best[k],np.hypot(*v))
    z=best>0;return np.interp(np.arange(n),np.flatnonzero(z),best[z],period=n)
n=1440;R=np.ptp(ext,0).mean()/2
ang=lambda p:np.arctan2(*(p.mean(0)-C)[::-1])
rs=[];
for p in pet:
    a=ang(p);a=round((a+np.pi/2)/(np.pi/4))*np.pi/4-np.pi/2;co,si=np.cos(-a),np.sin(-a);q=(p-C)@np.array([[co,si],[-si,co]]);rs.append(q)
c0=np.array([np.mean([(q[:,0].min()+q[:,0].max())/2 for q in rs])+R*.12,0])
r=np.mean([polar(q,c0,n) for q in rs],0);r=(r+np.roll(r[::-1],1))/2;r=gaussian_filter1d(r,7,mode='wrap')
o=np.linspace(-np.pi,np.pi,n,endpoint=False);h=np.c_[c0[0]+r*np.cos(o),r*np.sin(o)]/R
e=polar(ext-C,np.zeros(2),n);e=np.mean([np.roll(e,k*n//8) for k in range(8)],0);e=(e+np.roll(e[::-1],1))/2;e=gaussian_filter1d(e,3,mode='wrap')/R
E_=np.c_[e*np.cos(o),e*np.sin(o)]
d=lambda q:'M'+'L'.join(f'{x:.4f} {y:.4f}' for x,y in q[::3])+'Z'
rot=lambda q,a:q@np.array([[np.cos(a),np.sin(a)],[-np.sin(a),np.cos(a)]])
json.dump({'pet':''.join(d(rot(h,k*np.pi/4-np.pi/2)) for k in range(8)),'ext':d(E_),'cen':float(np.ptp(cen,0).mean()/2/R)},open('lujo/flor.json','w'))
