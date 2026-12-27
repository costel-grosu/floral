// Offline CPU preview of actual Three.js meshes. This is not a browser capture
// and does not reproduce WebGL shadow maps, tone mapping or antialiasing.
import {writeFile} from 'node:fs/promises';
import {deflateSync} from 'node:zlib';
import * as THREE from '../vendor/three/build/three.module.js';

export async function renderSurfacePreview(scene,camera,path,width=720,height=800) {
  camera.aspect=width/height;camera.updateProjectionMatrix();camera.updateMatrixWorld();scene.updateMatrixWorld(true);
  const rgba=Buffer.alloc(width*height*4),depth=new Float32Array(width*height);depth.fill(Infinity);
  const background=scene.background?.isColor?scene.background.clone().convertLinearToSRGB():new THREE.Color().setRGB(235/255,236/255,230/255);for(let i=0;i<width*height;i++){rgba[i*4]=Math.round(background.r*255);rgba[i*4+1]=Math.round(background.g*255);rgba[i*4+2]=Math.round(background.b*255);rgba[i*4+3]=255;}
  const objects=[];scene.traverseVisible(o=>{if(o.isMesh&&!o.material.isShaderMaterial&&!o.material.isShadowMaterial)objects.push(o);});
  objects.sort((a,b)=>a.renderOrder-b.renderOrder);
  const light=new THREE.Vector3(-.45,.65,.85).normalize();let triangles=0;
  for(const object of objects){
    const geometry=object.geometry,p=geometry.attributes.position,index=geometry.index,material=object.material;
    if(!material.color)continue;
    const color=material.color.clone().convertLinearToSRGB(),world=[],screen=[];
    for(let i=0;i<p.count;i++){
      const v=new THREE.Vector3().fromBufferAttribute(p,i).applyMatrix4(object.matrixWorld),s=v.clone().project(camera);
      world.push(v);screen.push({x:(s.x*.5+.5)*width,y:(.5-s.y*.5)*height,z:s.z});
    }
    for(let i=0,n=index?index.count:p.count;i<n;i+=3){
      const ids=[0,1,2].map(j=>index?index.getX(i+j):i+j),a=screen[ids[0]],b=screen[ids[1]],c=screen[ids[2]];
      if([a,b,c].some(v=>v.z< -1||v.z>1))continue;
      const area=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);if(Math.abs(area)<1e-8)continue;
      const minX=Math.max(0,Math.floor(Math.min(a.x,b.x,c.x))),maxX=Math.min(width-1,Math.ceil(Math.max(a.x,b.x,c.x)));
      const minY=Math.max(0,Math.floor(Math.min(a.y,b.y,c.y))),maxY=Math.min(height-1,Math.ceil(Math.max(a.y,b.y,c.y)));
      if(minX>maxX||minY>maxY)continue;
      const A=world[ids[0]],B=world[ids[1]],C=world[ids[2]],normal=B.clone().sub(A).cross(C.clone().sub(A)).normalize();
      if(normal.dot(camera.position.clone().sub(A))<0)normal.negate();
      const shade=material.isMeshBasicMaterial?1:.48+.52*Math.max(0,normal.dot(light));
      const vertexColor=geometry.attributes.color;let faceColor=color;
      if(material.vertexColors&&vertexColor){const average=new THREE.Color(0,0,0);for(const id of ids){average.r+=vertexColor.getX(id)/3;average.g+=vertexColor.getY(id)/3;average.b+=vertexColor.getZ(id)/3;}faceColor=average.multiply(material.color).convertLinearToSRGB();}
      const rgb=[faceColor.r,faceColor.g,faceColor.b].map(v=>Math.round(Math.min(1,v*shade)*255));
      for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){
        const px=x+.5,py=y+.5,w1=((b.x-px)*(c.y-py)-(b.y-py)*(c.x-px))/area,w2=((c.x-px)*(a.y-py)-(c.y-py)*(a.x-px))/area,w3=1-w1-w2;
        if(w1<0||w2<0||w3<0)continue;
        const z=w1*a.z+w2*b.z+w3*c.z-(material.polygonOffset?1e-7:0),at=y*width+x;
        if(z>depth[at]+1e-8)continue;
        if(material.depthWrite!==false)depth[at]=z;
        for(let k=0;k<3;k++)rgba[at*4+k]=rgb[k];
      }
      triangles++;
    }
  }
  scene.traverseVisible(object=>{if(!object.isLineSegments)return;const p=object.geometry.attributes.position,color=object.material.color.clone().convertLinearToSRGB(),alpha=object.material.opacity??1;
    for(let i=0;i<p.count;i+=2){const a=new THREE.Vector3().fromBufferAttribute(p,i).applyMatrix4(object.matrixWorld).project(camera),b=new THREE.Vector3().fromBufferAttribute(p,i+1).applyMatrix4(object.matrixWorld).project(camera),ax=(a.x*.5+.5)*width,ay=(.5-a.y*.5)*height,bx=(b.x*.5+.5)*width,by=(.5-b.y*.5)*height,steps=Math.max(1,Math.ceil(Math.hypot(bx-ax,by-ay)));
      for(let j=0;j<=steps;j++){const t=j/steps,x=Math.round(ax+(bx-ax)*t),y=Math.round(ay+(by-ay)*t),z=a.z+(b.z-a.z)*t;if(x<0||x>=width||y<0||y>=height||z< -1||z>1)continue;const at=y*width+x;if(z>depth[at]+1e-6)continue;for(let k=0;k<3;k++)rgba[at*4+k]=Math.round(rgba[at*4+k]*(1-alpha)+[color.r,color.g,color.b][k]*255*alpha);}
    }
  });
  const rows=Buffer.alloc((width*4+1)*height);for(let y=0;y<height;y++)rgba.copy(rows,y*(width*4+1)+1,y*width*4,(y+1)*width*4);
  const crc=bytes=>{let c=0xffffffff;for(const byte of bytes){c^=byte;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;};
  const chunk=(type,data)=>{const name=Buffer.from(type),size=Buffer.alloc(4),sum=Buffer.alloc(4);size.writeUInt32BE(data.length);sum.writeUInt32BE(crc(Buffer.concat([name,data])));return Buffer.concat([size,name,data,sum]);};
  const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(width);ihdr.writeUInt32BE(height,4);ihdr[8]=8;ihdr[9]=6;
  await writeFile(path,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(rows)),chunk('IEND',Buffer.alloc(0))]));
  return {triangles,width,height};
}
