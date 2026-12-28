"""Dessin de l'éléphant : formes ombrées, contour, puis détails pixel par pixel."""
import math
from PIL import Image
def H(h): h=h.lstrip('#'); return tuple(int(h[i:i+2],16) for i in (0,2,4))
# ramps dark->light
GREY=['#3d3a5c','#5d6288','#7f8db0','#a5b8d0','#cfe0e6']
PINK=['#8a4a6b','#c76f86','#eb9d9f','#f7c4b8']
STAGES=dict(
 #        body cx,cy,rx,ry   head cx,cy,r    ear rx,ry  trunk len/width  leg h,w  tusk
 bebe  =dict(b=(12.5,24,5.2,4.4),h=(17,18.6,5.6),e=(3.1,3.5),t=(3.6,1.5),l=(3,1.5),k=0),
 enfant=dict(b=(12,22.4,6.4,5.2),h=(18,15.4,6),e=(3.9,4.5),t=(5.6,1.7),l=(4,1.7),k=0),
 ado   =dict(b=(11.8,20.6,7,5.6),h=(18.8,12.8,6),e=(4.5,5.4),t=(7.6,1.8),l=(6,1.8),k=1),
 adulte=dict(b=(12,18.6,8.6,7),h=(20.2,11.4,6.6),e=(5.4,6.6),t=(9.6,2.1),l=(7,2.3),k=2.4),
 senior=dict(b=(12,19.2,8.8,6.8),h=(20.2,12.6,6.6),e=(5.6,7.2),t=(10,2.1),l=(6.4,2.3),k=4),
)
def rasterize(N,parts,R,style='detail'):
    """Ombre les formes (groupe, 'e' ellipse ou 'l' patte, …) et trace les lignes internes."""
    k=N/32
    img=Image.new('RGBA',(N,N)); px=img.load(); gid=[[None]*N for _ in range(N)]
    L=(-.45,-.72,.53)
    for j in range(N):
        for i in range(N):
            X=(i+.5)/k; Y=(j+.5)/k
            for (g,t,x,y,a,b,r,sh) in parts:
                if t=='e':
                    dx=(X-x)/a; dy=(Y-y)/b; d=dx*dx+dy*dy
                    if d>1: continue
                    v=dx*L[0]+dy*L[1]+math.sqrt(1-d)*L[2]
                else:
                    if abs(X-x)>a or Y<y or Y>b: continue
                    dx=(X-x)/a; v=dx*L[0]*1.1+.18-.35*max(0,(Y-y)/(b-y)-.3)
                m=len(r); v=v*.5+.5+sh*.22
                if style=='doux': c=(m-2 if v>.42 else m-3) if g!='ei' else 2
                elif style=='contour': c=(m-1 if v>.93 else m-2 if v>.58 else m-3 if v>.24 else m-4)
                else:
                    q=v*(m)+( .22 if (i+j)%2 else -.22)*(1 if g in('b','h') else 0); c=int(q)
                    if g=='ei': c=min(c,2)
                c=max(0 if style!='doux' else 1,min(m-1,c))
                px[i,j]=r[c]+(255,); gid[j][i]=g
    A=lambda x,y:(int(x*k),int(y*k))
    def put(x,y,c):
        if 0<=x<N and 0<=y<N: px[x,y]=c+(255,)
    # interior lines
    if style!='doux':
        o=[]
        for j in range(N):
            for i in range(N):
                g=gid[j][i]
                if not g: continue
                for dx,dy in((1,0),(-1,0),(0,1),(0,-1)):
                    a,b=i+dx,j+dy
                    if 0<=a<N and 0<=b<N and gid[b][a] and gid[b][a]!=g:
                        q=gid[b][a]
                        if (g=='b' and q in('h','e')) or (g=='h' and q=='e') or (g in('fl','fe','tail') and q in('b','h')): o.append((i,j)); break
        for i,j in o: put(i,j,R[1] if style=='detail' else R[1])
    else:
        for j in range(N-1):
            for i in range(N):
                if gid[j][i]=='b' and any(0<=i+d<N and gid[j-1][i+d] in('h','e') for d in(-1,0,1)): put(i,j,R[1])
    return img,px,gid,put
def face(put,ex2,ey2,k,stage,mood,blink,cheek):
    """Œil, expression et joue, à partir du coin haut gauche de l'œil."""
    dark=H('#1d1830'); W=(255,255,255)
    ew,eh=(2,3) if k<1.4 else (3,5)
    if stage=='bebe' and k<1.4: eh=3
    if blink or mood=='dort':
        for q in range(ew+1): put(ex2+q,ey2+eh-1,dark)
    elif mood=='surpris':
        # Grand œil rond, petite bouche ouverte.
        for q in range(-1,ew+1):
            for w in range(-1,eh): 
                if not ((q in(-1,ew)) and (w in(-1,eh-1))): put(ex2+q,ey2+w,W)
        for q in range(1,ew-1):
            for w in range(1,eh-2): put(ex2+q,ey2+w,dark)
        for q in range(ew): put(ex2+q,ey2-2,dark); put(ex2+q,ey2+eh,dark)
        for a in range(2):
            for b in range(2): put(ex2+a,ey2+eh+3+b,H('#6b2b45'))
    elif mood=='baille':
        for q in range(ew+2): put(ex2-1+q,ey2+eh//2,dark)
        for a in range(3):
            for b in range(3): put(ex2+a-1,ey2+eh+2+b,H('#6b2b45'))
    elif mood=='joie':
        for q in range(ew+2): put(ex2-1+q,ey2+1+abs(q-(ew+1)//2),dark)
    elif mood=='boude':
        for q in range(ew): 
            for w in range(eh//2,eh): put(ex2+q,ey2+w,dark)
        for q in range(ew+2): put(ex2-1+q,ey2+eh//2-1,dark)
    else:
        for q in range(ew):
            for w in range(eh): put(ex2+q,ey2+w,dark)
        put(ex2,ey2,W) if k<1.4 else [put(ex2+a,ey2+b,W) for a,b in((0,0),(1,0),(0,1),(2,4))]
        if k>=1.4: put(ex2+1,ey2+4,H('#5a4a8c')); put(ex2+2,ey2+4,H('#5a4a8c'))
        if mood=='fache':
            # Sourcil épais qui plonge vers la trompe.
            for q in range(ew+4):
                put(ex2-2+q,ey2-4+q//2,dark); put(ex2-2+q,ey2-3+q//2,dark)
    ck=cheek; cx,cy=ex2-1-(k>1.4),ey2+eh
    for q in range(2 if k<1.4 else 3): put(cx+q,cy,ck)
    if k>1.4: put(cx,cy+1,ck);put(cx+1,cy+1,ck)
    return ew,eh
def render(N=48,stage='bebe',ramp=GREY,style='detail',bob=0,blink=False,mood=None,legs=(0,0,0,0),trunk='down',head_dy=0,ear_flap=1.0,lie=0,accent=None,marks=None,anchors=None):
    k=N/32; S=STAGES[stage]; R=[H(c) for c in ramp]; P=[H(c) for c in (accent or PINK)]
    bx,by,brx,bry=S['b']; hx,hy,hr=S['h']; erx,ery=S['e']; tl,tw=S['t']; lh,lw=S['l']
    by+=bob*.5+lie; hy+=bob+head_dy+lie; erx*=ear_flap
    G=30.4; parts=[]
    E=lambda g,x,y,rx,ry,r,sh=0:parts.append((g,'e',x,y,rx,ry,r,sh))
    # far legs
    for x,up in zip((bx-brx*.32,bx+brx*.72),legs[:2]): parts.append(('fl','l',x,by,lw,G-up,R,-1.1))
    # tail
    for i in range(7): E('tail',bx-brx-.1-i*.28,by-1+i*.75,.75,.75,R,-.3)
    E('tail',bx-brx-2,by+4.4,1.1,1.2,R,-2)
    E('b',bx,by,brx,bry,R)
    for x,up in zip((bx-brx*.66,bx+brx*.36),legs[2:]): parts.append(('b','l',x,by+1,lw,G-up,R,0))
    E('fe',hx+hr*.55,hy-hr*.55,erx*.55,ery*.55,R,-1.2)
    E('h',hx,hy,hr,hr*.94,R)
    # trunk: down then curl forward
    n=40
    for i in range(n+1):
        u=i/n; w=tw*(1.15-.5*u)
        if trunk=='up':
            x=hx+hr*.72+tl*.75*math.sin(u*1.5); y=hy+hr*.25+tl*.3*math.sin(u*3.1)-tl*.95*u*u
        elif trunk=='mouth':
            x=hx+hr*.72+tl*.42*math.sin(u*3.4); y=hy+hr*.25+tl*.62*math.sin(u*2.5)
        else:
            x=hx+hr*.72+tl*.34*math.sin(u*1.6)*.9 + (max(0,u-.6)**1.5)*tl*.75
            y=hy+hr*.25+tl*math.sin(min(u,.86)*1.75)*.98-(max(0,u-.72)*tl*.75)
        E('h',x,y,w,w,R,.12)
    tip=(x,y)
    ex,ey=hx-hr*.62,hy+hr*.08
    E('e',ex,ey,erx,ery,R,-.45)
    E('ei',ex+.1*erx,ey+.12*ery,erx*.58,ery*.62,P)
    img,px,gid,put=rasterize(N,parts,R,style)
    A=lambda x,y:(int(x*k),int(y*k))
    # motifs propres à la variante : suivent le corps et la tête
    if marks: marks(put,gid,R,dict(b=(bx*k,by*k,brx*k,bry*k),h=(hx*k,hy*k,hr*k)))
    # leg gaps + toenails
    if style!='doux' and stage in('adulte','senior','ado'):
        for x,up in zip((bx-brx*.66,bx+brx*.36),legs[2:]):
            i,j=A(x+lw*.2,G-.6-up); w=1 if k<1.4 else 2
            for t in ((0,) if k<1.4 else (-2,1)):
                for q in range(1): put(i+t+1,j,R[-1])
    ex2,ey2=A(hx+hr*.3,hy-hr*.18)
    ew,eh=face(put,ex2,ey2,k,stage,mood,blink,P[2])
    if anchors is not None: anchors.update(eye=(ex2,ey2,ew,eh),h=(hx*k,hy*k,hr*k),b=(bx*k,by*k,brx*k,bry*k))
    if stage=='senior':
        W=(255,255,255)
        for q in range(ew+2): put(ex2-1+q,ey2-2,W); 
        put(ex2-1,ey2-1,W)
    # tusk
    if S['k']:
        tx,ty=A(hx+hr*.42,hy+hr*.72); n=max(1,round(S['k']*k))
        for q in range(n+1):
            for w in range(2 if k>1.2 or S['k']>2 else 1): put(tx+q,ty+w+(1 if q<n*.7 else 0),H('#fff6dc') if w==0 else H('#e2cfa6'))
    # hair tuft
    if stage in('bebe','enfant','ado'):
        i,j=A(hx,hy-hr*.94)
        for a,b in((0,0),(0,-1),(1,-2),(-1,-1)): put(i+a,j+b,R[0] if style!='doux' else R[1])
    img=stroke(img,outline_of(R),selective=True)
    return img
def outline_of(R): return R[0]
def stroke(img,c,selective=False):
    N=img.width; o=img.copy(); p=img.load(); q=o.load()
    for j in range(N):
        for i in range(N):
            if p[i,j][3]: continue
            for dx,dy in((1,0),(-1,0),(0,1),(0,-1)):
                a,b=i+dx,j+dy
                if 0<=a<N and 0<=b<N and p[a,b][3]:
                    q[i,j]=c+(255,)
                    if selective and dy==1: q[i,j]=tuple(int(c[t]*.6+p[a,b][t]*.4) for t in range(3))+(255,)
                    break
    return o
