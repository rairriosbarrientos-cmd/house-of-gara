import numpy as np, matplotlib
matplotlib.use('agg')
import matplotlib.pyplot as plt
from PIL import Image
X0,Y0=907,1848
M=np.zeros((1280,1024))
for x in range(907,911):
  for y in range(1848,1853):
    a=np.asarray(Image.open(f't_{x}_{y}.png').convert('RGB')).astype(float)
    M[(y-Y0)*256:(y-Y0+1)*256,(x-X0)*256:(x-X0+1)*256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
np.save('M.npy',M);print(M.min(),M.max())
import math
la,lo=16.9944,-100.1239;n=4096
px=((lo+180)/360*n-X0)*256;py=((1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*n-Y0)*256;print(px,py,M[int(py),int(px)])
plt.figure(figsize=(9,11));plt.imshow(np.clip(M,-5,700)**.5*(M>0),cmap='terrain');plt.contour(M,[1],colors='r',linewidths=.6);plt.plot(px,py,'ko');plt.plot(((-100.088+180)/360*n-X0)*256,((1-math.asinh(math.tan(math.radians(17.008)))/math.pi)/2*n-Y0)*256,'k^');plt.savefig('base.png',dpi=70)
