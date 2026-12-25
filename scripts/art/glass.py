import json, numpy as np
from pathlib import Path
assets=Path('web/assets')
catalog=json.loads((assets/'catalog.json').read_text())
stars={int(h[4:]):(r,d) for h,r,d,*_ in catalog['stars']}
def layout(id):
    start,n=catalog['groups'][id]
    lines=catalog['lines'][start:start+n]
    ids=list(dict.fromkeys(i for pair in lines for i in pair))
    r,d=np.radians([stars[h] for h in ids]).T
    v=np.array([np.cos(r)*np.cos(d),np.sin(r)*np.cos(d),np.sin(d)]).T
    z=v.mean(0); z/=np.linalg.norm(z)
    x=np.cross(z,[0,0,1]); x/=np.linalg.norm(x)
    y=np.cross(z,x)
    p=v@np.array([x,y]).T/(v@z)[:,None]
    p=(p-(p.max(0)+p.min(0))/2)*400/np.ptp(p,0).max()+300
    return ids,p,[(ids.index(a),ids.index(b)) for a,b in lines]

# Original folded silhouettes in a 600-unit tangent plane. The catalogue
# polyline runs along the central ridge of each wing, limb or tail.
from PIL import Image, ImageDraw
from itertools import combinations
from math import cos, pi

def draw(id,p,face):
    if id=='Leo':
        # Tail, seated hindquarters, paws, chest and folded mane
        face(2,(226,283),(156,320),0,(69,337),(47,296),(63,348),(100,365),(210,341))
        face(4,0,(156,320),(226,283),(172,327))
        face(3,(47,296),(32,302),(58,268),(65,312))
        face(1,(395,350),(436,437),(488,456),(509,450),(492,432),(465,423),(435,331))
        face(1,(197,327),(310,297),(384,335),(293,350))
        face(2,(148,358),5,(364,261),(425,322),2,(306,353),(233,374),(170,411))
        face(4,5,(364,261),(286,322))
        face(3,5,(286,322),1,(148,358))
        face(1,1,(286,322),2,(304,363))
        face(3,(178,310),(249,307),(285,372),(253,412),(337,424),(350,443),(162,438),(139,391))
        face(4,(178,310),(249,307),1,(139,391))
        face(1,1,(285,372),(162,438),(139,391))
        face(2,(162,438),(253,412),(337,424),(350,443))
        face(3,(348,322),(412,327),2,(425,438),(461,450),(473,468),(385,465),(378,408))
        face(5,(412,327),2,(425,438),(407,445))
        face(1,(348,322),(412,327),(378,408))
        face(2,(317,221),(385,186),(463,183),(503,225),(449,318),(437,368),(389,402),(351,346),(300,357),(322,296),(274,299))
        face(4,(317,221),(385,186),6,(274,299))
        face(1,(274,299),6,(322,296))
        face(3,(300,357),6,4)
        face(4,(351,346),4,(389,402))
        face(1,4,(389,402),3)
        face(3,6,4,3,(474,265))
        face(5,(385,186),(463,183),7,6)
        face(2,(389,194),(433,204),(424,230))
        face(4,6,7,8,(524,248),(509,270),(466,267),(447,293))
        face(3,6,(466,236),(447,293))
        face(1,(466,236),8,(480,247))
        face(5,(466,236),(524,248),(509,262))
        face(1,(505,243),(524,248),(515,257))
    else:
        # Each link is a tapered prism. The joints stay on their HIP stars.
        for i in range(9):
            a,b=p[i:i+2]
            d=b-a
            normal=np.array([-d[1],d[0]])/np.linalg.norm(d)
            w=[11,12,15,18,20,23,29,38,30][i]
            u=a+.46*d+normal*w; v=a+.46*d-normal*w
            a,b=a-.32*d,b+.32*d
            face(2,a,u,b,v)
            face(4,a,u,b)
            face(3,a,v,a+.6*d)
            face(5,u,b,u+.18*(v-u))

        face(3,1,(129,391),(160,380),(182,392),0)
        face(5,0,(160,380),(182,392))
        for i in range(4):
            for s in [-1,1]:
                a=np.array([359-17*i,222+31*i])
                b=a+[s*(78+5*i),s*39+9*i]
                c=b+[-40,39]
                face(2,a,b,c,b+[-6,19],a+[-6,12])
                face(4,a,b,b+[-6,8])
        face(2,(267,351),(306,254),(354,183),(405,167),(421,213),(365,279),(322,328))
        face(4,(267,351),(306,254),(354,183),9,7)
        face(1,7,9,(421,213),(365,279))
        face(3,9,(405,167),10,(419,199))
        face(5,8,9,(405,167))
        for a,b,c,d,e,f,g in [
            (9,(365,133),(422,79),(499,83),12,(436,112),(454,154)),
            (9,(446,246),(516,232),(546,174),11,(483,220),(457,170))]:
            face(2,a,b,c,f)
            face(3,a,f,g)
            face(4,a,b,f)
            face(3,b,c,d,e,f,g)
            face(5,c,d,e,b)
            face(1,b,f,g)
            face(4,b,g,(493,128) if e==12 else (506,158))

def mesh(p):
    # Empty circumcircle test. Slightly asymmetric margins avoid cocircular corners.
    for i,j,k in combinations(range(len(p)),3):
        a,b,c=p[[i,j,k]]
        mat=np.array([b-a,c-a])
        if abs(np.linalg.det(mat))<1e-6: continue
        o=a+np.linalg.solve(2*mat,(mat**2).sum(1))
        if np.min(((p-o)**2).sum(1))>=sum((a-o)**2)-1e-6:
            yield [i,j,k]

def generate(id):
    ids,p,lines=layout(id)
    if id=='Cyg':
        from subprocess import run
        run(["node", "scripts/art/swan.mjs"], check=True)
    else:
        mask=Image.new('P',(600,600))
        pen=ImageDraw.Draw(mask)
        levels=[]
        def face(level,*vertices):
            pts=[p[v] if isinstance(v,int) else v for v in vertices]
            levels.append((level,np.mean(pts,axis=0)))
            pen.polygon([tuple(v) for v in pts],len(levels))
        draw(id,p,face)
        assert all(mask.getpixel(tuple(q.astype(int))) for q in p)
        frames=[]
        for t in range(40):
            palette=[0,0,0]
            for level,(x,y) in levels:
                phase=2*pi*(t/40-x/740-y/1380)
                pulse=((1+cos(phase))/2)**10
                color=np.array([[22,46,84],[37,72,120],[55,107,155],[87,152,189],[152,220,232]][level-1])
                palette.extend(np.minimum(255,color+np.array([79,81,70])*pulse).astype(int))
            frame=mask.copy()
            frame.putpalette(palette)
            frames.append(frame)
        frames[0].save(out/(id+'.gif'),save_all=True,append_images=frames[1:],duration=100,
                       loop=0,transparency=0,disposal=2,optimize=False)
    q=np.vstack([p,[-1,-1],[601,-1],[602,601],[-1,601]])
    triangles=list(mesh(q))
    assert len(triangles)==2*len(ids)+2
    return dict(id=id,image=id+'.gif',anchors=[[h,*xy,''] for h,xy in zip(ids+[0]*4,(q/600).round(8).tolist())],triangles=triangles)

out=assets/'themes/glass'
data=dict(id='glass',plates=[generate(id) for id in ['Leo','Cyg','Sco']])
(out/'theme.json').write_text(json.dumps(data,indent=2)+'\n')
