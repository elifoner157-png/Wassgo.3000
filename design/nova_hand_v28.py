"""Original anatomic 3-D hand micro-particle model, sampled from a blended skin surface."""
import numpy as np, vtk, base64, sys
from scipy.interpolate import PchipInterpolator
from vtk.util.numpy_support import numpy_to_vtk, vtk_to_numpy
from pathlib import Path
# x: radial/ulnar, y: wrist toward fingertips (-), z: cupped palmar surface (+).
a=np.arange(-48.,43.,.68);b=np.arange(-82.,78.,.68);c=np.arange(-19.,38.,.68)
X,Y,Z=np.meshgrid(a,b,c,indexing='ij',sparse=True)
def smoothmin(a,b,k):
 h=np.maximum(k-np.abs(a-b),0)/k
 return np.minimum(a,b)-h*h*k*.25
# Anatomical cross sections: distal palm widens at metacarpal heads, thenar side fuller;
# wrist narrows, cross section flattened, palm cups along transverse arch.
pys=np.array([-31,-27,-18,-6,9,22,32,45,62,74])
rxx=np.array([1,14,21,21,20,16,12,11,11,1])
rzz=np.array([1,5.7,8.0,9.0,9.3,7.1,5.8,5.3,5.1,1])
xx=np.array([1,1,0,-1,-2,-1,0,1,2,3])
zz=np.array([3,2,0,0,0,-1,-2,-3,-4,-5])
rx=PchipInterpolator(pys,rxx)(np.clip(Y,pys[0],pys[-1]));rz=PchipInterpolator(pys,rzz)(np.clip(Y,pys[0],pys[-1]))
xc=PchipInterpolator(pys,xx)(np.clip(Y,pys[0],pys[-1]));zc=PchipInterpolator(pys,zz)(np.clip(Y,pys[0],pys[-1]))
# Sculpt palm arch and subtly asymmetric heel.
arch=1.7*((X-xc)/np.maximum(rx,1))**2
field=(np.sqrt(((X-xc)/rx)**2+((Z-zc-arch)/rz)**2)-1)*np.minimum(rx,rz)
field=np.maximum(field,np.maximum(-31-Y,Y-74))
def ell(center,r):
 x,y,z=center;rx,ry,rz=r
 return (np.sqrt(((X-x)/rx)**2+((Y-y)/ry)**2+((Z-z)/rz)**2)-1)*min(r)
# Thenar, hypothenar, distal palmar pads.
for pos,rad,k in [((-12,9,4),(10,19,7),3.2),((13,12,3),(8,17,6),2.6),((-12,-17,1),(7,9,6),2.2),((-1,-18,2),(7,10,5.5),2.0),((10,-17,2),(6,8,5.7),2.0)]:
 field=smoothmin(field,ell(pos,rad),k)
# Each digit has proximal, middle and distal phalanges, tapered knuckle and pad.
# Native human-like proportions: middle is longest, pinky shortest; thumb is rotated out of palm plane.
digits=[
 [(-15,-18,1,6.0,5.2),(-18,-34,3,5.2,4.6),(-19,-45,7,4.9,4.1),(-18,-56,13,4.2,3.8),(-16.5,-61,16,3.1,2.8)],
 [(-5,-22,1,6.1,5.3),(-6,-41,2.5,5.4,4.7),(-5,-55,6,4.8,4.2),(-3,-66,12,4.3,3.6),(-1,-71,15,3.0,2.8)],
 [(6,-21,1,5.9,5.2),(8,-39,3.8,5.0,4.5),(10,-51,9,4.6,4.0),(12,-61,15,4.0,3.4),(14,-64.5,18,2.9,2.7)],
 [(16,-16,0,5.0,4.6),(20,-29,3.0,4.7,4.0),(22,-38,8.5,4.1,3.5),(25,-46,14,3.6,3.0),(27,-49,17,2.6,2.3)],
 [(-13,10,2,8.3,7.0),(-24,4,5,7.5,6.3),(-30,-8,8,6.1,5.3),(-34,-19,12,5.1,4.3),(-35,-25,16,3.8,3.2)]
]
# Smooth 3-D sweeping digit: evaluate local elliptical capsules in min-distance coordinates.
for d in digits:
 q=np.array(d,float);u=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q[:,:3],axis=0),axis=1))];curve=PchipInterpolator(u,q,axis=0)
 # closely spaced oriented ellipsoids yield uninterrupted knuckle skin
 local=np.full((len(a),len(b),len(c)),100.,np.float32)
 for t in np.arange(0,u[-1]+.65,.9):
  t=min(t,u[-1]);px,py,pz,rr,rz=curve(t);T=curve.derivative()(t)[:3];T=T/np.linalg.norm(T)
  N=np.cross(T,[0,0,1.]);N=N/np.linalg.norm(N);B=np.cross(N,T)
  U=(X-px)*N[0]+(Y-py)*N[1]+(Z-pz)*N[2]
  V=(X-px)*B[0]+(Y-py)*B[1]+(Z-pz)*B[2]
  L=(X-px)*T[0]+(Y-py)*T[1]+(Z-pz)*T[2]
  E=(np.sqrt((U/rr)**2+(V/rz)**2+(L/(max(2.5,rr*.90)))**2)-1)*min(rr,rz)
  local=np.minimum(local,E)
 field=smoothmin(field,local,2.1)
# Surface extraction and normals.
im=vtk.vtkImageData();im.SetDimensions(len(a),len(b),len(c));im.SetOrigin(a[0],b[0],c[0]);im.SetSpacing(.68,.68,.68)
im.GetPointData().SetScalars(numpy_to_vtk(np.asarray(field,dtype=np.float32).ravel(order='F'),deep=True))
fe=vtk.vtkFlyingEdges3D();fe.SetInputData(im);fe.SetValue(0,0);fe.ComputeNormalsOff();fe.Update()
smooth=vtk.vtkWindowedSincPolyDataFilter();smooth.SetInputConnection(fe.GetOutputPort());smooth.SetNumberOfIterations(12);smooth.SetPassBand(.14);smooth.NormalizeCoordinatesOn();smooth.Update()
norm=vtk.vtkPolyDataNormals();norm.SetInputConnection(smooth.GetOutputPort());norm.SplittingOff();norm.ConsistencyOn();norm.AutoOrientNormalsOn();norm.Update()
poly=norm.GetOutput();v=vtk_to_numpy(poly.GetPoints().GetData());n=vtk_to_numpy(poly.GetPointData().GetNormals());f=vtk_to_numpy(poly.GetPolys().GetConnectivityArray()).reshape(-1,3)
area=np.linalg.norm(np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]),axis=1)/2
rng=np.random.default_rng(3028);N=7000
i=rng.choice(len(f),size=N,p=area/area.sum());u=rng.random((N,2));u=np.where(u.sum(1,keepdims=True)>1,1-u,u)
w=np.c_[1-u.sum(1),u];P=(v[f[i]]*w[:,:,None]).sum(1);Q=(n[f[i]]*w[:,:,None]).sum(1);Q/=np.linalg.norm(Q,axis=1,keepdims=True)
# Normals and original anatomical mesh points, 8-bit packed in physical coordinates.
packed=np.c_[np.round(P*np.array([2,1.5,3])+128),np.round(Q*125+128)].clip(0,255).astype(np.uint8)
# Surface only; no silhouette, no flat paths, original authored model.
out=Path(sys.argv[1] if len(sys.argv)>1 else 'hand-points.b64');out.write_text(base64.b64encode(packed.tobytes()).decode())
print('Mesh',len(v),'vertices',len(f),'triangles; surface particles',N,'bbox',P.min(0),P.max(0))
