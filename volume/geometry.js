// Mesh construction is separate from the growth data and may run headlessly.
import {V,add,sub,mul,dot,unit,cross,basis} from './math.js';
export const PALETTES={
  dusk:{name:'Ivory & ember',background:'#e7e9e2',stem:'#4a6755',leaf:'#465e5a',leafLight:'#77917a',flowers:['#d3cebe','#ac4625','#e7b292'],center:'#a47e2a',ceramic:'#ded7c2'},
  meadow:{name:'Lilac meadow',background:'#e8ebe4',stem:'#526d45',leaf:'#6f8757',leafLight:'#acbb7d',flowers:['#b68dbb','#e8d8e6','#f0e8cb'],center:'#bd8c3c',ceramic:'#e4ddc9'},
  hydrangea:{name:'Blue & violet',background:'#e4e9e8',stem:'#436a62',leaf:'#4b7869',leafLight:'#7c9b73',flowers:['#776ce9','#729fc5','#9692f3'],center:'#8dae75',ceramic:'#d5dbd2'},
  'photo-hydrangea':{name:'Hydrangea garden',background:'#101c24',stem:'#6c9846',leaf:'#6c9846',leafLight:'#a1c8e4',flowers:['#776ce9','#1394ba','#9692f3'],center:'#6c9846'},
  'photo-meadow':{name:'Butterfly meadow',background:'#f0e8cb',stem:'#324226',leaf:'#acbb7d',leafLight:'#f0e8cb',flowers:['#955496','#816291','#f0e8cb'],center:'#a25811'},
  'photo-flemish':{name:'Flemish bouquet',background:'#1c1014',stem:'#465e5a',leaf:'#465e5a',leafLight:'#acb678',flowers:['#d3cebe','#ac4625','#3f2218'],center:'#a47e2a'}
};
const paletteEntries=colors=>[['stem',colors.stem],['leaf',colors.leaf],['leafLight',colors.leafLight],['center',colors.center],...colors.flowers.map((color,i)=>[`flower${i}`,color])];
const flowerFrame=flower=>flower.frame||basis(flower.axis);
const point=(center,basis,x,y,z)=>add(center,add(mul(basis.x,x),add(mul(basis.y,y),mul(basis.z,z))));

function solidSurface(THREE,uCount,vCount,sample,offset){
  const positions=[],indices=[],sideSize=(uCount+1)*(vCount+1);
  for(let side=0;side<2;side++)for(let i=0;i<=uCount;i++)for(let j=0;j<=vCount;j++){
    const p=sample(i/uCount,j/vCount*2-1);positions.push(p.x-offset.x*side,p.y-offset.y*side,p.z-offset.z*side);
  }
  const quad=(a,b,c,d,flip=false)=>indices.push(...(flip?[a,c,b,a,d,c]:[a,b,c,a,c,d]));
  for(let i=0;i<uCount;i++)for(let j=0;j<vCount;j++){
    const a=i*(vCount+1)+j,b=a+vCount+1;quad(a,b,b+1,a+1);quad(a+sideSize,b+sideSize,b+1+sideSize,a+1+sideSize,true);
  }
  for(let i=0;i<uCount;i++)for(const j of [0,vCount]){const a=i*(vCount+1)+j,b=a+vCount+1;quad(a,a+sideSize,b+sideSize,b,j===0);}
  for(let j=0;j<vCount;j++)for(const i of [0,uCount]){const a=i*(vCount+1)+j;quad(a,a+1,a+1+sideSize,a+sideSize,i===uCount);}
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('underside',new THREE.Float32BufferAttribute(Array.from({length:sideSize*2},(_,i)=>i>=sideSize?1:0),1));geometry.setIndex(indices);return geometry;
}
class Batches{
  constructor(THREE){this.THREE=THREE;this.groups=new Map();}
  add(geometry,color,matrix=null,role=color){
    let group=this.groups.get(role);if(!group)this.groups.set(role,group={color,positions:[],indices:[],colors:[],sides:[]});
    const p=geometry.attributes.position,index=geometry.index,offset=group.positions.length/3,vertex=new this.THREE.Vector3(),upper=new this.THREE.Color(color),srgb=upper.clone().convertLinearToSRGB(),lower=new this.THREE.Color().setRGB(1-srgb.r,1-srgb.g,1-srgb.b).convertSRGBToLinear();
    for(let i=0;i<p.count;i++){vertex.fromBufferAttribute(p,i);if(matrix)vertex.applyMatrix4(matrix);group.positions.push(vertex.x,vertex.y,vertex.z);const underside=geometry.attributes.underside?.getX(i)||0,c=underside?lower:upper;group.colors.push(c.r,c.g,c.b);group.sides.push(underside);}
    for(let i=0;i<(index?.count||p.count);i++)group.indices.push((index?index.getX(i):i)+offset);geometry.dispose();
  }
  finish(){const THREE=this.THREE,group=new THREE.Group();for(const [role,data] of this.groups){
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(data.positions,3));geometry.setAttribute('color',new THREE.Float32BufferAttribute(data.colors,3));geometry.setAttribute('underside',new THREE.Float32BufferAttribute(data.sides,1));geometry.setIndex(data.indices);geometry.computeVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere();
    const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.74,metalness:.015,side:THREE.DoubleSide}));mesh.userData.upperColor=data.color;mesh.userData.colorRole=role;mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);
  }return group;}
}
function tube(THREE,path,width,tip=.12){
  const positions=[],indices=[],sides=6;let previous=null;
  for(let i=0;i<path.length;i++){
    const tangent=unit(sub(path[Math.min(path.length-1,i+1)],path[Math.max(0,i-1)]));
    const normal=previous?unit(sub(previous,mul(tangent,dot(previous,tangent)))):unit(cross(tangent,Math.abs(tangent.y)>.9?V(1,0,0):V(0,1,0))),binormal=unit(cross(tangent,normal));previous=normal;
    const r=width*(tip+(1-tip)*(1-i/(path.length-1))**.65);
    for(let j=0;j<=sides;j++){const a=j*Math.PI*2/sides,p=add(path[i],add(mul(normal,Math.cos(a)*r),mul(binormal,Math.sin(a)*r)));positions.push(p.x,p.y,p.z);}
    if(i)for(let j=0;j<sides;j++){const a=(i-1)*(sides+1)+j,b=a+sides+1;indices.push(a,b,b+1,a,b+1,a+1);}
  }
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setIndex(indices);return geometry;
}
function bellPoint(flower,basis,u,a,side=0){
  const r=flower.radius,nouveau=flower.style==='nouveau',lobes=nouveau?6:5+flower.detail,profile=nouveau?.14+.62*Math.sin(Math.PI*u/2)**1.6+.12*u**8:.17+.59*u**.72,reach=r*(profile*(1+.07*flower.detail/3*Math.cos(lobes*a)*u)-side*.035),height=r*(.04+(nouveau?.90:1.05)*u+.08*Math.sin(lobes*a)*u**4);return point(flower.position,basis,Math.cos(a)*reach,height,Math.sin(a)*reach);
}
function bell(THREE,flower){
  const positions=[],indices=[],basis=flowerFrame(flower),r=flower.radius,c=flower.position,rows=flower.tier==='fine'?8:10,columns=flower.tier==='fine'?10:20,sideSize=(rows+1)*(columns+1),lobes=5+flower.detail;
  for(let side=0;side<2;side++)for(let i=0;i<=rows;i++)for(let j=0;j<=columns;j++){
    const u=i/rows,a=j*Math.PI*2/columns,p=bellPoint(flower,basis,u,a,side);positions.push(p.x,p.y,p.z);
  }
  for(let side=0;side<2;side++)for(let i=0;i<rows;i++)for(let j=0;j<columns;j++){const a=side*sideSize+i*(columns+1)+j,b=a+columns+1;indices.push(...(side?[a,b+1,b,a,a+1,b+1]:[a,b,b+1,a,b+1,a+1]));}
  for(const i of [0,rows])for(let j=0;j<columns;j++){const a=i*(columns+1)+j;indices.push(a,a+1,a+1+sideSize,a,a+1+sideSize,a+sideSize);}
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('underside',new THREE.Float32BufferAttribute(Array.from({length:sideSize*2},(_,i)=>i>=sideSize?1:0),1));geometry.setIndex(indices);return geometry;
}
function butterfly(THREE,flower,batches,colors){
  const c=flower.position,b=flowerFrame(flower),r=flower.radius;
  for(const sign of [-1,1])for(const rear of [false,true]){
    const sample=(u,v)=>{const x=sign*r*(.06+(rear?.54:.72)*u),z=r*((rear?-.22:.17)+(rear?-.24:.34)*u+(rear?.24:.35)*Math.sin(Math.PI*u)**.65*v),y=r*(.08*u+.25*u*u);return point(c,b,x,y,z);};
    batches.add(solidSurface(THREE,10,6,sample,mul(b.y,r*.018)),colors.flowers[2],null,'flower2');
    for(const u of [.34,.58,.80]){const band=Array.from({length:11},(_,i)=>add(sample(u,-.86+i/10*1.72),mul(b.y,r*.012)));batches.add(tube(THREE,band,r*.020,.55),colors.stem,null,'stem');}
  }
  batches.add(tube(THREE,[point(c,b,0,0,-r*.45),point(c,b,0,.01,r*.35)],r*.055,.65),colors.stem,null,'stem');
  for(const sign of [-1,1])batches.add(tube(THREE,[point(c,b,0,.01,r*.32),point(c,b,sign*r*.08,r*.03,r*.52),point(c,b,sign*r*.15,r*.04,r*.58)],r*.012,.4),colors.stem,null,'stem');
}
export function buildPlant(THREE,study,paletteKey='dusk'){
  const colors=PALETTES[paletteKey]||PALETTES.dusk,batches=new Batches(THREE);
  for(const branch of study.branches)batches.add(tube(THREE,branch.path,branch.width,branch.tipRatio??(branch.depth===0?.55:.10)),colors.stem,null,'stem');
  for(const leaf of study.leaves){
    const axis=leaf.direction,normal=leaf.normal,side=unit(cross(axis,normal)),len=leaf.length;
    const surface=(u,v)=>{
      if(leaf.form==='fan')return add(leaf.base,add(mul(axis,len*u*(.86+.14*Math.cos(v*Math.PI*3))),add(mul(side,len*leaf.width*Math.sin(Math.PI*u/2)*v),mul(normal,len*(.08*Math.sin(Math.PI*u)+.09*u*u+.14*v*v*u)))));
      if(leaf.form==='heart')return add(leaf.base,add(mul(axis,len*(u-.16*Math.sin(Math.PI*u)*Math.abs(v))),add(mul(side,len*leaf.width*Math.sin(Math.PI*u)**.65*(1.15-.4*u)*v),mul(normal,len*(.12*Math.sin(Math.PI*u)+.08*v*v*Math.sin(Math.PI*u))))));
      if(leaf.form==='poppy')return add(leaf.base,add(mul(axis,len*u),add(mul(side,len*leaf.width*Math.sin(Math.PI*u)*(.48+.52*Math.cos(3*Math.PI*u)**2)*v),mul(normal,len*(.12*Math.sin(Math.PI*u)+.09*u*u)))));
      if(leaf.form==='strap')return add(leaf.base,add(mul(axis,len*u),add(mul(side,len*leaf.width*Math.sin(Math.PI*u)**.65*(1+.12*Math.sin(4*Math.PI*u))*v),mul(normal,len*(.14*Math.sin(Math.PI*u)+.22*u*u+.06*v*v)))));
      return add(leaf.base,add(mul(axis,len*u),add(mul(side,len*leaf.width*Math.sin(Math.PI*u)**(leaf.round?.62:1)*(leaf.lobes?.86+.14*Math.cos(u*Math.PI*leaf.lobes*2):1)*v),mul(normal,len*(.14*Math.sin(Math.PI*u)+(leaf.form==='lance'?.24*u**3:.06*u*u)+.11*v*v*Math.sin(Math.PI*u))))));
    };
    batches.add(solidSurface(THREE,leaf.tier==='fine'?8:14,leaf.form==='fan'?6:leaf.tier==='fine'?2:4,surface,mul(normal,len*.012)),leaf.tone?colors.leafLight:colors.leaf,null,leaf.tone?'leafLight':'leaf');
    if(leaf.detail>0&&leaf.tier!=='fine'){
      const rays=leaf.form==='fan'?[-.7,-.35,0,.35,.7]:leaf.form==='strap'||leaf.form==='sword'?[-.55,0,.55]:[0],role=leaf.veinRole||(leaf.style==='nouveau'?'center':'leafLight'),ink=role.startsWith('flower')?colors.flowers[Number(role.at(-1))]:colors[role];for(const ray of rays){const vein=Array.from({length:13},(_,i)=>add(surface(.06+i/12*.88,ray),mul(normal,len*.012)));batches.add(tube(THREE,vein,len*(leaf.form==='fan'?.006:.009),.15),ink,null,role);}
      if(leaf.form==='hydrangea'||leaf.form==='poppy')for(const u of [.20,.38,.56])for(const sign of [-1,1]){const vein=Array.from({length:9},(_,i)=>add(surface(u+i/8*.18,sign*i/8*.82),mul(normal,len*.012)));batches.add(tube(THREE,vein,len*.005,.15),ink,null,role);}
    }
  }
  for(const flower of study.flowers){
    const basis=flowerFrame(flower),r=flower.radius,c=flower.position;
    if(flower.kind==='butterfly'){butterfly(THREE,flower,batches,colors);continue;}
    if(flower.kind==='bell'){
      batches.add(bell(THREE,flower),colors.flowers[flower.tone],null,`flower${flower.tone}`);if(flower.style==='nouveau'&&flower.detail>0&&flower.tier!=='fine')for(let k=0;k<6;k++){const a=k*Math.PI/3,vein=Array.from({length:12},(_,i)=>bellPoint(flower,basis,.1+i/11*.85,a));batches.add(tube(THREE,vein,r*.012,.4),colors.center,null,'center');}continue;
    }
    const iris=flower.kind==='iris',floret=flower.kind==='floret',tulip=flower.kind==='tulip',poppy=flower.kind==='poppy',nouveau=flower.style==='nouveau',whorls=iris?[[3,1,0],[3,.56,.05]]:tulip?[[3,1,0],[3,.88,.04]]:floret?Array.from({length:flower.whorls},(_,i)=>[4,1-i*.32,i*.025]):Array.from({length:flower.whorls},(_,i)=>[Math.max(5,flower.petals-i*2),1-i*.22,i*.13]);
    for(const [count,scale,lift] of whorls)for(let i=0;i<count;i++){
      const angle=flower.roll+i*Math.PI*2/count+((iris||tulip)&&lift?Math.PI/3:lift*3),radial=add(mul(basis.x,Math.cos(angle)),mul(basis.z,Math.sin(angle))),lateral=add(mul(basis.x,-Math.sin(angle)),mul(basis.z,Math.cos(angle)));
      const sample=(u,v)=>{
        const reach=r*scale*(tulip?.10+.48*Math.sin(Math.PI*u*.8):.13+.84*u),width=r*scale*(floret?.51:tulip?.40:poppy?.43:iris?(lift?.30:.43):flower.kind==='rosette'?.34:.27)*Math.sin(Math.PI*u)**(nouveau?.58:.7);
        const height=r*(tulip?lift+1.22*u:floret?lift+.12*u*u-.025*Math.sin(Math.PI*u):poppy?lift+.09*u*u+.055*Math.sin(v*Math.PI*6)*u**5:iris?(lift?lift+.85*u*u:.22*Math.sin(Math.PI*u)-.24*u*u)+.12*v*v*Math.sin(Math.PI*u):lift+(flower.kind==='rosette'?.46:.20)*u*u-.13*Math.sin(Math.PI*u)+(.10+.025*flower.detail)*v*v*Math.sin(Math.PI*u));
        return add(c,add(mul(radial,reach),add(mul(lateral,width*v),mul(basis.y,height))));
      };
      const tone=tulip?0:poppy?1:(flower.tone+(lift?(floret?1:nouveau?2:1):0))%3;batches.add(solidSurface(THREE,flower.tier==='fine'?8:12,flower.tier==='fine'?2:4,sample,mul(basis.y,r*(tulip?-.018:.018))),colors.flowers[tone],null,`flower${tone}`);
      if(tulip)for(const v of [-.30,.26]){const stripe=Array.from({length:13},(_,j)=>add(sample(.10+j/12*.82,v),mul(radial,r*.015)));batches.add(tube(THREE,stripe,r*.017,.12),colors.flowers[2],null,'flower2');}
      else if(nouveau&&!floret&&flower.detail>0&&flower.tier!=='fine'&&i%2===0){const vein=Array.from({length:13},(_,j)=>add(sample(.12+j/12*.76,0),mul(basis.y,r*.011)));batches.add(tube(THREE,vein,r*.007,.4),colors.center,null,'center');}
    }
    const core=point(c,basis,0,r*(floret?.08:.17),0),sphere=new THREE.SphereGeometry(r*(floret?.12:.21),flower.tier==='fine'||floret?8:14,flower.tier==='fine'||floret?6:10),q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(flower.axis.x,flower.axis.y,flower.axis.z));
    const matrix=new THREE.Matrix4().compose(new THREE.Vector3(core.x,core.y,core.z),q,new THREE.Vector3(1,.65,1));batches.add(sphere,poppy?colors.flowers[2]:colors.center,matrix,poppy?'flower2':'center');
    const stamens=flower.tier==='fine'||floret?0:4+flower.detail*3;
    for(let i=0;i<stamens;i++){
      const a=i*Math.PI*2/stamens,p=point(c,basis,Math.cos(a)*r*.27,r*.23,Math.sin(a)*r*.27);
      batches.add(new THREE.SphereGeometry(r*.047,7,5),colors.center,new THREE.Matrix4().makeTranslation(p.x,p.y,p.z),'center');
    }
  }
  const group=batches.finish();group.name='volumetric-plant';return group;
}
export function recolorPlant(THREE,plant,paletteKey){
  const palette=new Map(paletteEntries(PALETTES[paletteKey]||PALETTES.dusk));
  for(const mesh of plant.children){
    const color=palette.get(mesh.userData.colorRole)||mesh.userData.upperColor,upper=new THREE.Color(color),srgb=upper.clone().convertLinearToSRGB(),lower=new THREE.Color().setRGB(1-srgb.r,1-srgb.g,1-srgb.b).convertSRGBToLinear(),attribute=mesh.geometry.attributes.color,sides=mesh.geometry.attributes.underside;
    for(let i=0;i<attribute.count;i++){const c=sides.getX(i)?lower:upper;attribute.setXYZ(i,c.r,c.g,c.b);}attribute.needsUpdate=true;mesh.userData.upperColor=color;
  }
}
// CPU geometry crosses the worker boundary as transferable typed buffers.
export function packPlant(plant,palette='dusk'){
  return {palette,batches:plant.children.map(mesh=>({userData:{...mesh.userData},attributes:Object.fromEntries(Object.entries(mesh.geometry.attributes).map(([name,a])=>[name,{array:a.array,itemSize:a.itemSize,normalized:a.normalized}])),index:mesh.geometry.index.array,box:{min:mesh.geometry.boundingBox.min.toArray(),max:mesh.geometry.boundingBox.max.toArray()},sphere:{center:mesh.geometry.boundingSphere.center.toArray(),radius:mesh.geometry.boundingSphere.radius}}))};
}
export function unpackPlant(THREE,packed,palette=packed.palette){
  const group=new THREE.Group();group.name='volumetric-plant';
  for(const batch of packed.batches){const geometry=new THREE.BufferGeometry();for(const [name,a] of Object.entries(batch.attributes))geometry.setAttribute(name,new THREE.BufferAttribute(a.array,a.itemSize,a.normalized));geometry.setIndex(new THREE.BufferAttribute(batch.index,1));geometry.boundingBox=new THREE.Box3(new THREE.Vector3().fromArray(batch.box.min),new THREE.Vector3().fromArray(batch.box.max));geometry.boundingSphere=new THREE.Sphere(new THREE.Vector3().fromArray(batch.sphere.center),batch.sphere.radius);
    const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.74,metalness:.015,side:THREE.DoubleSide}));mesh.userData={...batch.userData};mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);
  }
  if(palette!==packed.palette)recolorPlant(THREE,group,palette);return group;
}
export function buildSupport(THREE,paletteKey='dusk',boundary={half:{y:44}}){
  const colors=PALETTES[paletteKey]||PALETTES.dusk,group=new THREE.Group();
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(1200,1200),new THREE.ShadowMaterial({color:0x11110f,opacity:.16,depthWrite:false}));floor.rotation.x=-Math.PI/2;floor.position.y=-boundary.half.y-3;floor.receiveShadow=true;group.add(floor);return group;
}
