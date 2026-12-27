import assert from 'node:assert/strict';
import {Blob} from 'node:buffer';
import {readFile} from 'node:fs/promises';
import {GrowthEngine} from '../src/engine.js';
import {captureStudy,restoreStudy,imagePreviews,describeStudy} from '../src/saved-study.js';
import {Bookshelf} from '../src/bookshelf.js';
import {StudyLibrary} from '../src/study-library.js';
import {memoryIndexedDB} from './library-backend.mjs';

const settings={presentation:{mode:'floating',depth:1.4,surface:'mobius',repeats:4,motifDetail:3},options:{heatmap:true,gradient:true},
  view:{position:[0,-80,250],target:[2,3,0],up:[0,1,0],zoom:1,near:10,far:650,minDistance:95,maxDistance:430,rotate:true},orbiting:true,selected:0,lastPhase:'choose'};
const sameData=(a,b,message)=>assert.equal(JSON.stringify(a),JSON.stringify(b),message);

function makeDocument(html){
  const document={};
  class Element{
    constructor(){this.value='';this.textContent='';this.hidden=false;this.disabled=false;this.children=[];this.listeners={};this.open=false;this.classes=new Set();this.classList={toggle:(name,on)=>on?this.classes.add(name):this.classes.delete(name)};}
    append(...children){this.children.push(...children);}replaceChildren(...children){this.children=children;}
    setAttribute(name,value){this[name]=value;}removeAttribute(name){delete this[name];}
    addEventListener(name,fn){this.listeners[name]=fn;}focus(){document.activeElement=this;}
    showModal(){this.open=true;}close(){if(this.open){this.open=false;this.listeners.close?.();}}
    getBoundingClientRect(){return {left:20,top:20,right:800,bottom:600};}
  }
  const nodes=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Element()]));
  document.getElementById=id=>{assert.ok(nodes.has(id),`Missing shelf element: ${id}`);return nodes.get(id);};document.createElement=()=>new Element();
  return {document,nodes};
}

export async function runBookshelfTests(){
  const engine=new GrowthEngine({pattern:'iris',aspect:.78,canvasSize:1.5,variety:3,cell:.8});
  const tested=new Set();
  for(let i=0;i<300&&tested.size<5;i++){
    const key=engine.phase+(engine.phase==='commit'?(engine.proposal?':accepted':':rejected'):'');
    if(!tested.has(key)){
      const snapshot=captureStudy(engine,settings),restored=restoreStudy(snapshot).engine,original=JSON.stringify(snapshot);
      for(let j=0;j<20;j++){engine.advance();restored.advance();}
      assert.equal(JSON.stringify(restored.serialize()),JSON.stringify(engine.serialize()),`saved ${key} resumes exactly`);
      assert.equal(JSON.stringify(snapshot),original,'a snapshot remains independent as growth continues');tested.add(key);
    }else engine.advance();
  }
  assert.equal(tested.size,5,'exercise measure, choose, propose and both commit outcomes');
  const snapshot=captureStudy(engine,settings),summary=describeStudy(snapshot),preview=new Blob(['preview'],{type:'image/png'}),thumbnail=new Blob(['thumbnail'],{type:'image/png'});
  const entry={id:'one',title:'Night garden',createdAt:100,summary,snapshot,preview,thumbnail,previewKind:'view'};
  sameData(restoreStudy(snapshot).presentation,settings.presentation);sameData(restoreStudy(snapshot).view,settings.view);assert.equal(summary.canvasSize,1.5);
  const factory=memoryIndexedDB(),store=new StudyLibrary(factory,'test-shelf');
  await store.save(entry);const reopened=new StudyLibrary(factory,'test-shelf');
  const loaded=await reopened.get('one');sameData(loaded.snapshot,snapshot);assert.equal(await loaded.preview.text(),'preview');
  const covers=await reopened.list();assert.equal(covers.length,1);assert.equal(covers[0].snapshot,undefined,'shelf listings do not load full geometry');assert.equal(covers[0].preview,undefined,'shelf listings load only small thumbnails');
  assert.equal(await reopened.rename('one','Moon garden'),true);assert.equal((await store.get('one')).title,'Moon garden');assert.equal(await reopened.rename('missing','Unknown'),false);
  factory.failure=Object.assign(new Error('Storage quota reached'),{name:'QuotaExceededError'});
  await assert.rejects(store.save({...entry,id:'failed'}),{name:'QuotaExceededError'});assert.equal(await store.get('failed'),null,'failed writes leave no partial cover or study');assert.equal((await store.list()).length,1);
  await store.remove('one');assert.equal(await reopened.get('one'),null);await assert.rejects(new StudyLibrary(null).list(),/storage is unavailable/);

  // Both image buffers must be copied before asynchronous encoding starts.
  const calls=[],encoders=[],source={width:2400,height:1200};
  const images=imagePreviews(source,{createElement:()=>({getContext:()=>({drawImage:(...args)=>calls.push(args)}),toBlob:callback=>encoders.push(callback)})});
  assert.equal(calls.length,2);assert.equal(calls[0][3],1600);assert.equal(calls[0][4],800);assert.equal(calls[1][3],280);
  encoders[0](preview);encoders[1](thumbnail);assert.equal((await images).preview,preview);

  const html=await readFile(new URL('../index.html',import.meta.url),'utf8'),{document,nodes}=makeDocument(html),liveUrls=new Set();let serial=0,opened=null,captures=0;
  const urls={createObjectURL:()=>{const url=`blob:${++serial}`;liveUrls.add(url);return url;},revokeObjectURL:url=>liveUrls.delete(url)};
  const callbacks={document,store,urls,makeId:()=>`saved-${serial}`,capture:async()=>{captures++;return {snapshot:structuredClone(snapshot),preview,thumbnail,previewKind:'view'};},open:value=>{opened=restoreStudy(value);}};
  const shelf=new Bookshelf(callbacks);await shelf.init();assert.equal(nodes.get('shelf-empty').hidden,false);
  nodes.get('shelf-name').value='  Copper & jade  ';await nodes.get('shelf-save').onclick();assert.equal(captures,1);assert.equal(nodes.get('shelf-count').textContent,'01');assert.equal(nodes.get('shelf-empty').hidden,true);
  await nodes.get('shelf-list').children[0].onclick();assert.equal(nodes.get('shelf-dialog').open,true);assert.equal(nodes.get('saved-title').value,'Copper & jade');assert.equal(liveUrls.size,2);
  nodes.get('saved-title').value='A new title';await nodes.get('saved-rename').onclick();assert.equal(nodes.get('shelf-list').children[0].children[1].textContent,'A new title');assert.equal(liveUrls.size,2,'renaming releases obsolete thumbnail URLs');
  await nodes.get('saved-open').onclick();assert.equal(nodes.get('shelf-dialog').open,false);assert.equal(liveUrls.size,1,'closing releases the expanded image');sameData(opened.presentation,settings.presentation);assert.equal(nodes.get('shelf-name').value,'A new title');
  await nodes.get('shelf-list').children[0].onclick();await nodes.get('saved-delete').onclick();assert.equal(nodes.get('shelf-count').textContent,'00');assert.equal(nodes.get('shelf-undo').hidden,false);assert.equal(liveUrls.size,0);
  await nodes.get('shelf-undo').onclick();assert.equal(nodes.get('shelf-count').textContent,'01');assert.equal(nodes.get('shelf-undo').hidden,true);
  factory.failure=Object.assign(new Error('No more storage'),{name:'QuotaExceededError'});await nodes.get('shelf-save').onclick();assert.match(nodes.get('shelf-status').textContent,/storage is full/);assert.equal(nodes.get('shelf-count').textContent,'01');assert.equal(nodes.get('shelf-save').disabled,false);
  const next=makeDocument(html),afterReload=new Bookshelf({...callbacks,document:next.document,store:new StudyLibrary(factory,'test-shelf')});await afterReload.init();assert.equal(next.nodes.get('shelf-list').children.length,1,'a new shelf instance loads the stored collection');
  return ['detached snapshots resume every growth phase and preserve surface, camera and detail settings','IndexedDB adapter commits cover and geometry together, handles failure, rename and reopen','thumbnails copy the rendered frame before asynchronous encoding','bookshelf save, expand, restore, rename, delete, undo and reload; image URLs are released'];
}
if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('bookshelf.test.mjs'))console.log((await runBookshelfTests()).join('\n'));
