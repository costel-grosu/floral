// Both the printed SVG and the panel texture use these same brush marks.
// Work in a normalized square so a new canvas still gets the whole wash.
function strokes({mode,wash,color:pink,shade}){
  let seed=94;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const cream='#fff0c8';
  const pale=wash==='leaf',deep=wash==='mauve';
  const stops=mode==='wash'?[[0,pink],[1,shade]]:[[0,wash?'#ffded0':pink],[pale?.48:deep?.23:.39,pink],[1,shade]];
  const marks=[];
  function mark(d,fill,opacity,foil=false){
    marks.push({d,fill,opacity:+opacity.toFixed(2),foil});
  }
  // Long translucent passes with a ragged leading edge and fine drag lines.
  function blade(x,y,w,h,fill,opacity,vertical){
    const point=(u,v)=>vertical?Math.round(x+v*w)+','+Math.round(y+u*h):Math.round(x+u*w)+','+Math.round(y+v*h);
    const tilt=(random()-.5)*.24;
    let d='M'+point(0,0);
    for(let i=1;i<=9;i++)d+='L'+point(i/9,tilt*i/9+random()*.026);
    for(let i=1;i<=24;i++)d+='L'+point(1-random()**3*.17-Math.abs(i/24-.5)**3*.5,i/24+tilt);
    d+='L'+point(0,.96)+'Z';
    mark(d,fill,opacity);
    for(let i=0;i<8;i++){
      const v=random(),u=random()*.45;
      mark('M'+point(u,v)+'L'+point(.83+random()*.23,v+tilt)+'L'+point(u,v+random()*.03)+'Z',fill,opacity*.9);
    }
  }
  for(let i=0;i<62;i++){
    const x=random()*1180-200,y=random()*1200-240,vertical=random()<.7;
    const t=(x*.34+y*.94)/1000;
    const fill=mode==='wash'?(t>.54?shade:pink):t<(pale?.49:deep?.1:.22)?cream:t>.77?shade:pink;
    blade(x,y,vertical?44+random()*218:180+random()*360,vertical?200+random()*350:30+random()*114,
      i%5===1&&mode!=='wash'?cream:fill,.055+random()*.19,vertical);
  }
  if(mode==='wash')return {stops,marks};
  // The paint is thinnest toward the top. Break up the edge of the
  // exposed leaf, with smaller, separate losses further down the panel.
  const edge=x=>(pale?315:deep?71:145)-x*.16+43*Math.cos(x*.023)+24*Math.sin(x*.044);
  let lip='M0,-100H1000',drift=0;
  for(let x=1000;x>=0;x-=2){
    drift=drift*.93+(random()-.5)*18;
    lip+='L'+x+','+Math.round(edge(x)+drift+random()**3*38);
  }
  mark(lip+'Z',cream,.98,true);
  for(let i=0;i<68;i++){
    const x=random()*1000,y=i<34?edge(x)+random()*83:random()*1000;
    const w=10+random()**2*(i<34?85:56),h=w*(.23+random()*.63);
    let d='',v=0;
    for(let u=0;u<w;u+=2){
      v=v*.95+(random()-.5)*8;
      const size=h*Math.sin(u/w*Math.PI)**.7*(.4+random()*.62);
      if(random()<.18)continue;
      const top=Math.round(y+v-random()*size),b=Math.round(y+v+random()*size);
      d+='M'+Math.round(x+u)+','+top+'l3,1v'+(b-top)+'l-4,-1Z';
    }
    mark(d,cream,.66+random()*.33,true);
  }
  // Broken glints left where a palette knife crosses a ridge of paint.
  for(let i=0;i<155;i++){
    const x=random()*1000,y=random()*1000,length=30+random()*165;
    const a=random()<.54?random()*.21:1.43+random()*.33,c=Math.cos(a),s=Math.sin(a);
    const point=(u,v)=>Math.round(x+c*u-s*v)+','+Math.round(y+s*u+c*v);
    let flakes='',line='',v=0;
    for(let u=0;u<length;u+=3){
      v+=random()*5-2.5;
      line+=(u?'L':'M')+point(u,v);
      if(random()<.36)continue;
      const p=v+(random()-.5)*random()*38,w=1+random()*6,h=1+random()**3*9;
      flakes+='M'+point(u,p)+'l'+Math.round(w)+',-1 -1,'+Math.round(h)+' -'+Math.round(w*.7)+',1Z';
    }
    const gold=i%2===0;
    mark(flakes,cream,gold?.96:.32,gold);
    mark(line+'l-1,1',cream,.26,gold);
  }
  return {marks,stops};
}

// SVG has no moving light. Sample the studio reflection as a gradient
// across the panel and mix it with the matte base at the selected sheen.
function goldGradient({lightAngle=0,sheen=24}){
  const shift=lightAngle*20,matte=[230,194,149];
  const stops=[[0,161,120,74],[.33,255,234,185],[.65,151,108,66],[.9,233,193,135],[1,143,96,55]];
  const colors=stops.map(([offset,...rgb])=>{
    const color=rgb.map((v,i)=>Math.round(matte[i]+(v-matte[i])*sheen/100));
    return `<stop offset="${offset}" stop-color="rgb(${color.join(',')})"/>`;
  });
  return `<linearGradient id="gold" gradientUnits="userSpaceOnUse" x1="${shift-110}" x2="${shift+900}" y2="430">${colors.join('')}</linearGradient>`;
}

export function groundSVG(palette,width,height,outline){
  const {marks,stops}=strokes(palette);
  const gradient=stops.map(([at,color])=>`<stop offset="${at}" stop-color="${color}"/>`).join('');
  const paths=marks.map(({d,fill,opacity,foil})=>`<path fill="${foil?'url(#gold)':fill}" opacity="${opacity}" d="${d}"/>`).join('');
  const gold=palette.mode==='gold'?goldGradient(palette):'';
  return `<defs><clipPath id="margin"><path d="${outline}"/></clipPath><linearGradient id="wash" x2="34%" y2="94%">${gradient}</linearGradient>${gold}</defs><g clip-path="url(#margin)"><g transform="translate(${-width/2} ${-height/2}) scale(${width/1000} ${height/1000})"><rect width="1000" height="1000" fill="url(#wash)"/>${paths}</g></g>`;
}

export function groundCanvases(palette){
  const {marks,stops}=strokes(palette);
  const layer=()=>{
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=1280;
    const ctx=canvas.getContext('2d'),scale=canvas.width/1000;
    ctx.scale(scale,scale);
    return ctx;
  };
  const ctx=layer(),mask=palette.mode==='gold'?layer():null;
  const gradient=ctx.createLinearGradient(0,0,340,940);
  for(const [at,color] of stops)gradient.addColorStop(at,color);
  ctx.fillStyle=gradient;
  ctx.fillRect(0,0,1000,1000);
  if(mask){
    mask.fillStyle='#00ff00';
    mask.fillRect(0,0,1000,1000);
    mask.fillStyle='#0034ff';
  }
  for(const {d,fill,opacity,foil} of marks){
    const path=new Path2D(d);
    ctx.fillStyle=foil?'#dfb881':fill;
    ctx.globalAlpha=opacity;ctx.fill(path);
    if(foil){mask.globalAlpha=opacity;mask.fill(path);}
  }
  return {paint:ctx.canvas,metal:mask?.canvas};
}
