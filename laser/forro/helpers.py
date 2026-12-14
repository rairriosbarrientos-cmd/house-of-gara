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
