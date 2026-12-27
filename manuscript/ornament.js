import {cubic} from '../src/curves.js';

const P=(x,y)=>({x,y,z:0});
const tau=Math.PI*2;
const at=(c,a,r)=>P(c.x+Math.cos(a)*r,c.y+Math.sin(a)*r);
const ring=(c,r,n=32)=>Array.from({length:n+1},(_,i)=>at(c,i/n*tau,r));
const rect=(x,y,w,h)=>[P(x,y),P(x+w,y),P(x+w,y+h),P(x,y+h),P(x,y)];
const turn=(points,base,a)=>points.map(p=>P(base.x+p.x*Math.cos(a)-p.y*Math.sin(a),base.y+p.x*Math.sin(a)+p.y*Math.cos(a)));
const tangent=(path,i)=>{const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)];return Math.atan2(b.y-a.y,b.x-a.x);};

// Ornament can overlap other ornament. The writing rectangle is never part of
// that budget. Explicit paint layers keep scrolls, foliage and knots legible.
export function layeredBorder(settings,palette,textSafe){
  const parts=[],attachments=[],counts={large:0,medium:0,fine:0};
  let seed=settings.seed>>>0,sequence=0;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const overlap=settings.overlap/100,solid=settings.treatment==='illuminated';
  const fits=(points,pad=0)=>{
    let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
    for(const p of points){minX=Math.min(minX,p.x-pad);maxX=Math.max(maxX,p.x+pad);minY=Math.min(minY,p.y-pad);maxY=Math.max(maxY,p.y+pad);}
    return minX>=29&&maxX<=731&&minY>=29&&maxY<=971&&!(minX<textSafe.x+textSafe.width&&maxX>textSafe.x&&minY<textSafe.y+textSafe.height&&maxY>textSafe.y);
  };
  const add=(points,fill=null,stroke=null,width=.7,layer=2,meta={})=>{
    if(!fits(points,stroke?width/2:0))return false;
    parts.push({points,fill,stroke,width,closed:!!fill,layer,order:sequence++,...meta});return true;
  };
  const line=(points,color=palette.gold,width=1,layer=2,meta={})=>add(points,null,color,width,layer,meta);
  const pearl=(center,r=1.5,layer=5)=>{if(add(ring(center,r,12),palette.goldLight,palette.gold,.4,layer,{tier:'fine',kind:'pearl'}))counts.fine++;};
  const ribbon=(points,color,width,layer=2,meta={})=>{
    if(!fits(points,width/2+.5))return false;
    line(points,palette.ink,width+1,layer,meta);line(points,color,width,layer);line(points,palette.goldLight,.75,layer);return true;
  };
  const leaf=(base,angle,length,breadth,layer=1,ivy=false,tone=0)=>{
    // Both flanks belong to a continuous blade; the sinuous midrib and side
    // veins make the large under-leaf readable through overlapping scrolls.
    for(const scale of [1,.84,.68]){
      const L=length*scale,W=breadth*scale,bend=(tone-.5)*L*.22;
      const axis=t=>P(L*t,bend*Math.sin(t*Math.PI));
      const edge=side=>Array.from({length:29},(_,i)=>{
        const t=i/28,center=axis(t),lobes=ivy?(.84+.16*Math.cos(t*Math.PI*4.2)):(.80+.20*Math.cos(t*Math.PI*7.5));
        const width=W*Math.sin(Math.PI*t)**(ivy?.66:.72)*lobes*(ivy?1.12:1);
        return P(center.x,center.y+side*width);
      });
      const outline=turn([...edge(-1),...edge(1).reverse()],base,angle);
      const fill=solid?(layer===1?palette.leaf:palette.leafLight):(tone>.55?palette.leafLight:palette.leaf);
      if(!add(outline,fill,palette.ink,.65,layer,{kind:'leaf',tier:'medium',base,leafType:ivy?'ivy':'acanthus'}))continue;
      counts.medium++;attachments.push({base,kind:'leaf'});
      line(turn(Array.from({length:25},(_,i)=>axis(i/24)),base,angle),palette.goldLight,.85,layer);
      if(settings.detail>1)for(const t of [.22,.42,.62,.79])for(const side of [-1,1]){
        const start=axis(t-.10),end=axis(t+.075);end.y+=side*W*Math.sin(t*Math.PI)*.65;
        line(turn(cubic(start,P(start.x+L*.08,start.y),P(end.x-L*.05,end.y),end,7),base,angle),palette.goldLight,.4,layer);
      }
      if(settings.detail===3)for(const side of [-1,1])line(turn(edge(side).slice(3,-3).map(p=>P(p.x,p.y*.78)),base,angle),palette.gold,.35,layer);
      return true;
    }
    return false;
  };
  const flower=(center,radius,tier='large',phase=0)=>{
    if(!fits(ring(center,radius+1.5),.5))return;
    const petals=settings.style==='birds'?6:8,outer=Array.from({length:97},(_,i)=>{const a=i/96*tau;return at(center,a+phase,radius*(.82+.16*Math.cos(petals*a)));});
    add(outer,solid?palette.petalLight:palette.petal,palette.ink,.85,5,{kind:'flower',tier,center,radius});counts[tier]++;
    // Offset petals form a distinct second crown, rather than a scaled outline.
    const inner=Array.from({length:65},(_,i)=>{const a=i/64*tau;return at(center,a+phase+Math.PI/petals,radius*(.48+.12*Math.cos(petals*a)));});
    add(inner,solid?palette.red:palette.petalLight,palette.gold,.8,5);
    if(settings.detail>1)for(let i=0;i<petals;i++){
      const a=i/petals*tau+phase;
      line(cubic(at(center,a,radius*.32),at(center,a-.16,radius*.48),at(center,a-.09,radius*.72),at(center,a,radius*.85),12),palette.goldLight,.65,5);
    }
    add(ring(center,radius*.23,24),palette.gold,palette.ink,.6,5);pearl(center,radius*.09,5);
    if(settings.detail===3)for(let i=0;i<petals;i++)pearl(at(center,i/petals*tau+phase,radius*.69),.65,5);
  };
  const knot=(center,a,size=11,layer=4)=>{
    const points=turn(Array.from({length:81},(_,i)=>{const t=i/80*tau;return P(Math.sin(t)*size,Math.sin(t*2)*size*.62);}),center,a);
    ribbon(points,palette.red,2.7,layer,{kind:'knot',tier:'medium',center});counts.medium++;
    const bridge=turn([P(-3,-3.3),P(0,0),P(3,3.3)],center,a);
    ribbon(bridge,palette.gold,3.2,layer+0.1,{kind:'overpass'});pearl(center,1.4,layer+.2);
  };
  const bird=(base,mirror=1)=>{
    const place=points=>points.map(p=>P(base.x+p.x*mirror,base.y+p.y));
    const body=[...cubic(P(-15,0),P(-10,-19),P(11,-22),P(15,-7),24),...cubic(P(15,-7),P(19,3),P(-4,14),P(-15,0),24).slice(1)];
    if(!fits(place(body),1))return;
    add(place([P(-9,2),P(-28,-7),P(-23,4),P(-29,13),P(-6,8)]),palette.petal,palette.ink,.8,6);
    add(place(body),palette.petalLight,palette.ink,.8,6,{tier:'large',kind:'bird'});counts.large++;
    add(place(ring(P(12,-17),7,28)),palette.petalLight,palette.ink,.65,6);
    add(place([P(17,-19),P(25,-15),P(17,-13)]),palette.gold,palette.ink,.4,6);add(place(ring(P(14,-18),1.3,12)),palette.ink,null,0,6);
    const wing=[...cubic(P(-11,-1),P(-6,-14),P(6,-14),P(9,-3),20),...cubic(P(9,-3),P(3,3),P(-4,6),P(-11,-1),20).slice(1)];
    add(place(wing),palette.petal,palette.gold,.65,6);
    for(const y of settings.detail>1?[-4,0,3]:[0])line(place(cubic(P(-8,y),P(-3,y-5),P(1,y-4),P(6,y-3),14)),palette.goldLight,.7,6);
    for(const dx of [-3,4])line(place([P(dx,8),P(dx-1,15),P(dx+4,15)]),palette.ink,.8,6);
  };

  if(solid){
    for(const box of [[42,42,676,70],[648,112,70,776],[42,888,676,70],[42,112,70,776]])add(rect(...box),palette.initial,palette.gold,1,0,{kind:'ground'});
    for(const side of [0,1]){
      const inset=side?5:0;
      for(const path of [rect(45+inset,45+inset,670-inset*2,64-inset*2),rect(651+inset,115+inset,64-inset*2,770-inset*2),rect(45+inset,891+inset,670-inset*2,64-inset*2),rect(45+inset,115+inset,64-inset*2,770-inset*2)])line(path,side?palette.goldLight:palette.gold,side?.45:.8,.1);
    }
  }
  const charts=[
    {origin:P(112,76),a:0,length:536},
    {origin:P(684,119),a:Math.PI/2,length:762},
    {origin:P(648,924),a:Math.PI,length:536},
    {origin:P(76,881),a:-Math.PI/2,length:762}
  ];
  const edgeGuides=[];
  for(const [ei,chart] of charts.entries()){
    const point=(s,v=0)=>turn([P(s,v+Math.sin(s/chart.length*tau)*2.1)],chart.origin,chart.a)[0];
    const n=Math.ceil(chart.length/4),guide=Array.from({length:n+1},(_,i)=>point(i/n*chart.length));edgeGuides.push(guide);
    ribbon(guide,palette.leaf,solid?3.7:2.7,2,{kind:'guide',structure:'vine'});
    const cells=Math.round(chart.length/(98-settings.density*.47)),span=chart.length/cells;
    const sample=s=>{const index=Math.max(0,Math.min(n,Math.round(s/chart.length*n)));return {base:guide[index],a:tangent(guide,index),index};};
    const strands=[];
    for(const side of [-1,1]){
      const strand=Array.from({length:cells*40+1},(_,j)=>{const s=j/(cells*40)*chart.length;return point(s,side*(15+overlap*3)*Math.sin(s/span*tau));});strands.push(strand);
      ribbon(strand,settings.style==='braid'?palette.petal:palette.leaf,settings.style==='braid'?4.8:2.5,1.8,{kind:'guide',structure:'woven-strand'});
    }
    for(let crossing=1;crossing<cells*2;crossing++){
      const index=crossing*20,bridge=strands[crossing%2].slice(index-2,index+3);
      ribbon(bridge,settings.style==='braid'?palette.petal:palette.leaf,settings.style==='braid'?4.8:2.5,1.9,{kind:'overpass'});
    }
    for(let i=0;i<cells;i++){
      const s=(i+.5)*span,jitter=(random()-.5)*.11,station=sample(s),ivy=settings.style==='birds';
      // The rear blades lie under the scrolls. Overlap changes their reach and
      // width, not the protected text area or the ornament's attachment point.
      for(const side of [-1,1]){
        const root=sample(s-span*.43),length=(37+overlap*27)*(1+jitter),breadth=8.5+overlap*5;
        leaf(root.base,root.a+side*(.46-overlap*.13),length,breadth,1,ivy,random());
      }
      const scrolls=[];
      for(const side of [-1,1]){
        const radius=(16+settings.density*.024)*(1+overlap*.12),centerS=s+side*span*.10,centerV=side*(9+overlap*1.2),startA=-side*Math.PI/2;
        const spiral=Array.from({length:65},(_,j)=>{const t=j/64,theta=t*Math.PI*2.35,r=radius*(.14+.86*(1-t)**.60),a=startA+side*theta;return point(centerS+Math.cos(a)*r,centerV+Math.sin(a)*r);});
        const root=sample(s-span*.43).base,start=spiral[0];
        const path=[...cubic(root,at(root,chart.a,span*.16),at(start,chart.a+Math.PI,7),start,12),...spiral.slice(1)];
        if(ribbon(path,settings.style==='braid'?palette.petal:palette.gold,solid?3.2:2.5,2,{kind:'guide',structure:'spiral',tier:'medium',base:root})){counts.medium++;scrolls.push(path);}
      }
      if(settings.style==='braid'){
        knot(station.base,station.a,13+overlap*3.5);
        if(i%3===1)flower(station.base,10.5,'medium',ei*.3);
      }else if(i%(ivy?3:2)===1){flower(station.base,(solid?17:15.5)+overlap*2,'medium',random()*.5);}
      else knot(station.base,station.a,8+overlap*2);

      // The front tier grows from the actual spiral, making overlap read as
      // interwoven structure rather than unrelated motifs floating over it.
      for(const [si,path] of scrolls.entries()){
        const index=Math.round(path.length*.38),base=path[index],side=si?1:-1;
        if(settings.density>=35||i%2===0)leaf(base,chart.a-side*.28,(27+overlap*16)*(1-jitter),6+overlap*3,3,ivy,random());
        pearl(path.at(-1),solid?2.1:1.75,4);
        if(settings.detail>1){
          for(const j of [path.length-20,path.length-12])pearl(path[j],.78,4);
        }
      }
      const dots=settings.detail===3?5:3;
      for(let d=0;d<dots;d++){
        const s0=s+(d-(dots-1)/2)*5;
        for(const side of [-1,1])pearl(point(s0,side*(30+overlap*2)),d===(dots-1)/2?1.5:.85,4);
      }
    }
    if(settings.style==='birds'&&ei%2===1){
      for(const t of settings.density>70?[.26,.72]:[.48]){const samplePoint=sample(chart.length*t);bird(P(samplePoint.base.x,samplePoint.base.y+5),ei===1?-1:1);}
    }
  }
  // Rounded corner connections and larger layered rosettes anchor the rhythm.
  for(const [i,[start,end,center]] of [[edgeGuides[0].at(-1),edgeGuides[1][0],P(684,78)],[edgeGuides[1].at(-1),edgeGuides[2][0],P(684,922)],[edgeGuides[2].at(-1),edgeGuides[3][0],P(76,922)],[edgeGuides[3].at(-1),edgeGuides[0][0],P(76,78)]].entries()){
    const guide=cubic(start,center,center,end,35);ribbon(guide,palette.gold,3.6,2,{kind:'guide',structure:'corner'});
    const radius=solid?29:26+overlap*3;
    add(ring(center,radius+4,64),solid?palette.initial:palette.paper,palette.gold,1,4,{kind:'medallion'});
    for(let j=0;j<12;j++)pearl(at(center,j/12*tau,radius+3),1.25,4);
    flower(center,radius,'large',i*.3);
  }
  parts.sort((a,b)=>a.layer-b.layer||a.order-b.order);
  return {parts,attachments,counts};
}
