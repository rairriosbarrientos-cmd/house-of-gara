#!/usr/bin/env python3
"""Forro GARA grabado con láser (lado gamuza de la piel).
Uso: python forro.py [ancho_mm alto_mm] [--numero 000153] [--para "Dante"]
Escribe forro-patron.svg (patrón completo con sello) y forro-sello.svg (solo el sello, para piezas chicas)."""
import sys, json, math, os
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.svgLib.path import parse_path
HERE=os.path.dirname(os.path.abspath(__file__))
args=[a for a in sys.argv[1:]]
def opt(k,d):
    if k in args: i=args.index(k); v=args[i+1]; del args[i:i+2]; return v
    return d
NUM=opt('--numero',''); PARA=opt('--para','')
W=float(args[0]) if len(args)>0 else 300.0
H=float(args[1]) if len(args)>1 else 200.0
_f={}
def font(n):
    if n not in _f:
        t=TTFont(os.path.join(HERE,'fonts',n)); _f[n]=(t,t.getGlyphSet(),t.getBestCmap(),t['head'].unitsPerEm)
    return _f[n]
def text(fn,s,size,x,y,anchor='middle',track=0.0):
    t,gs,cm,upm=font(fn); k=size/upm
    names=[cm.get(ord(c),'.notdef') for c in s]
    adv=[gs[n].width*k for n in names]
    tw=sum(adv)+track*(len(s)-1)
    cx={'middle':x-tw/2,'start':x,'end':x-tw}[anchor]
    out=[]
    for n,a in zip(names,adv):
        pen=SVGPathPen(gs); gs[n].draw(TransformPen(pen,(k,0,0,-k,cx,y))); out.append(pen.getCommands()); cx+=a+track
    return '<path d="%s"/>'%' '.join(c for c in out if c), tw
def flor(cx,top,w):
    d=json.load(open(os.path.join(HERE,'flor-trace.json')))['d']
    bp=BoundsPen(None); parse_path(d,bp); x0,y0,x1,y1=bp.bounds
    s=w/(x1-x0); return '<path fill-rule="evenodd" transform="translate(%.3f %.3f) scale(%.5f)" d="%s"/>'%(cx-(x1-x0)*s/2-x0*s,top-y0*s,s,d), (y1-y0)*s
def P(*pts): return ' '.join('%.2f,%.2f'%p for p in pts)
def line(x1,y1,x2,y2): return 'M%.2f %.2fL%.2f %.2f'%(x1,y1,x2,y2)
# ---------- piezas dibujadas ----------
def leaf(cx,cy,ang,L,w):
    ca,sa=math.cos(ang),math.sin(ang)
    def T(u,v): return (cx+u*ca-v*sa, cy+u*sa+v*ca)
    a=T(0,0);b=T(L,0)
    up=(T(L*.22,-w),T(L*.72,-w*.95)); dn=(T(L*.22,w),T(L*.72,w*.95))
    d='M%s C%s %s %s C%s %s %s Z'%(P(a),P(up[0]),P(up[1]),P(b),P(dn[1]),P(dn[0]),P(a))
    d+='M%sQ%s %s'%(P(a),P(T(L*.5,w*.12)),P(T(L*.93,0)))
    for k in range(1,6):
        u=L*k/6.6; ln=w*(0.95-0.1*k)*0.9
        d+='M%sL%s'%(P(T(u,0)),P(T(u+ln*.9,-ln)))+'M%sL%s'%(P(T(u,0)),P(T(u+ln*.9,ln)))
    return d
def berry(x,y,r):
    return 'M%.2f %.2fa%.2f %.2f 0 1 0 %.2f 0a%.2f %.2f 0 1 0 %.2f 0'%(x-r,y,r,r,2*r,r,r,-2*r)+'M%.2f %.2fa%.2f %.2f 0 0 1 %.2f %.2f'%(x-r*.55,y-r*.1,r*.6,r*.6,r*.5,-r*.55)
def branch(x0,y0,dirx,L,rnd):
    # tallo curvo desde la esquina hacia el centro
    p0=(x0,y0); p1=(x0+dirx*L*.35,y0-L*.22); p2=(x0+dirx*L*.7,y0-L*.12); p3=(x0+dirx*L,y0-L*.18)
    def B(t):
        u=1-t; return (u**3*p0[0]+3*u*u*t*p1[0]+3*u*t*t*p2[0]+t**3*p3[0], u**3*p0[1]+3*u*u*t*p1[1]+3*u*t*t*p2[1]+t**3*p3[1])
    d='M%sC%s %s %s'%(P(p0),P(p1),P(p2),P(p3))
    for i,t in enumerate([.12,.26,.4,.55,.7,.85,.97]):
        bx,by=B(t); side=-1 if i%2==0 else 1
        ang=(math.atan2(-0.12,dirx)+side*math.radians(rnd.uniform(38,62)))
        if dirx<0: ang=math.pi-(math.atan2(-0.12,1)+side*-1*math.radians(rnd.uniform(38,62)))
        Ll=rnd.uniform(15,21)*(1.0 if t<.9 else .75)
        d+=leaf(bx,by,ang,Ll,Ll*.24)
    bx=x0+dirx*9; by=y0-5
    for (u,v) in [(0,0),(3.6,-1.2),(1.6,3.4),(5.6,2.2),(-1.8,-3.2),(3.4,5.6),(7.4,-0.4)]:
        d+=berry(bx+dirx*u, by+v, 1.7)
    return d
def needle(x,y,ang,L):
    ca,sa=math.cos(ang),math.sin(ang)
    def T(u,v): return (x+u*ca-v*sa, y+u*sa+v*ca)
    d='M%sC%s %s %s L%s C%s %s %s Z'%(P(T(0,-.45)),P(T(L*.02,-.6)),P(T(L*.12,-.55)),P(T(L*.35,-.5)),P(T(L,0)),P(T(L*.35,.5)),P(T(L*.12,.55)),P(T(0,.45)))
    d+='M%sQ%s %s'%(P(T(L*.03,-.18)),P(T(L*.07,0)),P(T(L*.03,.18)))
    d+='M%sQ%s %s'%(P(T(L*.03,.18)),P(T(L*.0,0)),P(T(L*.03,-.18)))
    return d, T
def noise1(rnd,n):
    return [rnd.uniform(-1,1) for _ in range(n)]
def ridge(rnd,x0,x1,step,base,amp,peak_cx,peak_w,peak_h,rough):
    N=int((x1-x0)/step)+1
    octs=[(16,1.0),(38,.42),(95,.2)]
    tabs=[(noise1(rnd,int(N/f)+4),f,a) for f,a in octs]
    ys=[]
    for i in range(N):
        v=0
        for tab,f,a in tabs:
            u=i/f; k=int(u); fr=u-k; fr=fr*fr*(3-2*fr); v+=a*(tab[k]*(1-fr)+tab[k+1]*fr)
        x=x0+i*step; g=math.exp(-((x-peak_cx)/peak_w)**2)
        ys.append((x, base-amp*(v*rough)-peak_h*g))
    return ys
def montanas(rnd,x0,x1,ytop,ybot):
    cx=(x0+x1)/2; layers=[]
    spec=[(0.00,.55,20,.75),(0.22,.5,12,.8),(0.44,.5,6,.95)]
    for k,(fy,a,ph,r) in enumerate(spec):
        base=ytop+(ybot-ytop)*(0.35+fy*0.8)
        layers.append(ridge(rnd,x0,x1,.45,base,a*9,cx+rnd.uniform(-30,30)*(1 if k else .3),48-8*k,ph,r))
    d=''
    for k,ys in enumerate(layers):
        d+='M'+' L'.join('%.2f %.2f'%p for p in ys)
        front=layers[k+1] if k+1<len(layers) else None
        for i in range(1,len(ys),3):
            x,y=ys[i]
            lim=(front[i][1] if front else ybot)-.4
            ln=min(rnd.uniform(1.6,4.2)+k*1.6, lim-y)
            if ln>.8: d+='M%.2f %.2fL%.2f %.2f'%(x,y+.3,x+ln*.18,y+ln)
    return d
def doble_marco(x,y,w,h,r=3.0,sep=2.0,notch=True):
    def f(x,y,w,h,r):
        if not notch: return 'M%.2f %.2fh%.2fv%.2fh%.2fZ'%(x,y,w,h,-w)
        return ('M%.2f %.2fh%.2fa%.2f %.2f 0 0 0 %.2f %.2fv%.2fa%.2f %.2f 0 0 0 %.2f %.2fh%.2fa%.2f %.2f 0 0 0 %.2f %.2fv%.2fa%.2f %.2f 0 0 0 %.2f %.2fZ'
          %(x+r,y,w-2*r,r,r,r,r,h-2*r,r,r,-r,r,-(w-2*r),r,r,-r,-r,-(h-2*r),r,r,r,-r))
    return f(x,y,w,h,r),f(x+sep,y+sep,w-2*sep,h-2*sep,max(r-sep*.5,.8))
def rosa(cx,cy,r,n=8):
    d=''
    for i in range(n):
        a=2*math.pi*i/n; ca,sa=math.cos(a),math.sin(a)
        def T(u,v): return (cx+u*ca-v*sa, cy+u*sa+v*ca)
        d+='M%sC%s %s %s C%s %s %s Z'%(P(T(r*.18,0)),P(T(r*.35,-r*.36)),P(T(r*.85,-r*.3)),P(T(r,0)),P(T(r*.85,r*.3)),P(T(r*.35,r*.36)),P(T(r*.18,0)))
        d+='M%sL%s'%(P(T(r*.3,0)),P(T(r*.8,0)))
    return d+'M%.2f %.2fa%.2f %.2f 0 1 0 %.2f 0a%.2f %.2f 0 1 0 %.2f 0'%(cx-r*.14,cy,r*.14,r*.14,r*.28,r*.14,r*.14,-r*.28)
def medallon(cx,cy,r):
    d='M%.2f %.2fa%.2f %.2f 0 1 0 %.2f 0a%.2f %.2f 0 1 0 %.2f 0'%(cx-r,cy,r,r,2*r,r,r,-2*r)
    d+='M%.2f %.2fa%.2f %.2f 0 1 0 %.2f 0a%.2f %.2f 0 1 0 %.2f 0'%(cx-r*.82,cy,r*.82,r*.82,r*1.64,r*.82,r*.82,-r*1.64)
    return d+rosa(cx,cy,r*.62,8)
def puntadas(cx,cy,ang,n=3,sp=2.6):
    d=''
    for i in range(n):
        u=(i-(n-1)/2)*sp; x=cx+u*math.cos(ang); y=cy+u*math.sin(ang)
        d+='M%.2f %.2fa.45 .45 0 1 0 .9 0a.45 .45 0 1 0 -.9 0'%(x-.45,y)
    return d
def ga(cx,cy,size):
    s1,w1=text('CG-500.ttf','G',size,cx-size*.30,cy+size*.34,'middle')
    s2,w2=text('CG-500.ttf','A',size*.9,cx+size*.28,cy+size*.34+size*.08,'middle')
    return s1+s2
# ---------- documentos ----------
def text_circle(fn,s,size,cx,cy,r,center_deg,inside=False,track=0.0):
    """Texto sobre un círculo, centrado en center_deg (−90 = arriba). inside=True lee de izquierda a derecha por abajo."""
    t,gs,cm,upm=font(fn); k=size/upm
    names=[cm.get(ord(c),'.notdef') for c in s]
    adv=[gs[n].width*k+track for n in names]; tot=sum(adv)-track
    ang_tot=tot/r; out=[]
    a=math.radians(center_deg)+(-ang_tot/2 if not inside else ang_tot/2)
    for n,w in zip(names,adv):
        mid=a+(w/2/r)*(1 if not inside else -1)
        px,py=cx+r*math.cos(mid),cy+r*math.sin(mid)
        rot=mid+math.pi/2 if not inside else mid-math.pi/2
        ca,sa=math.cos(rot),math.sin(rot)
        # glifo centrado en x, línea base en el círculo (por fuera: base hacia el centro)
        gw=gs[n].width*k
        ox,oy=-gw/2,(0 if not inside else size*0.7)
        pen=SVGPathPen(gs)
        gs[n].draw(TransformPen(pen,(k*ca,k*sa,k*sa*1,-k*ca,px+ox*ca-oy*sa,py+ox*sa+oy*ca)))
        out.append(pen.getCommands())
        a+=(w/r)*(1 if not inside else -1)
    return '<path d="%s"/>'%' '.join(c for c in out if c)
def circ(cx,cy,r): return 'M%.2f %.2fa%.2f %.2f 0 1 0 %.2f 0a%.2f %.2f 0 1 0 %.2f 0'%(cx-r,cy,r,r,2*r,r,r,-2*r)
def sello(cx,cy,R):
    b='<path d="%s" stroke-width="0.9"/><path d="%s" stroke-width="0.45"/><path d="%s" stroke-width="0.45"/>'%(circ(cx,cy,R),circ(cx,cy,R-1.6),circ(cx,cy,R*0.66))
    tsz=R*0.115
    b+='<g fill="#000" stroke="none">'
    b+=text_circle('IBMPlexMono-Medium.ttf','GARA ATELIER · HECHO A MANO',tsz,cx,cy,R*0.80,-90,track=tsz*0.18)
    b+=text_circle('IBMPlexMono-Medium.ttf','ACAPULCO · MÉXICO',tsz,cx,cy,R*0.80,90,inside=True,track=tsz*0.25)
    # estrellitas de separación
    for dg in (180,0):
        x=cx+R*0.83*math.cos(math.radians(dg)); y=cy+R*0.83*math.sin(math.radians(dg)); b+='<path d="%s"/>'%circ(x,y,R*0.025)
    fl,fh=flor(cx,cy-R*0.50,R*0.62); b+=fl
    if NUM or PARA:
        if PARA:
            p,_=text('CGI-500.ttf','para '+PARA,R*0.16,cx,cy+R*0.30,'middle'); b+=p
        if NUM:
            n,_=text('IBMPlexMono-Medium.ttf','N.º '+NUM,R*0.10,cx,cy+R*0.48,'middle',track=R*0.02); b+=n
    else:
        g,_=text('CG-600.ttf','GARA',R*0.17,cx,cy+R*0.34,'middle',track=R*0.06); b+=g
        n,_=text('IBMPlexMono-Medium.ttf','PIEZA ÚNICA',R*0.075,cx,cy+R*0.48,'middle',track=R*0.03); b+=n
    return b+'</g>'
def marca(cx,cy,s):
    fl,fh=flor(cx-s*2.35,cy-s*0.66,s*1.25)
    g,gw=text('CG-600.ttf','GARA',s,cx+s*0.62,cy+s*0.30,'middle',track=s*0.16)
    h,_=text('IBMPlexMono-Medium.ttf','HECHO A MANO EN MÉXICO',s*0.22,cx+s*0.62,cy+s*0.78,'middle',track=s*0.03)
    return '<g fill="#000" stroke="none">'+fl+g+h+'</g>'
def svg(body,name,w,h):
    head=('<svg xmlns="http://www.w3.org/2000/svg" width="%gmm" height="%gmm" viewBox="0 0 %g %g">\n<title>%s</title>\n'
      '<g fill="none" stroke="#000" stroke-width="0.5" stroke-linecap="round" stroke-linejoin="round">\n'%(w,h,w,h,name))
    open(os.path.join(HERE,name),'w').write(head+body+'\n</g>\n</svg>\n')
def patron():
    T=26.0                # paso del patrón (mm)
    SR=47.0               # radio del sello grande
    sx,sy=W*0.66,H*0.5   # dónde cae el sello
    mx,my=W*0.22,H*0.80   # dónde cae la marca GARA
    body=''
    def libre(x,y,pad):
        if math.hypot(x-sx,y-sy)<SR+11+pad: return False
        if abs(x-mx)<34+pad and abs(y-my)<9+pad: return False
        return 4<x<W-4 and 4<y<H-4
    j=0; y=T/2
    while y<H+T:
        x=T/2+(T/2 if j%2 else 0)-T
        while x<W+T:
            if libre(x,y,7):
                if j%2==0: fl,_=flor(x,y-4.6,9.6); body+='<g fill="#000" stroke="none">'+fl+'</g>'
                elif int(round((x-T/2)/T))%2==0: fl,_=flor(x,y-3.1,6.6); body+='<g fill="#000" stroke="none">'+fl+'</g>'
                else: body+='<path d="%s"/>'%medallon(x,y,4.0)
            x+=T
        y+=T/2; j+=1
    # costura acolchada en diagonal (punteada), cortada alrededor de cada motivo
    cs=[]
    jj=0; yy=T/2
    while yy<H+T:
        xx=T/2+(T/2 if jj%2 else 0)-T
        while xx<W+T: cs.append((xx,yy)); xx+=T
        yy+=T/2; jj+=1
    d=''
    for k in range(-40,60):
        for sg in (1,-1):
            # recta y = sg*(x - x0) + T/2 que pasa por los centros
            x0=k*T/2
            t=-H; dash=2.2; gap=1.6; on=True; pos=t
            while pos<W+H:
                x=pos; y=sg*(x-x0)+T/2
                L2=dash if on else gap
                x2=x+L2/math.sqrt(2); y2=sg*(x2-x0)+T/2
                if on:
                    mxp,myp=(x+x2)/2,(y+y2)/2
                    if 0<mxp<W and 0<myp<H and libre(mxp,myp,2) and min(math.hypot(mxp-a,myp-b) for a,b in cs)>7.2:
                        d+='M%.2f %.2fL%.2f %.2f'%(x,y,x2,y2)
                pos=x2; on=not on
    body='<path d="%s" stroke-width="0.4"/>'%d+body
    # corona de flores alrededor del sello
    n=22
    for i in range(n):
        a=2*math.pi*i/n-math.pi/2; r=SR+8.2
        fx,fy=sx+r*math.cos(a),sy+r*math.sin(a)
        sz=8.0 if i%2==0 else 5.4
        fl,_=flor(fx,fy-sz*0.48,sz); body+='<g fill="#000" stroke="none">'+fl+'</g>'
    body+=sello(sx,sy,SR)
    body+=marca(mx,my,11)
    return body
svg(patron(),'forro-patron.svg',W,H)
svg(sello(40,40,36),'forro-sello.svg',80,80)
print('ok',W,H,NUM,PARA)
