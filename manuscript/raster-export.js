import {pageFormat} from './formats.js';

export async function manuscriptPNG(study,{createCanvas=()=>document.createElement('canvas'),createImage=()=>new Image(),urls=URL}={}){
  const format=pageFormat(study.settings),canvas=createCanvas();
  canvas.width=format.outputWidth;canvas.height=format.outputHeight;
  const address=urls.createObjectURL(new Blob([study.svg],{type:'image/svg+xml;charset=utf-8'}));
  try{
    const image=createImage();
    await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error('The page image could not be loaded.'));image.src=address;});
    const context=canvas.getContext('2d');if(!context)throw new Error('Canvas export is unavailable in this browser.');
    context.drawImage(image,0,0,canvas.width,canvas.height);
    return await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('The PNG could not be encoded.')),'image/png'));
  }finally{urls.revokeObjectURL(address);canvas.width=0;canvas.height=0;}
}
