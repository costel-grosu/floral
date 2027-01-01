// Render-only depth. These functions never modify layout events or collision data.
import {stemWidths} from './strokes.js';
import {updateGeometryBounds} from './geometry.js';
export function reliefProfile(mode='flat',amount=1,flatScale=1) {
  const raised=mode!=='flat',height=Math.max(.4,Math.min(2,amount));
  return {mode,raised,height,flatScale,base:raised?(mode==='floating'?3.5:.65)*height:.25*flatScale,
    thickness:raised?.20*height:0,bevelSize:raised?.045*height:0,
    bevelThickness:raised?.035*height:0,outlineGap:raised?.018*height:.012*flatScale,
    layerStep:raised?.004*height:.04*flatScale,maxEdge:0};
}

export function motifProfile(motif,profile) {
  if(motif.kind!=='flower'&&!motif.layered)return profile;
  const manyPetals=!!motif.layered||motif.variant?.endsWith('-botanical')||['field-poppy','poppy-bud','wheat-ear','field-cornflower','pale-cornflower','lily','harebell','chrysanthemum','lotus','rose','starflower','microfloret','seedcluster','hydrangea-floret','hydrangea-head','buddleia-spike','swallowtail','striped-tulip','fringed-poppy'].includes(motif.variant);
  const layerStep=profile.raised?.12*profile.height:profile.layerStep;
  // Whorls share a level. Petals within a whorl occupy disjoint angular sectors;
  // thickness and bevels fit between whorls rather than climbing around a ring.
  return {...profile,layerStep,thickness:profile.raised?layerStep*.4:0,
    bevelSize:profile.raised?(manyPetals?Math.min(.004*profile.height,motif.radius*.001):Math.min(profile.bevelSize,layerStep*.4)):0,
    bevelThickness:profile.raised?layerStep*.12:0,
    outlineGap:profile.raised?layerStep*.2:profile.outlineGap,
    maxEdge:profile.raised?motif.radius*.10:0};
}

export function motifSurface(motif,profile,layer=0) {
  const level=layer+(Number.isFinite(motif.layerOffset)?Math.max(0,motif.layerOffset):0);
  if(!profile.raised)return ()=>.29*profile.flatScale+level*profile.layerStep;
  const {base,height,thickness}=profile,c=motif.center,r=motif.radius||1;
  if(motif.kind==='flower')return (x,y)=>base+.20*height+level*profile.layerStep+
    height*(.12+.48*Math.max(0,1-((x-c.x)**2+(y-c.y)**2)/(r*r)));
  if(motif.base&&motif.tip){
    const dx=motif.tip.x-motif.base.x,dy=motif.tip.y-motif.base.y,len2=dx*dx+dy*dy||1;
    return (x,y)=>{const t=Math.max(0,Math.min(1,((x-motif.base.x)*dx+(y-motif.base.y)*dy)/len2));
      return base+thickness+level*profile.layerStep+height*(.7*Math.sin(t*Math.PI)+.3*t);};
  }
  return (x,y)=>base+thickness+level*profile.layerStep+height*.4*Math.max(0,1-((x-c.x)**2+(y-c.y)**2)/(r*r));
}

export function refineSurface(THREE,geometry,maxEdge) {
  if(!maxEdge)return geometry;
  if(geometry.userData.maxPlanarEdge&&geometry.userData.maxPlanarEdge<=maxEdge)return geometry;
  const positions=[],uvs=[],position=geometry.attributes.position,uv=geometry.attributes.uv,index=geometry.index;
  const vertex=i=>[position.getX(i),position.getY(i),position.getZ(i),uv?uv.getX(i):0,uv?uv.getY(i):0];
  const length2=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2,limit2=maxEdge*maxEdge;
  const split=(a,b,c)=>{
    const ab=length2(a,b),bc=length2(b,c),ca=length2(c,a);
    if(Math.max(ab,bc,ca)<=limit2){for(const p of [a,b,c]){positions.push(p[0],p[1],p[2]);uvs.push(p[3],p[4]);}return;}
    // Bisect only the longest edge, so shared edges receive the same samples.
    if(bc>ab&&bc>=ca){split(b,c,a);return;}
    if(ca>ab&&ca>bc){split(c,a,b);return;}
    const mid=a.map((v,i)=>(v+b[i])*.5);split(a,mid,c);split(mid,b,c);
  };
  for(let i=0,n=index?index.count:position.count;i<n;i+=3){
    split(vertex(index?index.getX(i):i),vertex(index?index.getX(i+1):i+1),vertex(index?index.getX(i+2):i+2));
  }
  const refined=new THREE.BufferGeometry();
  refined.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  refined.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  refined.userData.maxPlanarEdge=maxEdge;
  geometry.dispose();return refined;
}

export function motifMeshGeometry(THREE,points,profile,surface) {
  const shape=new THREE.Shape(points.map(p=>new THREE.Vector2(p.x,p.y)));
  let geometry=profile.raised?new THREE.ExtrudeGeometry(shape,{depth:profile.thickness,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:profile.bevelSize,bevelThickness:profile.bevelThickness,curveSegments:8}):new THREE.ShapeGeometry(shape);
  // Deforming coarse, differently triangulated caps made stacked petals cross.
  // Sample the common dome closely enough that each solid stays in its layer.
  geometry=refineSurface(THREE,geometry,profile.maxEdge);
  const positions=geometry.attributes.position;
  for(let i=0;i<positions.count;i++)positions.setZ(i,positions.getZ(i)+surface(positions.getX(i),positions.getY(i))-(profile.raised?profile.thickness:0));
  geometry.computeVertexNormals();return updateGeometryBounds(THREE,geometry);
}

export function stemMeshGeometry(THREE,path,width,profile,tipWidth=width*.045) {
  const points=path.map(p=>new THREE.Vector3(p.x,p.y,profile.base));
  const curve=new THREE.CatmullRomCurve3(points,false,'centripetal');
  const segments=Math.max(8,Math.min(180,path.length)),sides=8;
  const geometry=new THREE.TubeGeometry(curve,segments,1,sides,false),positions=geometry.attributes.position;
  const centers=Array.from({length:segments+1},(_,i)=>curve.getPointAt(i/segments)),widths=stemWidths(centers,width,tipWidth);
  for(let i=0;i<=segments;i++)for(let j=0;j<=sides;j++){
    const index=i*(sides+1)+j,c=centers[i],radius=widths[i]*.5;
    positions.setXYZ(index,c.x+(positions.getX(index)-c.x)*radius,c.y+(positions.getY(index)-c.y)*radius,c.z+(positions.getZ(index)-c.z)*radius);
  }
  geometry.computeVertexNormals();return updateGeometryBounds(THREE,geometry);
}
