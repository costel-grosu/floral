import assert from 'node:assert/strict';
import * as THREE from '../../vendor/three/build/three.module.js';
import {generateVolume,normalizeSettings,SphereHash,insideVolume,spatialFromStudy,sampleVolume,distance,length,dot,cross,basis,V,sub,unit,randomSource,TIERS,FAMILIES,LIMITS} from '../engine.js';
import {expandMotif} from '../motifs.js';
import {buildPlant,buildSupport,packPlant,unpackPlant,recolorPlant} from '../geometry.js';
import {demandLoop} from '../scheduler.js';
import {openingClearance,segmentClear} from '../structure.js';
import {ornamentPose,orientationField} from '../pose.js';

const finite=p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z);
function close(a,b,epsilon=1e-6){assert.ok(Math.abs(a-b)<epsilon,`Expected ${a} to be near ${b}`);}
function dispose(group){group.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});}
function vertices(group,visit){group.traverse(o=>{if(!o.geometry)return;const p=o.geometry.attributes.position,n=o.geometry.attributes.normal;for(let i=0;i<p.count;i++){const point=V(p.getX(i),p.getY(i),p.getZ(i));assert.ok(finite(point),'A mesh vertex must be finite');assert.ok(Number.isFinite(n.getX(i))&&Number.isFinite(n.getY(i))&&Number.isFinite(n.getZ(i)),'Mesh normals must be finite');visit?.(point,o,i);}});}
function motif(family,detail=2,variation=1,style='botanical',theme='manual'){const ornament={id:0,tier:'large',family,theme,style,position:V(2,-3,4),radius:10,axis:unit(V(.7,.5,.5)),roll:.7,detail,variation,seed:12345},data={branches:[],flowers:[],leaves:[]};expandMotif(ornament,data);return {ornament,data};}

export function runVolumeTests(){
  const results=[],test=(name,fn)=>{const start=performance.now();fn();results.push({name,ms:Math.round(performance.now()-start)});},study=generateVolume({seed:23641});

  test('Seed reproducibility and plain JSON round trips',()=>{
    assert.equal(JSON.stringify(study),JSON.stringify(generateVolume({seed:23641})));
    assert.notEqual(JSON.stringify(study.ornaments),JSON.stringify(generateVolume({seed:23642}).ornaments));
    assert.deepEqual(JSON.parse(JSON.stringify(study)),study);
  });
  test('Fine controls preserve all earlier placements and actual primitive data',()=>{
    const changed=generateVolume({seed:23641,tiers:{fine:{amount:45,detail:3,variation:100}}});
    for(const key of ['ornaments','branches','flowers','leaves'])assert.equal(JSON.stringify(study[key].filter(o=>o.tier!=='fine')),JSON.stringify(changed[key].filter(o=>o.tier!=='fine')));
    const medium=generateVolume({seed:23641,tiers:{medium:{amount:20,detail:0,variation:0}}});
    for(const key of ['ornaments','branches','flowers','leaves'])assert.equal(JSON.stringify(study[key].filter(o=>o.tier==='large')),JSON.stringify(medium[key].filter(o=>o.tier==='large')));
    assert.notEqual(JSON.stringify(study.leaves.filter(o=>o.tier==='fine')),JSON.stringify(changed.leaves.filter(o=>o.tier==='fine')));
  });
  test('Sparse sphere queries match brute force across negative cells and owner exclusions',()=>{
    const hash=new SphereHash(5),random=randomSource(1267);
    for(let i=0;i<100;i++)hash.insert(V(random()*60-30,random()*60-30,random()*60-30),.1+random()*8,{owner:i%5});
    hash.insert(V(-5,0,5),.01,{owner:1});
    for(let i=0;i<160;i++){
      const p=V(random()*70-35,random()*70-35,random()*70-35),r=random()*7,ignore=item=>item.owner===i%5;
      assert.equal(hash.collides(p,r,ignore),hash.items.some(item=>!ignore(item)&&distance(p,item.center)<r+item.radius));
      close(hash.clearance(p,8),Math.min(8,...hash.items.map(item=>distance(p,item.center)-item.radius)));
    }
    assert.ok(hash.collides(V(-5.001,0,5),.01));assert.equal(new Set(hash.neighbors(V(),100).map(item=>item.id)).size,hash.items.length);
  });
  test('All containers have contained, separated proxies distributed through eight octants and three height bands',()=>{
    for(const shape of ['ellipsoid','sphere','box','cylinder']){
      const s=generateVolume({seed:23641,shape,fill:38}),octants=new Set(),h=s.boundary.half;
      assert.ok(s.ornaments.length>40);assert.equal(new Set(s.ornaments.map(o=>o.family)).size,5);
      for(const o of s.ornaments){assert.ok(insideVolume(o.position,s.boundary,o.radius),'Proxy is contained');close(length(o.axis),1);octants.add(`${o.position.x>=0},${o.position.y>=0},${o.position.z>=0}`);}
      assert.equal(octants.size,8);for(const band of [-1,0,1])assert.ok(s.ornaments.some(o=>band===0?Math.abs(o.position.y)<h.y*.2:Math.sign(o.position.y)===band&&Math.abs(o.position.y)>h.y*.5));
      for(let i=0;i<s.ornaments.length;i++)for(let j=i+1;j<s.ornaments.length;j++){const a=s.ornaments[i],b=s.ornaments[j];assert.ok(distance(a.position,b.position)+1e-7>=a.radius+b.radius);}
      for(const branch of s.branches){for(const p of branch.path)assert.ok(finite(p)&&insideVolume(p,s.boundary));if(branch.parent>=0){assert.ok(branch.parent<branch.id);assert.ok(s.branches[branch.parent].path.some(p=>distance(p,branch.path[0])<1e-7),'Local branches join their parent');}}
      assert.equal(s.branches.filter(b=>b.parent<0).length,1,'All growth belongs to one rooted framework');
      assert.ok(s.branches.filter(b=>b.role==='framework').length>=5);for(const o of s.ornaments){const attachment=s.branches[o.attachmentBranch];assert.equal(attachment.role,'attachment');assert.equal(attachment.parent,o.parentBranch);assert.ok(s.branches.some(b=>b.ornament===o.id&&b.role==='detail'&&b.parent===attachment.id));if(o.tier==='large')assert.equal(s.branches[o.parentBranch].tier,'framework');if(o.tier==='medium')assert.equal(s.branches[o.parentBranch].tier,'large');if(o.tier==='fine')assert.equal(s.branches[o.parentBranch].tier,'medium');}
    }
  });
  test('Proxy coverage agrees with uniform spatial sampling and higher fill is visibly denser',()=>{
    const hash=new SphereHash(),random=randomSource(35712);for(const o of study.ornaments)hash.insert(o.position,o.radius);let inside=0,usable=0;const samples=6000;
    for(let i=0;i<samples;i++){const p=sampleVolume(random,study.boundary);if(openingClearance(p,study.openings)<0)continue;usable++;if(hash.collides(p,0))inside++;}
    assert.ok(Math.abs(inside/usable-study.stats.proxyCoverage)<.03,'Reported ornament reservation agrees with usable-space sampling');
    close(study.stats.proxyCoverage,study.ornaments.reduce((sum,o)=>sum+4/3*Math.PI*o.radius**3,0)/study.stats.usableVolume);
    const moderate=generateVolume({shape:'box',fill:22}),dense=generateVolume({shape:'box',fill:60});
    assert.ok(dense.ornaments.length>moderate.ornaments.length*1.2);assert.ok(dense.stats.proxyCoverage>moderate.stats.proxyCoverage+.07);
    assert.ok(dense.stats.proxyCoverage<dense.stats.targetCoverage);assert.ok(TIERS.some(t=>dense.stats.tiers[t].stop.includes('limit')),'Packing shortfall has an explicit reason');
  });
  test('Zero settings, disabled families, setting limits and bounded work remain valid',()=>{
    for(const options of [{fill:0},{families:Object.fromEntries(FAMILIES.map(f=>[f,false]))},{tiers:Object.fromEntries(TIERS.map(t=>[t,{amount:0}]))}]){const empty=generateVolume(options);assert.equal(empty.ornaments.length,0);assert.equal(empty.branches.length,0);assert.equal(empty.stats.proxyCoverage,0);assert.equal(empty.stats.attempts,0);const mesh=buildPlant(THREE,empty);assert.equal(mesh.children.length,0);dispose(mesh);}
    const onlyFern=generateVolume({fill:18,families:Object.fromEntries(FAMILIES.map(f=>[f,f==='fern']))});assert.ok(onlyFern.ornaments.every(o=>o.family==='fern'));assert.equal(onlyFern.flowers.length,0);assert.ok(onlyFern.leaves.length>0);
    const maximum=generateVolume({size:48,fill:65,tiers:Object.fromEntries(TIERS.map(t=>[t,{detail:3,variation:100}]))});
    for(const tier of TIERS){assert.ok(maximum.stats.tiers[tier].accepted<=LIMITS.counts[tier]);assert.ok(maximum.stats.tiers[tier].attempts<=LIMITS.attempts[tier]);}
    assert.ok(maximum.ornaments.every(o=>insideVolume(o.position,maximum.boundary,o.radius)));
    const normalized=normalizeSettings({fill:-10,size:100,tiers:{large:{amount:200,detail:-1,variation:200}}});assert.equal(normalized.fill,0);assert.equal(normalized.size,48);assert.deepEqual(normalized.tiers.large,{amount:100,detail:0,variation:100});
  });
  test('Variation stays bounded around authored poses instead of spinning or flipping plants',()=>{
    const ordered=generateVolume({fill:18,tiers:Object.fromEntries(TIERS.map(t=>[t,{variation:0}]))}),varied=generateVolume({fill:18,tiers:Object.fromEntries(TIERS.map(t=>[t,{variation:100}]))});
    assert.ok(ordered.ornaments.every(o=>o.axis.y>.2&&Math.abs(o.roll)<1e-8));assert.ok(varied.ornaments.some(o=>Math.abs(o.roll)>.01));assert.ok(varied.ornaments.every(o=>o.axis.y>.15&&o.axis.z>-.5));assert.ok(new Set(varied.ornaments.map(o=>o.radius.toFixed(5))).size>10);
  });
  test('Capsule queries catch crossings halfway along long stem segments',()=>{
    const hash=new SphereHash();hash.insertSegment(V(-20,0,0),V(20,0,0),.3,{kind:'stem',owner:7});assert.ok(hash.collides(V(3,0,.2),.05));assert.ok(hash.collidesSegment(V(3,-10,0),V(3,10,0),.05));assert.ok(!hash.collidesSegment(V(3,-10,1),V(3,10,1),.05));assert.ok(!hash.collidesSegment(V(3,-10,0),V(3,10,0),.05,item=>item.owner===7));close(hash.clearance(V(3,0,2),8),1.7);
  });
  test('Photo-derived themes change guide architecture, retain clearances, and use stable compositional frames',()=>{
    const frameworks=[];
    for(const theme of ['hydrangea','meadow','flemish']){
      const s=generateVolume({theme,fill:22,tiers:{fine:{amount:45}}});assert.ok(s.ornaments.length>10);frameworks.push(JSON.stringify(s.branches.filter(b=>b.role==='framework').map(b=>b.path)));
      for(const o of s.ornaments){const f=o.frame;for(const axis of [f.x,f.y,f.z])close(length(axis),1);close(dot(f.x,f.y),0);close(dot(f.y,f.z),0);close(dot(f.x,f.z),0);close(dot(cross(f.x,f.y),f.z),1);assert.ok(o.axis.y>.15);assert.ok(Math.abs(o.roll)<=.281);if(o.pose==='upright-cup')assert.ok(o.axis.y>.90);if(o.pose==='outward-head')assert.ok(o.axis.y>.65);assert.ok(dot(o.axis,o.facing)>0,'The selected radial field has no shared hero-facing bias');assert.ok(dot(o.axis,o.attachmentTangent)>.65,'Plant axes continue their curved attachment shoot');assert.ok(openingClearance(o.position,s.openings)>=o.radius);}
    }
    assert.equal(new Set(frameworks).size,3);
    let previous;for(let i=0;i<=80;i++){const t=i/80,a=unit(V(.48*t,1-t+.30*t,t)),b=unit(V(a.x+1e-6,a.y-1e-6,a.z)),frame=basis(a);assert.ok(dot(frame.x,basis(b).x)>.99999);assert.ok(dot(frame.z,basis(b).z)>.99999);if(previous){assert.ok(dot(previous.x,frame.x)>.99);assert.ok(dot(previous.z,frame.z)>.99);}previous=frame;}
    for(const theme of ['hydrangea','meadow','flemish'])for(const family of ['rosette','daisy','bells','spray'])for(const detail of [0,3]){
      const {ornament,data}=motif(family,detail,1,'nouveau',theme),mesh=buildPlant(THREE,data,`photo-${theme}`);try{vertices(mesh,p=>assert.ok(distance(p,ornament.position)<=ornament.radius+1e-4,`${theme} ${family} exceeds proxy`));assert.ok(mesh.children.length<=7);}finally{dispose(mesh);}
    }
  });
  test('Upright, opposed-sector and radial fields give coherent world-space poses and inherited flower frames',()=>{
    const source={branch:{path:[V(0,-1,0),V(),V(0,1,0)]},index:1},settings=normalizeSettings({theme:'flemish',tiers:Object.fromEntries(TIERS.map(t=>[t,{variation:0}]))}),pose=(mode,p,family='rosette',extra={})=>ornamentPose({...settings,...extra,orientation:mode},'large',family,p,source,()=>.5),rotate=(p,a)=>V(p.x*Math.cos(a)+p.z*Math.sin(a),p.y,-p.x*Math.sin(a)+p.z*Math.cos(a)),near=(a,b)=>close(distance(a,b),0);
    for(const mode of ['upright','twofold','radial'])for(const p of [V(20,3,7),V(-20,3,-7),V(0,0,0),V(0,25,0),V(0,-25,0),V(1e-12,8,-1e-12)]){
      const o=pose(mode,p),f=o.frame;for(const axis of [f.x,f.y,f.z]){assert.ok(finite(axis));close(length(axis),1);}close(dot(f.x,f.y),0);close(dot(f.x,f.z),0);near(cross(f.x,f.y),f.z);assert.equal(o.roll,0);
      if(mode==='upright'||Math.hypot(p.x,p.z)<1e-9)near(o.axis,V(0,1,0));
      else if(mode==='twofold'){close(o.axis.z,0);assert.equal(Math.sign(o.axis.x),Math.sign(p.x));}
      else {close(o.axis.x*p.z-o.axis.z*p.x,0);assert.ok(dot(o.axis,V(p.x,0,p.z))>0);}
    }
    assert.deepEqual(orientationField({...settings,orientation:'radial'},V(0,28,0)).bearing,V(0,0,1));assert.deepEqual(orientationField({...settings,orientation:'twofold'},V(0,4,8)).bearing,V(1,0,0));near(pose('twofold',V(0,4,8)).axis,V(0,1,0));
    for(const mode of ['twofold','radial'])for(const y of [-28,0,28])for(const x of [-1e-7,0,1e-7])for(const z of [-1e-7,0,1e-7]){const calm=pose(mode,V(x,y,z),'rosette',{tiers:{large:{variation:100}}});near(calm.frame.x,V(1,0,0));near(calm.frame.y,V(0,1,0));near(calm.frame.z,V(0,0,1));}
    for(const mode of ['twofold','radial']){const inner=settings.size*.025,a=pose(mode,V(inner-1e-6,5,0)),b=pose(mode,V(inner+1e-6,5,0));assert.ok(dot(a.frame.x,b.frame.x)>.999999);assert.ok(dot(a.frame.z,b.frame.z)>.999999);}
    const p=V(20,3,7);for(const mode of ['twofold','radial'])for(const angle of mode==='twofold'?[Math.PI]:[Math.PI/2,Math.PI]){
      const a=pose(mode,p),b=pose(mode,rotate(p,angle));near(b.axis,rotate(a.axis,angle));for(const key of ['x','y','z'])near(b.frame[key],rotate(a.frame[key],angle));
      const data=[];for(const [i,o] of [a,b].entries()){const out={branches:[],flowers:[],leaves:[]};expandMotif({...o,id:0,tier:'large',family:'rosette',theme:'meadow',style:'nouveau',detail:2,variation:0,seed:123,position:i?rotate(p,angle):p,radius:8},out);data.push(out);}
      for(let i=0;i<data[0].leaves.length;i++){near(data[1].leaves[i].base,rotate(data[0].leaves[i].base,angle));near(data[1].leaves[i].normal,rotate(data[0].leaves[i].normal,angle));}
      for(const key of ['x','y','z'])near(data[1].flowers[0].frame[key],rotate(data[0].flowers[0].frame[key],angle));
      const meshes=data.map(d=>buildPlant(THREE,{branches:[],leaves:[],flowers:d.flowers},'photo-meadow'));try{const wings=meshes.map(g=>g.children.find(m=>m.userData.colorRole==='flower2').geometry.attributes.position);assert.equal(wings[0].count,wings[1].count);for(let i=0;i<wings[0].count;i++){const a=rotate(V(wings[0].getX(i),wings[0].getY(i),wings[0].getZ(i)),angle),b=V(wings[1].getX(i),wings[1].getY(i),wings[1].getZ(i));assert.ok(distance(a,b)<1e-5,'Asymmetric wings inherit the chosen field');}}finally{meshes.forEach(dispose);}
    }
    // Crossing atan2's ±pi seam must not introduce a frame flip.
    const left=pose('radial',V(-1e-7,4,-18)),right=pose('radial',V(1e-7,4,-18));assert.ok(dot(left.frame.x,right.frame.x)>.99999);assert.ok(dot(left.frame.z,right.frame.z)>.99999);
    for(const mode of ['upright','twofold','radial']){const s=generateVolume({theme:'flemish',orientation:mode,fill:18,tiers:{fine:{amount:25}}});assert.equal(s.settings.orientation,mode);assert.equal(JSON.stringify(generateVolume(JSON.parse(JSON.stringify(s.settings)))),JSON.stringify(s));assert.equal(s.branches.filter(b=>b.parent<0).length,1);const earlier=generateVolume({...s.settings,tiers:{...s.settings.tiers,fine:{amount:50,detail:3,variation:90}}});for(const key of ['branches','flowers','leaves','ornaments'])assert.equal(JSON.stringify(s[key].filter(o=>o.tier!=='fine')),JSON.stringify(earlier[key].filter(o=>o.tier!=='fine')));}
  });
  test('Authored trunks fit small containers with the widest legal central opening',()=>{
    const tiers={large:{amount:100,detail:2,variation:25},medium:{amount:75,detail:1,variation:35},fine:{amount:45,detail:1,variation:45}};
    for(const theme of ['hydrangea','meadow','flemish'])for(const shape of ['ellipsoid','sphere','box','cylinder']){
      const s=generateVolume({theme,shape,size:28,space:'central',opening:28,fill:26,tiers});
      assert.equal(s.branches.filter(b=>b.parent<0).length,1,`${theme} / ${shape} keeps its rooted framework`);
      assert.ok(s.stats.frameworkBranches>1&&s.ornaments.length>0,`${theme} / ${shape} supports attached growth`);
      for(const b of s.branches.filter(b=>b.role!=='detail'))for(let i=0;i<b.path.length;i++){
        assert.ok(insideVolume(b.path[i],s.boundary,b.width));
        if(i)assert.ok(segmentClear(b.path[i-1],b.path[i],s.openings,b.width));
      }
      for(const o of s.ornaments){assert.ok(insideVolume(o.position,s.boundary,o.radius));assert.ok(openingClearance(o.position,s.openings)>=o.radius);}
      if(theme==='meadow'&&shape==='ellipsoid'){
        const mesh=buildPlant(THREE,s,'photo-meadow');try{vertices(mesh,p=>{assert.ok(insideVolume(p,s.boundary));assert.ok(openingClearance(p,s.openings)>=-1e-5);});}finally{dispose(mesh);}
      }
    }
    const ordinary=generateVolume({theme:'meadow',space:'central',opening:22,fill:26,tiers}),root=ordinary.branches[0],h=ordinary.boundary.half;
    close(root.path[0].x,-h.x*.32);close(root.path[0].y,-h.y*.78);close(root.path.at(-1).x,h.x*.16);close(root.path.at(-1).y,h.y*.78);
  });
  test('Five motif grammars gain actual shape complexity and all real meshes fit their proxy',()=>{
    for(const family of FAMILIES){
      let simpleCount=0,complexCount=0;
      for(const detail of [0,3]){
        const {ornament,data}=motif(family,detail),before=JSON.stringify(data),mesh=buildPlant(THREE,data);
        try{vertices(mesh,p=>assert.ok(distance(p,ornament.position)<=ornament.radius+1e-4,`${family} detail ${detail} exceeds its proxy`));const count=mesh.children.reduce((sum,o)=>sum+o.geometry.attributes.position.count,0);if(detail===0)simpleCount=count;else complexCount=count;assert.equal(JSON.stringify(data),before);}
        finally{dispose(mesh);}
      }
      assert.ok(complexCount>simpleCount*1.2,`${family} detail should add petals, shoots or leaflets`);
      const simple=motif(family,0).data,complex=motif(family,3).data;assert.ok(complex.flowers.length>simple.flowers.length||complex.leaves.length>simple.leaves.length||complex.flowers[0]?.whorls>simple.flowers[0]?.whorls);
    }
  });
  test('Petals and leaves have real local depth and complementary underside vertex colors',()=>{
    for(const family of ['rosette','daisy','bells','fern']){
      const {data}=motif(family,2),primitive=family==='fern'?data.leaves[0]:data.flowers[0],leaf=family==='fern',mesh=buildPlant(THREE,{branches:[],flowers:leaf?[]:[primitive],leaves:leaf?[primitive]:[]}),projections=[];let undersides=0,tops=0;
      try{
        vertices(mesh,(p,o,i)=>{projections.push(dot(sub(p,leaf?primitive.base:primitive.position),leaf?primitive.normal:primitive.axis));const upper=new THREE.Color(o.userData.upperColor),srgb=upper.clone().convertLinearToSRGB(),lower=new THREE.Color().setRGB(1-srgb.r,1-srgb.g,1-srgb.b).convertSRGBToLinear(),side=o.geometry.attributes.underside.getX(i),color=o.geometry.attributes.color,expected=side?lower:upper;close(color.getX(i),expected.r);close(color.getY(i),expected.g);close(color.getZ(i),expected.b);if(side)undersides++;else tops++;assert.ok(o.material.vertexColors);});
        assert.ok(undersides>0&&tops>0);assert.ok(Math.max(...projections)-Math.min(...projections)>(leaf?primitive.length*.12:primitive.radius*.2));
      }finally{dispose(mesh);}
    }
    const stem=buildPlant(THREE,{branches:motif('fern').data.branches,flowers:[],leaves:[]});try{assert.ok(stem.children.every(m=>Array.from(m.geometry.attributes.underside.array).every(v=>v===0)));}finally{dispose(stem);}
  });
  test('Art Nouveau changes all five real motif models while preserving layout, proxy bounds and earlier tiers',()=>{
    const decorative=generateVolume({style:'nouveau'});assert.equal(JSON.stringify(decorative.branches.filter(b=>b.role==='framework')),JSON.stringify(study.branches.filter(b=>b.role==='framework')));
    const fineChange=generateVolume({style:'nouveau',tiers:{fine:{amount:45,detail:3,variation:100}}});for(const key of ['ornaments','branches','flowers','leaves'])assert.equal(JSON.stringify(decorative[key].filter(o=>o.tier!=='fine')),JSON.stringify(fineChange[key].filter(o=>o.tier!=='fine')));
    for(const family of FAMILIES){
      const botanical=motif(family,2).data,ornamental=motif(family,2,1,'nouveau').data;assert.notEqual(JSON.stringify(botanical.branches.map(b=>b.path)),JSON.stringify(ornamental.branches.map(b=>b.path)),'Whiplash structure differs from botanical structure');
      for(const detail of [0,3]){const {ornament,data}=motif(family,detail,1,'nouveau'),mesh=buildPlant(THREE,data);try{vertices(mesh,p=>assert.ok(distance(p,ornament.position)<=ornament.radius+1e-4,`Nouveau ${family} detail ${detail} exceeds its proxy`));assert.ok(mesh.children.length<=7);}finally{dispose(mesh);}}
      assert.ok(ornamental.flowers.some(f=>f.kind==='iris'||f.whorls>1||f.style==='nouveau')||ornamental.leaves.some(l=>l.form==='fan'||l.form==='pinna'));
    }
    assert.ok(decorative.leaves.some(l=>l.form==='fan'));assert.ok(decorative.flowers.some(f=>f.kind==='iris'));assert.equal(normalizeSettings({}).style,'botanical');
  });
  test('Default real geometry stays in seven material batches and has finite normals',()=>{
    const plant=buildPlant(THREE,study),support=buildSupport(THREE,'dusk',study.boundary);try{vertices(plant,p=>{assert.ok(insideVolume(p,study.boundary),'Actual growth geometry stays inside its container');assert.ok(openingClearance(p,study.openings)>-1e-5,'Actual growth geometry avoids the reserved column');});vertices(support);assert.ok(plant.children.length<=7);assert.ok(plant.children.every(mesh=>mesh.castShadow&&mesh.receiveShadow));const bounds=new THREE.Box3().setFromObject(plant),size=bounds.getSize(new THREE.Vector3());assert.ok(size.x>40&&size.y>50&&size.z>40);}finally{dispose(plant);dispose(support);}
  });
  test('Reserved openings constrain full stem segments and spheres, with a connected hierarchy at width extremes',()=>{
    for(const settings of [{space:'none',fill:18},{space:'central',opening:28,size:28,style:'nouveau'},{space:'twin',opening:28,shape:'cylinder',style:'nouveau'}]){
      const s=generateVolume(settings);assert.equal(s.branches.filter(b=>b.parent<0).length,1);for(const o of s.ornaments)assert.ok(openingClearance(o.position,s.openings)>=o.radius);
      for(const b of s.branches){if(b.parent>=0){assert.ok(b.parent<b.id);assert.equal(b.depth,s.branches[b.parent].depth+1);}if(b.role==='detail')continue;for(let i=1;i<b.path.length;i++)assert.ok(segmentClear(b.path[i-1],b.path[i],s.openings,b.width),'Whole stem segments avoid reserved columns');}
      assert.ok(s.stats.excludedFraction>=0&&s.stats.excludedFraction<.6);if(settings.space==='none')assert.equal(s.stats.excludedFraction,0);
    }
  });
  test('Foliage matches each family and progressive snapshots grow the connected graph',()=>{
    for(const style of ['botanical','nouveau']){
      const rose=motif('rosette',2,1,style).data,bells=motif('bells',2,1,style).data,fern=motif('fern',2,1,style).data;
      assert.ok(rose.leaves.every(l=>l.form==='serrated'));assert.ok(rose.branches.length>2);assert.ok(bells.leaves.every(l=>l.form==='heart'));assert.ok(fern.leaves.every(l=>l.form==='pinna'));assert.ok(fern.branches.length>8);
      assert.ok(!rose.leaves.some(l=>l.form==='fan')&&!bells.leaves.some(l=>l.form==='fan'));
    }
    assert.ok(motif('daisy',2,1,'nouveau').data.leaves.every(l=>l.form==='sword'));assert.ok(motif('spray',2,1,'nouveau').data.leaves.some(l=>l.form==='fan'));
    const stages=[];generateVolume({fill:18},{onStage:s=>stages.push({stage:s.stage,branches:s.branches.length,ornaments:s.ornaments.length,roots:s.branches.filter(b=>b.parent<0).length})});assert.deepEqual(stages.map(s=>s.stage),['framework','large','medium']);assert.equal(stages[0].ornaments,0);assert.ok(stages[0].branches>=5);assert.ok(stages[1].ornaments>0&&stages[2].branches>stages[1].branches);assert.ok(stages.every(s=>s.roots===1));
  });
  test('Transferable worker buffers recreate the real meshes and recolor without changing their shape',()=>{
    const {data}=motif('rosette',3),dataBefore=JSON.stringify(data),original=buildPlant(THREE,data),packed=packPlant(original,'dusk'),expected=original.children.map(m=>({positions:m.geometry.attributes.position.array.slice(),colors:m.geometry.attributes.color.array.slice()})),buffers=packed.batches.flatMap(b=>[...Object.values(b.attributes).map(a=>a.array.buffer),b.index.buffer]),transferred=structuredClone(packed,{transfer:buffers}),restored=unpackPlant(THREE,transferred,'dusk');
    try{
      assert.equal(restored.children.length,original.children.length);
      assert.ok(buffers.every(b=>b.byteLength===0),'Only worker-side mesh buffers detach');
      for(let i=0;i<original.children.length;i++){assert.deepEqual(Array.from(restored.children[i].geometry.attributes.position.array),Array.from(expected[i].positions));assert.deepEqual(Array.from(restored.children[i].geometry.attributes.color.array),Array.from(expected[i].colors));}
      const positions=restored.children.map(m=>m.geometry.attributes.position.array),oldColor=Array.from(restored.children[0].geometry.attributes.color.array);
      recolorPlant(THREE,restored,'meadow');assert.notDeepEqual(Array.from(restored.children[0].geometry.attributes.color.array),oldColor);for(let i=0;i<restored.children.length;i++)assert.equal(restored.children[i].geometry.attributes.position.array,positions[i]);
      vertices(restored);assert.equal(JSON.stringify(data),dataBefore,'Plain growth data is not transferred or mutated');
    }finally{dispose(original);dispose(restored);}
  });
  test('Demand rendering coalesces, settles damping, and cancels without an idle loop',()=>{
    const queue=new Map();let sequence=0,renders=0,remainingDamping=0,loop;loop=demandLoop({request:callback=>{queue.set(++sequence,callback);return sequence;},cancel:id=>queue.delete(id),update:()=>{if(remainingDamping-->0)loop.invalidate();},render:()=>renders++});const frame=()=>{const [id,callback]=queue.entries().next().value;queue.delete(id);callback();};
    loop.invalidate();loop.invalidate();assert.equal(queue.size,1);frame();assert.equal(renders,1);assert.equal(queue.size,0);remainingDamping=3;loop.invalidate();while(queue.size)frame();assert.equal(renders,5);loop.invalidate();loop.dispose();assert.equal(queue.size,0);loop.invalidate();assert.equal(queue.size,0);
  });
  return {passed:results.length,results};
}
