import assert from 'node:assert/strict';
import {buildWildStudy} from '../src/wild-arrangements.js';
import {PAIRED_ARRANGEMENTS} from '../src/paired-arrangements.js';
import {pairedMotifGeometry,PAIRED_MOTIFS} from '../src/paired-motifs.js';
const contains=(polygon,p)=>{let inside=false;for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){const a=polygon[i],b=polygon[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside;}return inside;};
const signature=e=>JSON.stringify({path:e.path,decorations:e.decorations,plant:e.plant,structure:e.structure});
export function runPairedStudiesTests(){
  for(const angle of [0,.83,Math.PI,-Math.PI/2]){
    const motif={variant:'fritillary-bell',kind:'flower',center:{x:4,y:-3,z:0},radius:5,angle},parts=pairedMotifGeometry(motif,'wild-tulip',3),bell=parts.find(p=>p.anatomy==='bell').points,checks=parts.filter(p=>p.anatomy==='checker');assert.ok(checks.length>=8);
    for(const check of checks)for(let i=1;i<check.points.length;i++)for(const t of [0,.25,.5,.75,1]){
      const a=check.points[i-1],b=check.points[i],p={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};assert.ok(contains(bell,p),'Every checker edge stays within its bell silhouette after transformation');
    }
  }
  const reports=[];
  for(const pattern of Object.keys(PAIRED_ARRANGEMENTS)){
    const study=buildWildStudy(pattern),plants=new Set();
    for(const e of study.events){if(e.frame)continue;plants.add(e.plant);assert.ok(e.plant);
      if(e.parent>=0)assert.equal(study.events[e.parent].plant,e.plant,'A shoot never changes botanical ownership');
      for(const m of e.decorations){assert.equal(m.plant,e.plant);const expected=PAIRED_MOTIFS[m.variant].plant;if(expected!=='garden')assert.equal(expected,e.plant,'Leaf and flower types match their supporting plant');
        if(m.variant==='bamboo-joint'){assert.equal(e.structure,'node');assert.equal(study.events[e.parent].structure,'cane');}
        if(m.variant==='garden-tulip')assert.ok(Math.sin(m.angle)>.9,'Tulip cups face upward');
        if(m.variant==='fritillary-bell')assert.ok(Math.sin(m.angle)<-.9,'Fritillary bells nod downward');
        if(e.stage==='jewels')assert.equal(study.events[e.parent].stage,'framework','Fine buds attach to real stems/forks, not leaf petioles');
      }
    }
    assert.equal(plants.size,2,'Each preset retains two separate plant grammars');
    const d=PAIRED_ARRANGEMENTS[pattern];
    for(const variety of [2,3,4]){
      const variants=new Set(buildWildStudy(pattern,{variety}).events.flatMap(e=>e.decorations).map(m=>m.variant));
      for(const family of d.families.slice(0,variety))assert.ok(variants.has(family),`${pattern}: ${family} remains visible at family count ${variety}`);
      for(const family of d.families.slice(variety))assert.ok(!variants.has(family));
    }
    let previous=null;
    for(const detail of [1,1.5,2,2.5,3]){
      const next=buildWildStudy(pattern,{detail}),set=new Set(next.events.map(signature));if(previous){assert.ok(next.events.length>=previous.events.length);for(const event of previous.events)assert.ok(set.has(signature(event)),'Increasing density retains every earlier placement');}previous=next;
    }
    reports.push({pattern,plants:[...plants],events:study.events.length});
  }
  return {checks:['Fritillary checker shapes stay inside the actual petal silhouette','Jointed bamboo/orchid, tulip/fritillary and Acer/mum ownership remain distinct','Core plant pairings survive two-family mode; higher counts expose the extra motifs','Density adds nested placements without displacing earlier forms'],studies:reports};
}
if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('paired-studies.test.mjs'))console.log(runPairedStudiesTests());
