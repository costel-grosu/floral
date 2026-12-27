// Botanical interpretations of the supplied photographs. Coordinates and
// grouped florets are authored, not traced species models or image textures.
import {cubic} from './curves.js';
import {swallowtailGeometry} from './swallowtail.js';
export {plantLeaf as botanicalLeaf} from './foliage.js';
const P=(x,y)=>({x,y,z:0});
const ring=(r,n=24)=>Array.from({length:n+1},(_,i)=>P(r*Math.cos(i*Math.PI*2/n),r*Math.sin(i*Math.PI*2/n)));
const petal=(root,a,b,tip,d,e,steps=16)=>[...cubic(root,a,b,tip,steps),...cubic(tip,d,e,root,steps).slice(1)];
const lobes=(radius=1,phase=0)=>Array.from({length:49},(_,i)=>{const a=i/48*Math.PI*2,r=radius*(.78+.17*Math.cos(4*a)+.025*Math.sin(7*a+phase));return P(r*Math.cos(a),r*Math.sin(a));});

export function botanicalMotifGeometry(motif,palette,paletteId,detail=1){
  if(!motif.variant?.endsWith('-botanical'))return null;
  const variant=motif.variant.replace('-botanical',''),r=motif.radius,c=motif.center,angle=motif.angle||0,style={...palette.style,stem:paletteId==='hydrangea'?palette.style.leaf:palette.style.stem},parts=[];
  if(variant==='swallowtail')return swallowtailGeometry(motif,palette,{detailed:true,paletteId,detail});
  const place=(points,center=P(0,0),size=1,rotation=0)=>points.map(p=>P(center.x+size*(p.x*Math.cos(rotation)-p.y*Math.sin(rotation)),center.y+size*(p.x*Math.sin(rotation)+p.y*Math.cos(rotation))));
  const add=(points,fill,stroke=null,width=.01,layer=0,closed=true)=>parts.push({points:place(points,c,r,angle),fill,stroke,width:width*r,layer,closed});
  const line=(points,color,width=.01,layer=0)=>add(points,null,color,width,layer,false);
  const smallFlower=(center,size,rotation=0,layer=1,index=0)=>{
    const shape=points=>place(points,center,size,rotation),face=paletteId==='flemish'?palette.light:(index%3===0?palette.light:palette.petal);
    add(shape(lobes(1,index)),face,palette.shade,.018*size,layer);
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2,petalVein=cubic(P(.14,0),P(.32,-.035),P(.58,.025),P(.81,0),8);
      line(shape(place(petalVein,P(0,0),1,a)),paletteId==='flemish'?style.vein:palette.inner,.021*size,layer);
    }
    add(shape(ring(.13,16)),paletteId==='flemish'?style.vein:palette.inner,null,0,layer+1);
    add(shape(ring(.055,12)),palette.light,null,0,layer+2);
  };
  if(variant==='hydrangea-floret')smallFlower(P(0,0),1,.13,1,1);
  if(variant==='hydrangea-head'||variant==='hydrangea-spray'){
    // Nineteen florets share a branching pedicel system. Slightly irregular
    // hexagonal packing keeps adjacent caps disjoint at their common height.
    line(cubic(P(-.94,0),P(-.50,.03),P(-.2,.01),P(0,0),20),style.stem,.035);
    let index=0;const rows=variant==='hydrangea-spray'?1:2,spacing=rows===1?.59:.37;
    for(let row=-rows;row<=rows;row++)for(let q=-rows;q<=rows;q++){
      if(Math.abs(q)+Math.abs(row)+Math.abs(q+row)>rows*2)continue;
      const center=P(spacing*(q+row*.5),spacing*.87*row),size=(rows===1?.26:.181)+(index%3)*.003;
      line(cubic(P(-.34,0),P(-.2,center.y*.25),P(center.x*.7,center.y*.85),center,12),style.stem,.014);
      smallFlower(center,size,index*.47,1,index++);
    }
  }
  if(variant==='buddleia-spike'){
    line(cubic(P(-.96,0),P(-.35,.02),P(.5,-.01),P(.94,0),28),style.stem,.033);
    // Narrow tiers taper continuously into closed green buds. Their lateral
    // pedicels attach to one axis; small front flowers sit on a separate cap.
    for(let i=0;i<10;i++){
      const t=i/9,x=-.72+1.48*t,size=.086*(1-t*.58),y=.15*(1-t*.65);
      for(const side of [-1,1]){
        const center=P(x,side*y);
        line(cubic(P(x-.05,0),P(x-.04,side*y*.3),P(x,side*y*.7),center,8),style.stem,.012);
        smallFlower(center,size,i*.53+side,1,i);
      }
      if(i<8)smallFlower(P(x+.055,0),size*.85,i*.41,4,i+1);
    }
    for(const [x,y,size] of [[.85,.042,.044],[.88,-.042,.039],[.94,0,.033]])add(place(ring(size,16),P(x,y)),style.leaf,style.stem,.007,1);
  }
  if(variant==='striped-tulip'){
    const root=P(-.73,0),rear=[...cubic(root,P(-.40,-.60),P(.19,-.78),P(.61,-.58),24),...cubic(P(.61,-.58),P(.79,-.56),P(.80,-.31),P(.65,-.20),16).slice(1),...cubic(P(.65,-.20),P(.29,.01),P(-.39,.02),root,20).slice(1)];
    for(const [side,layer] of [[-1,0],[1,1]]){
      add(rear.map(p=>P(p.x,p.y*side)),palette.petal,palette.shade,.012,layer);
      for(const k of [.5,.8])line(cubic(P(-.61,side*.07),P(-.22,side*.44*k),P(.30,side*.61*k),P(.64,side*.48),20),palette.inner,.021,layer);
    }
    add(place(ring(1,40),P(.58,0),1).map(p=>P(.58+(p.x-.58)*.18,p.y*.37)),palette.shade,null,0,2);
    const front=[...cubic(root,P(-.35,-.42),P(.30,-.57),P(.77,-.32),22),
      ...cubic(P(.77,-.32),P(.90,-.23),P(.86,-.11),P(.72,-.08),12).slice(1),
      ...cubic(P(.72,-.08),P(.88,-.15),P(.96,-.09),P(.97,0),12).slice(1),
      ...cubic(P(.97,0),P(.96,.09),P(.88,.15),P(.72,.08),12).slice(1),
      ...cubic(P(.72,.08),P(.86,.11),P(.90,.23),P(.77,.32),12).slice(1),
      ...cubic(P(.77,.32),P(.30,.57),P(-.35,.42),root,22).slice(1)];
    add(front,palette.light,palette.shade,.014,3);
    // Three separated flame markings follow the broad front petals. The
    // lobed opening and rear petal tips remain visible above the cup.
    for(const i of [-1,0,1]){
      const y=i*.15;
      const stripe=petal(P(-.62,y*.18),P(-.25,y*1.5-.015),P(.25,y*1.6-.027),P(.76,y*.8),P(.30,y*1.6+.027),P(-.25,y*1.5+.015),20);
      add(stripe,i===0?palette.inner:palette.shade,null,0,4);
    }
  }
  if(variant==='fringed-poppy'){
    // Six irregular petal sectors form a ruffled outer whorl. A smaller
    // staggered whorl and a seed disk make the flower read as a shallow cup.
    const ruffle=Array.from({length:121},(_,i)=>{const a=i/120*Math.PI*2,r=.89+.027*Math.sin(a*7)+.018*Math.cos(a*31);return P(r*Math.cos(a),r*Math.sin(a));});
    add(ruffle,palette.inner,palette.shade,.012,0);
    for(let whorl=0;whorl<2;whorl++)for(let i=0;i<6;i++){
      const a=i*Math.PI/3+whorl*.42,points=[P(.12,0)];
      for(let j=0;j<=18;j++){
        const t=j/18,phi=-.485+t*.97,radius=(whorl?.65:.92)*(1+.026*Math.sin(j*2.7+i)+.012*Math.cos(j*4));
        points.push(P(radius*Math.cos(phi),radius*Math.sin(phi)));
      }
      points.push(P(.12,0));add(place(points,P(0,0),1,a),palette.inner,palette.shade,.012,whorl+1);
      for(const offset of [-.25,0,.25])line(place(cubic(P(.25,0),P(.39,offset*.3),P(.66,offset*.7),P(whorl?.59:.85,offset),12),P(0,0),1,a),palette.shade,.007,whorl+1);
    }
    add(ring(.29,40),style.edge,null,0,3);
    for(let i=0;i<18;i++){
      const a=i*Math.PI/9;line(place([P(.16,0),P(.35,0)],P(0,0),1,a),style.frame,.008,3);
      add(place(ring(.022,12),P(.35*Math.cos(a),.35*Math.sin(a))),style.frame,null,0,4);
    }
    add(ring(.135,32),style.vein,palette.shade,.013,4);
    for(let i=0;i<8;i++)line(place([P(.025,0),P(.11,0)],P(0,0),1,i*Math.PI/4),palette.shade,.009,4);
  }
  return parts.sort((a,b)=>a.layer-b.layer);
}

