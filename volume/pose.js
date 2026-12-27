import {V,add,sub,mul,unit,dot,frameFromReference} from './math.js';

const UP=V(0,1,0),FORWARD=V(0,0,1),smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
export const ORIENTATIONS=['upright','twofold','radial'];

// Only the facing field is symmetric. Seeded plant positions are not cloned.
// A small upright core has a fixed leaf/flower frame; azimuth is undefined there.
// Only its narrow transition annulus needs an authored shortest-angle seam.
export function orientationField(settings,position){
  const mode=ORIENTATIONS.includes(settings.orientation)?settings.orientation:'upright',inner=settings.size*.025,outer=settings.size*.08;
  if(mode==='upright')return {mode,bearing:FORWARD,strength:0,side:V(1,0,0)};
  const radius=mode==='twofold'?Math.abs(position.x):Math.hypot(position.x,position.z),bearing=mode==='twofold'?V(position.x<0?-1:1,0,0):radius>1e-10?V(position.x/radius,0,position.z/radius):FORWARD,strength=smooth((radius-inner)/(outer-inner)),yaw=Math.atan2(bearing.x,bearing.z)*strength;
  return {mode,bearing,strength,side:V(Math.cos(yaw),0,-Math.sin(yaw))};
}

export function ornamentPose(settings,tier,family,position,source,random){
  const b=source.branch,i=source.index,tangent=unit(sub(b.path[Math.min(i+1,b.path.length-1)],b.path[Math.max(0,i-1)])),field=orientationField(settings,position);let pose='upright',up=1,bend=.32;
  if((settings.theme==='meadow'||settings.theme==='hydrangea')&&family==='bells'){
    pose='axial-spike';up=.90+.35*Math.abs(tangent.y);bend=.30+.22*Math.max(0,dot(tangent,field.bearing));
  }else if(settings.theme==='flemish'&&family==='bells'){pose='upright-cup';bend=.20;}
  else if(family==='rosette'&&settings.theme!=='hydrangea'){pose='open-corolla';up=.65;bend=.85;}
  else if(settings.theme==='hydrangea'){pose='outward-head';up=.90;bend=.50;}
  else if(family==='fern'||family==='spray'){pose='leaf-spray';bend=.28;}
  const target=field.mode==='upright'?UP:unit(add(mul(UP,up),mul(field.bearing,bend*field.strength))),side=field.side,reference=frameFromReference(target,side),variation=settings.tiers[tier].variation/100,coherence=field.mode==='upright'?1:field.strength,scatter=({large:.055,medium:.09,fine:.15})[tier]*variation*coherence;
  const axis=unit(add(target,add(mul(reference.x,(random()*2-1)*scatter),mul(reference.z,(random()*2-1)*scatter)))),roll=(random()*2-1)*({large:.10,medium:.18,fine:.28})[tier]*variation*coherence;
  return {axis,roll,pose,orientation:field.mode,facing:field.bearing,facingStrength:field.strength,frame:frameFromReference(axis,side,roll),parentTangent:tangent};
}
