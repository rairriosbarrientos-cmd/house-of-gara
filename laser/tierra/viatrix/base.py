import numpy as np,math,matplotlib;matplotlib.use('agg');import matplotlib.pyplot as plt
from PIL import Image
def mos(d,xs,ys):
    M=np.zeros((len(ys)*256,len(xs)*256))
    for i,x in enumerate(xs):
        for j,y in enumerate(ys):
            a=np.asarray(Image.open(f'{d}t_{x}_{y}.png').convert('RGB')).astype(float);M[j*256:j*256+256,i*256:i*256+256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
    return M
def P(la,lo,x0,y0): n=4096;return ((lo+180)/360*n-x0)*256,((1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*n-y0)*256
G=mos('',range(886,890),range(1805,1810));C=mos('../topo/',range(904,907),range(1848,1851));np.save('G.npy',G);np.save('C.npy',C)
g=P(20.728,-101.953,886,1805);a=P(17.21,-100.43,904,1848);c1=P(17.2487,-100.43,904,1848);c2=P(17.170,-100.428,904,1848);print(g,G[int(g[1]),int(g[0])],a,c1,c2,G.min(),G.max(),C.min(),C.max())
f,ax=plt.subplots(1,2,figsize=(18,10));ax[0].contourf(G,40,cmap='terrain');ax[0].plot(*g,'ro');ax[0].invert_yaxis();ax[0].set_aspect(1)
ax[1].contourf(np.clip(C,0,1200),40,cmap='terrain');ax[1].plot(*a,'k^');ax[1].plot(*c1,'ro');ax[1].plot(*c2,'mo');ax[1].invert_yaxis();ax[1].set_aspect(1);plt.tight_layout();plt.savefig('base.png',dpi=60)
