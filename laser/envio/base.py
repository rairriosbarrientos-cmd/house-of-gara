import numpy as np,math,matplotlib;matplotlib.use('agg');import matplotlib.pyplot as plt
from PIL import Image
M=np.zeros((1280,1024))
for i,x in enumerate(range(910,914)):
    for j,y in enumerate(range(1851,1856)):
        a=np.asarray(Image.open(f't_{x}_{y}.png').convert('RGB')).astype(float);M[j*256:j*256+256,i*256:i*256+256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
np.save('A.npy',M);n=4096
P=lambda la,lo:(((lo+180)/360*n-910)*256,((1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*n-1851)*256)
p=P(16.85,-99.88);z=P(16.862,-99.888);print(p,z,M.min(),M.max())
f=plt.figure(figsize=(12,10));ax=f.add_axes([.04,.04,.95,.95]);ax.imshow(np.clip(M,-40,500),cmap='terrain');ax.contour(M,[.5],colors='r',linewidths=.7);ax.plot(*p,'k^');ax.plot(*z,'ko');ax.set_xticks(range(0,1024,50));ax.set_yticks(range(0,1280,50));ax.grid(alpha=.3);ax.set_xlim(100,900);ax.set_ylim(950,300);f.savefig('base.png',dpi=75)
