import numpy as np, matplotlib
matplotlib.use('svg')
import matplotlib.pyplot as plt
from PIL import Image
from scipy.ndimage import gaussian_filter
plt.rcParams['svg.fonttype']='path'
M=np.zeros((768,768))
for i,x in enumerate((904,905,906)):
  for j,y in enumerate((1848,1849,1850)):
    a=np.asarray(Image.open(f't_{x}_{y}.png').convert('RGB')).astype(float)
    M[j*256:(j+1)*256,i*256:(i+1)*256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
cx,cy=340,300; w,h=576,360
A=np.maximum(gaussian_filter(M[cy-h//2:cy+h//2, cx-w//2:cx+w//2],2.2),0)
px,py=340-(cx-w//2),331-(cy-h//2)
W,H=160,100  # mm
fig=plt.figure(figsize=(W/25.4,H/25.4));ax=fig.add_axes([0,0,1,1]);ax.set_xlim(0,W);ax.set_ylim(H,0);ax.axis('off')
m=8; X=np.linspace(m,W-m,w); Y=np.linspace(m+6,H-m-10,h)
lv=np.arange(20,A.max(),40)
ax.contour(X,Y,A,levels=[l for l in lv if l%200],colors='k',linewidths=0.35)
ax.contour(X,Y,A,levels=[l for l in lv if l%200==0],colors='k',linewidths=0.8)
ax.contour(X,Y,A,levels=[2],colors='k',linewidths=0.9,linestyles='dashed')
dx=m+px/w*(W-2*m); dy=m+6+py/h*(H-2*m-16)
ax.add_patch(plt.Circle((dx,dy),1.3,color='k'))
ax.add_patch(plt.Circle((dx,dy),2.6,fill=False,color='k',lw=0.5))
ax.text(dx+4,dy+1,'AQUÍ EMPEZÓ TODO',fontsize=5.5,fontfamily='DejaVu Sans Mono',va='center')
ax.add_patch(plt.Rectangle((3,3),W-6,H-6,fill=False,color='k',lw=0.6))
ax.text(W/2,8,'G A R A',fontsize=9,ha='center',va='center',fontfamily='DejaVu Serif')
ax.text(W/2,H-9.5,'ATOYAC DE ÁLVAREZ · GUERRERO',fontsize=6.5,ha='center',va='center',fontfamily='DejaVu Serif')
ax.text(W/2,H-5.5,'17°12′ N   100°26′ O',fontsize=5,ha='center',va='center',fontfamily='DejaVu Sans Mono')
fig.savefig('GARA_placa_Atoyac_160x100mm.svg',transparent=True)
fig.savefig('placa-preview.png',dpi=300,transparent=True)
print('ok')
