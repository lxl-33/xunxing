"""Render the layered Cygnus study without its sky and star overlay."""
from math import sin, cos, pi
import numpy as np
from PIL import Image, ImageDraw


def render(p,output):
    S=1
    size=600*S
    a=np.array
    facets=[]
    def face(pts,l,tint=0):
     facets.append(([(int(x*S),int(y*S)) for x,y in pts],l,tint,np.mean(pts,axis=0)))
    def feather(o,end,w,bend,L,hue=0):
     o=a(o);end=a(end);v=end-o;n=a([-v[1],v[0]])/np.linalg.norm(v)
     def at(t,k):return o+t*v+n*(4*t*(1-t)*bend+k*w)
     lo=at(.26,-.99);hi=at(.3,.97);m=at(.49,.02);b=at(.73,-.61);c=at(.72,.52)
     for pts,f in [([o,lo,m],.55),([lo,b,m],.86),([b,end,m],1.05),([o,m,hi],.37),([hi,m,c],.57),([m,end,c],.74),([b,end,at(.77,-.42)],1.48)]:
      face(pts,L*f,hue)
    def smooth(knots,t):
     knots=a(knots);s=t*(len(knots)-1);i=min(int(s),len(knots)-2);u=s-i
     A,B,C,D=knots[[max(i-1,0),i,i+1,min(i+2,len(knots)-1)]]
     return B+.5*u*((C-A)+u*((2*A-5*B+4*C-D)+u*(-A+3*B-3*C+D)))
    for side,root,tips in [(1,[p[3],p[2],p[1],p[0]],[(314,261),(310,212),(327,172),(351,127),(409,78),(480,47),(538,68)]),(-1,[p[3],p[5],p[6],p[7]],[(291,302),(243,300),(193,308),(130,320),(73,360),(38,421),(40,494)])]:
     for i in range(24):
      t=i/23
      feather(smooth(root,t),smooth(tips,t),19,side*9,.36)
     for count,length,width,bright in [(14,1,19,.79),(13,.63,17,.66),(12,.36,13,.8)]:
      for i in range(count-1,-1,-1):
       t=i/(count-1)
       o=smooth(root,t*.74)
       tip=smooth(tips,t)
       f=length*(.97+.045*cos(i*2))
       feather(o+[side*3,3],o+(tip-o)*f,width*(1-.43*t),side*9*f,bright*(.8+.19*t+.08*cos(i*3)),.18*cos(i*.7))
     for i in range(10):
      t=i/10
      feather(smooth(root,t)+[side*3,3],smooth(root,t+.1),5,side*2,.96)
    for i in range(-3,4):feather([337,310],[279+i*10+abs(i)*5,216-i*7+abs(i)*5],10,i*2,.66)
    feather([392,363],[288,231],30,4,.9)
    feather([380,355],[293,248],20,-9,.85)
    feather([379,351],[310,244],15,12,1)
    # Curved neck, tapering towards the head
    axis=[[347,317],[380,353],[417,383],[450,410],[472,447],[496,468]]
    rows=[]
    for i,w in enumerate([30,26,20,15,12,10,9,8,8,8,8,8,10,11]):
     t=i/13;o=smooth(axis,t);v=smooth(axis,min(1,t+.02))-smooth(axis,max(0,t-.02));n=a([-v[1],v[0]])/np.linalg.norm(v)
     rows.append([o+n*w*l for l in [-1,-.38,.38,1]])
    for i,(u,v) in enumerate(zip(rows,rows[1:])):
     for k,l in enumerate([.91,.65,.34]):
      face([u[k],u[k+1],v[k]],l*(.92+.07*sin(i)))
      face([u[k+1],v[k],v[k+1]],l*.9)
    feather([476,451],[513,477],13,-4,1)
    face([(502,469),(515,470),(535,495),(507,481)],.43)
    face([(502,469),(515,470),(535,495)],.89)
    face([(492,458),(500,461),(494,463)],.06)
    base=Image.new('I',(size,size));d=ImageDraw.Draw(base)
    for i,(pts,*_) in enumerate(facets):d.polygon(pts,i+1)
    idx=np.asarray(base); mask=idx>0; pix=idx[mask]-1
    l=a([i[1] for i in facets]);x,y=a([i[3] for i in facets]).T
    hue=a([i[2] for i in facets])+.32*np.sin((x+y)/48)
    frames=[]
    for t in range(40):
        pulse=(.5+.5*np.cos(2*pi*(t/40-x/690-y/1100)))**16
        v=l*(.93+.42*pulse)
        color=np.stack([19+150*v**1.6+24*hue,24+186*v-35*hue,68+205*v],1).clip(0,255).astype('uint8')
        buf=np.zeros((size,size,3),dtype=np.uint8)
        buf[mask]=color[pix]
        frame=Image.fromarray(buf).quantize(colors=255,dither=Image.Dither.NONE)
        frame.paste(255,mask=Image.fromarray(~mask))
        frames.append(frame)
    frames[0].save(output,save_all=True,append_images=frames[1:],duration=100,
                   loop=0,transparency=255,disposal=2,optimize=False)
