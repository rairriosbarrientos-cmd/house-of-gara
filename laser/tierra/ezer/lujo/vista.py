from PIL import Image,ImageDraw,ImageFont,ImageFilter
import numpy as np
F='../laser-caja/fonts/';N=1400
y,x=np.mgrid[0:N,0:N]/N
g=(x+y)/2;st=np.array([0,.28,.5,.7,1]);co=np.array([[185,143,69],[240,215,154],[199,159,85],[243,222,168],[168,127,58]])
gold=np.stack([np.interp(g,st,co[:,i]) for i in range(3)],-1)
d=np.clip(np.hypot(x-.28,y-.16)/1.1,0,1)[...,None];bg=np.array([44,40,38])*(1-d)+np.array([15,13,12])*d+np.random.default_rng(1).normal(0,1.1,(N,N,1))
def tapa(f):
    m=1-np.asarray(Image.open(f).resize((N,N),Image.LANCZOS)).astype(float)[...,None]/255;return Image.fromarray(np.clip(bg*(1-m)+gold*m,0,255).astype(np.uint8))
C=Image.new('RGB',(1700,3480),(233,226,214));dr=ImageDraw.Draw(C)
t=ImageFont.truetype(F+'CG-600.ttf',74);s=ImageFont.truetype(F+'CG-500.ttf',46)
for i,(f,a,b) in enumerate([('lujo/a-Ezer-gris.png','Por dentro: su tierra','Lo que ve al abrir. Solo existe para Eleazar')if 0 else ('lujo/r_Ezer-gris.png','Por dentro: su tierra','Lo que ve al abrir. Solo existe para Eleazar'),('lujo/ograma-gris.png','Por fuera: monograma','La misma para todas tus cajas')]):
    Y=110+i*1710;sh=Image.new('L',C.size,0);ImageDraw.Draw(sh).rectangle((160,Y+40,1540,Y+N+34),fill=150);C.paste((30,20,12),mask=sh.filter(ImageFilter.GaussianBlur(34)));C.paste(tapa(f),(150,Y));dr.text((150,Y+N+34),a,font=t,fill=(43,26,17));dr.text((150,Y+N+124),b,font=s,fill=(106,86,68))
C.save('lujo/GARA_caja_Ezer_lujo.jpg',quality=91)
