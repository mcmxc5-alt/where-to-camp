"""Makes drives.js: estimated drives to every camp from the cities in the setup, other than San Diego.
Two steps. Needs numpy, scipy, shapely, pyarrow and roads.parquet, the same download make-map.py uses.
Kept as it was run; the paths near the top are for the machine it ran on.
"""
import json,math,time,numpy as np,pyarrow.parquet as pq,shapely
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import dijkstra, connected_components
T=time.time()  # Step 1: roads to a graph
t=pq.read_table('/root/m/dl/roads.parquet',columns=['geometry','class','road_surface','access_restrictions'])
CL=['motorway','trunk','primary','secondary','tertiary','unclassified','residential','track','unknown','living_street','service']
cls=np.array(t['class'].to_pylist(),dtype=object);g=shapely.from_wkb(np.array(t['geometry'].to_pylist(),dtype=object))
P=json.load(open('/root/where-to-camp/places.json'))['places'];C=np.array([[p['lon'],p['lat']] for p in P])
b=shapely.bounds(g);cx=(b[:,0]+b[:,2])/2;cy=(b[:,1]+b[:,3])/2
near=np.zeros(len(g),bool)
for x,y in C:near|=np.hypot((cx-x)*92,(cy-y)*111)<12
big=np.isin(cls,CL[:6]);keep=big|(near&np.isin(cls,CL)&~np.isin(cls,['service']))|(near&(cls=='service'))|(cls=='residential')
denied=np.array([any(a['access_type']=='denied' and not a.get('when') for a in r or []) for r in t['access_restrictions'].to_pylist()])
keep&=~denied
sf=t['road_surface'].to_pylist();un=np.array([(r[0] or {}).get('value') in('dirt','gravel','unpaved') if r else False for r in sf])
g=g[keep];cls=cls[keep];un=un[keep]
co,ix=shapely.get_coordinates(g,return_index=True)
key=np.round(co*1e6).astype(np.int64);k=key[:,0]*400000000+key[:,1];u,inv=np.unique(k,return_inverse=True)
xy=np.zeros((len(u),2));xy[inv]=co
s=ix[1:]==ix[:-1];a=inv[:-1][s];d=inv[1:][s];seg=ix[:-1][s]
km=np.hypot((xy[a,0]-xy[d,0])*111.32*np.cos(np.radians(xy[a,1])),(xy[a,1]-xy[d,1])*110.9)
np.savez('/root/m/graph.npz',a=a,d=d,km=km,cls=np.array([CL.index(c) for c in cls])[seg].astype(np.int8),un=un[seg],xy=xy)
print(len(u),len(a),round(time.time()-T))

# Step 2: shortest drives, with speeds fitted to the San Diego drives in places.json
z=np.load('/root/m/graph.npz');a,d,km,cls,un,xy=[z[k] for k in('a','d','km','cls','un','xy')];n=len(xy);a=a.astype(np.int64);d=d.astype(np.int64)
P=json.load(open('/root/where-to-camp/places.json'))['places']
CITY={'San Diego':(32.7157,-117.1611),'Oceanside':(33.1959,-117.3795),'Temecula':(33.4936,-117.1484),'Irvine':(33.6846,-117.8265),'Long Beach':(33.7701,-118.1937),'Los Angeles':(34.0522,-118.2437),'Pasadena':(34.1478,-118.1445),'Riverside':(33.9806,-117.3755),'San Bernardino':(34.1083,-117.2898),'Palm Springs':(33.8303,-116.5453),'El Centro':(32.7920,-115.5631)}
_,lab=connected_components(csr_matrix((np.ones(len(a)),(a,d)),shape=(n,n)),directed=False)
main=np.flatnonzero(lab==np.bincount(lab).argmax())
def snap(lat,lon):
    q=xy[main];h=np.hypot((q[:,0]-lon)*92.8,(q[:,1]-lat)*110.9);i=h.argmin();return main[i],h[i]
S={k:snap(*v)[0] for k,v in CITY.items()};E=[snap(p['lat'],p['lon']) for p in P]
en=np.array([e[0] for e in E]);gap=np.array([e[1] for e in E])
def run(src,sp,unp):
    v=np.array(sp,float)[cls];v=np.where(un,np.minimum(v,unp),v)
    w=km/1.609/v*60
    m=csr_matrix((np.r_[w,w],(np.r_[a,d],np.r_[d,a])),shape=(n,n))  # duplicates would add; parallel edges are rare
    dist,pre=dijkstra(m,indices=src,return_predecessors=True)
    return dist,pre
def miles(pre,src):
    out=[]
    for e in en:
        s=0;i=e
        while i!=src and i>=0:
            j=pre[i]
            if j<0:break
            s+=np.hypot((xy[i,0]-xy[j,0])*111.32*np.cos(np.radians(xy[i,1])),(xy[i,1]-xy[j,1])*110.9);i=j
        out.append(s/1.609)
    return np.array(out)
from scipy.optimize import lsq_linear
import shapely as sh
base=sh.Polygon([(-117.395,33.225),(-117.57,33.375),(-117.575,33.40),(-117.50,33.49),(-117.44,33.47),(-117.29,33.385),(-117.30,33.255),(-117.345,33.245)])
mid=(xy[a]+xy[d])/2;inb=sh.contains_xy(base,mid[:,0],mid[:,1])&(cls>1)
km[inb]*=50;mx=(mid[:,1]<32.5343+(mid[:,0]+117.123)*0.0767)&(mid[:,0]<-114.72);km[mx]*=50;print('south of the border',mx.sum());print('closed base road pieces',inb.sum())
ref=np.array([p['driveMin'] for p in P],float);rm=np.array([p['miles'] for p in P],float)
print('roads box',xy.min(0),xy.max(0));print({k:round(snap(*v)[1],2) for k,v in CITY.items()})
# lookup edge class: parent edge
o=np.argsort(np.minimum(a,d)*n+np.maximum(a,d));ek=(np.minimum(a,d)*n+np.maximum(a,d))[o]
def comp(pre,src):
    X=np.zeros((len(en),6));path=[]
    for r,e in enumerate(en):
        i=int(e);pp=[i]
        while i!=src:
            j=int(pre[i]);q=o[np.searchsorted(ek,min(i,j)*n+max(i,j))];c=cls[q]
            c=5 if un[q] else 0 if c<=1 else 1 if c==2 else 2 if c==3 else 3 if c==4 else 4
            X[r,c]+=km[q]/1.609;i=j;pp.append(i)
        path.append(np.array(pp))
    return X,path
lo=np.array([60/68]+[60/60]*3+[60/45]*1+[60/35]);hi=np.array([60/52,60/28,60/28,60/22,60/10,60/8])
def fit(X,y):
    A=np.c_[X,np.ones(len(X))];w=1/np.sqrt(y);return lsq_linear(A*w[:,None],y*w,bounds=(np.r_[lo,0],np.r_[hi,15])).x
sp,u=[60,58,40,36,32,27,18,12,12,12,12],20
for it in range(2):
    D,pre=run(S['San Diego'],sp,u);X,path=comp(pre,S['San Diego']);b=fit(X,ref);v=60/b[:6]
    print('mph fwy/primary/secondary/tertiary/small/unpaved',v.round(1),'fixed',b[6].round(1))
    sp=[v[0],v[0],v[1],v[2],v[3],v[4],v[4],12,12,12,12];u=v[5]
A=np.c_[X,np.ones(len(X))]
loo=np.array([A[i]@fit(np.delete(X,i,0),np.delete(ref,i)) for i in range(len(P))]);e=loo-ref
print('held out: mean abs',abs(e).mean().round(1),'median pct',np.median(abs(e)/ref).round(3),'worst',[(P[i]['id'],int(ref[i]),round(loo[i])) for i in np.argsort(-abs(e))[:12]])
res=ref-A@b;res=np.maximum(res,0)
out={}
for c,s in S.items():
    if c=='San Diego':continue
    D,pre=run(s,sp,u);X2,path=comp(pre,s);t=np.c_[X2,np.ones(len(X2))]@b+res;m=X2.sum(1)
    south=[P[i]['id'] for i,p in enumerate(path) if (xy[p][:,1]<32.72-0.0+(xy[p][:,0]+114.72)*0.0-0.08-0.0*0).any() and False]
    mex=[P[i]['id'] for i,p in enumerate(path) if (xy[p][:,1]<32.534+(xy[p][:,0]+117.12)*0.0766-0.003).any()]
    bad=[P[i]['id'] for i,p in enumerate(path) if (sh.contains_xy(base,xy[p][:,0],xy[p][:,1])).any() and m[i]>400]
    out[c]={p['id']:[int(np.ceil(x/5)*5),int(round(y))] for p,x,y in zip(P,t,m)}
    print(c,'mexico',mex,'base',bad,'over 4h',sum(v[0]>240 for v in out[c].values()),{k:out[c][k] for k in('san-elijo','jumbo-rocks','idyllwild','borrego-palm-canyon','serrano','leo-carrillo')})
ids=[p['id'] for p in P];cs=[c for c in CITY if c!='San Diego']
open('/root/where-to-camp/drives.js','w').write('''// Drives to every camp from cities other than San Diego, for the one-time setup. The San Diego drives are in places.json.
// Each camp lists [minutes, miles] in the order of the cities after San Diego. Estimates from OpenStreetMap roads (ODbL) through Overture Maps,
// with speeds fitted to the San Diego drives. Made by .github/scripts/make-drives.py, which has to run again when a camp is added.
const DRIVES = {
  cities: '''+json.dumps({c:[round(v[0],2),round(v[1],2)] for c,v in CITY.items()})+''',
  to: {
'''+',\n'.join('    '+json.dumps(i)+': '+json.dumps([out[c][i] for c in cs],separators=(',',':')) for i in ids)+'''
  },
};
''')
