import {StudyLibrary} from './study-library.js';
import {describeStudy} from './saved-study.js';

export class Bookshelf {
  constructor({capture,open,document=globalThis.document,store=new StudyLibrary(),urls=globalThis.URL,makeId=()=>globalThis.crypto?.randomUUID?.()||`${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`}){
    Object.assign(this,{capture,open,document,store,urls,makeId});this.cardUrls=[];this.cards=new Map();this.previewUrl=null;this.entry=null;this.removed=null;this.busy=false;
    this.nodes={};for(const id of ['shelf-save','shelf-name','shelf-list','shelf-empty','shelf-count','shelf-status','shelf-undo','shelf-dialog','shelf-close','saved-image','saved-title','saved-details','saved-caption','saved-open','saved-rename','saved-delete','saved-status'])this.nodes[id]=document.getElementById(id);
    const n=this.nodes;
    n['shelf-save'].onclick=()=>this.save();n['shelf-name'].onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();this.save();}};
    n['shelf-close'].onclick=()=>n['shelf-dialog'].close();
    n['shelf-dialog'].addEventListener('close',()=>{const id=this.entry?.id;this.releasePreview();this.entry=null;(this.cards.get(id)||n['shelf-save']).focus();});
    n['shelf-dialog'].addEventListener('click',e=>{if(e.target!==n['shelf-dialog'])return;const r=n['shelf-dialog'].getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)n['shelf-dialog'].close();});
    n['saved-open'].onclick=()=>this.openSaved();n['saved-rename'].onclick=()=>this.rename();n['saved-delete'].onclick=()=>this.remove();n['shelf-undo'].onclick=()=>this.undo();
    n['saved-title'].onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();this.rename();}};
  }
  setBusy(value){this.busy=value;for(const id of ['shelf-save','saved-open','saved-rename','saved-delete','shelf-undo'])this.nodes[id].disabled=value;}
  status(message,error=false){this.nodes['shelf-status'].textContent=message;this.nodes['shelf-status'].classList.toggle('is-error',error);if(this.nodes['shelf-dialog'].open)this.nodes['saved-status'].textContent=message;}
  fail(error){this.status(error?.name==='QuotaExceededError'?'Browser storage is full. Remove an older study or export this one as JSON.':error?.message||'The bookshelf could not be updated. Please try again.',true);}
  async init(){this.setBusy(true);try{await this.refresh();this.status('Saved on this browser. Click a cover to expand.');}catch(error){this.fail(error);}finally{this.setBusy(false);}}
  async refresh(){
    const entries=await this.store.list(),n=this.nodes;
    for(const url of this.cardUrls)this.urls.revokeObjectURL(url);this.cardUrls=[];this.cards.clear();n['shelf-list'].replaceChildren();
    n['shelf-count'].textContent=String(entries.length).padStart(2,'0');n['shelf-empty'].hidden=entries.length>0;
    for(const entry of entries){
      const card=this.document.createElement('button'),cover=this.document.createElement('span'),image=this.document.createElement('img'),title=this.document.createElement('span'),detail=this.document.createElement('span');
      card.type='button';card.className='saved-card';card.setAttribute('aria-label',`Expand ${entry.title}`);card.setAttribute('aria-haspopup','dialog');
      cover.className='saved-cover';image.alt='';image.loading='lazy';const url=this.urls.createObjectURL(entry.thumbnail);this.cardUrls.push(url);image.src=url;cover.append(image);
      title.className='saved-card-title';title.textContent=entry.title;detail.className='saved-card-detail';detail.textContent=`${entry.summary.surface} · ${entry.summary.events} events`;
      card.append(cover,title,detail);card.onclick=()=>this.expand(entry.id);this.cards.set(entry.id,card);n['shelf-list'].append(card);
    }
  }
  async save(){
    if(this.busy)return;this.setBusy(true);this.status('Saving this combination…');
    const title=this.nodes['shelf-name'].value.trim().slice(0,100),createdAt=Date.now();
    try{
      const capture=await this.capture(),summary=describeStudy(capture.snapshot);
      const entry={...capture,id:this.makeId(),createdAt,summary,title:title||`${summary.name} · ${new Date(createdAt).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}`};
      await this.store.save(entry);this.nodes['shelf-name'].value='';await this.refresh();this.status(`Saved “${entry.title}”. Click its cover to expand.`);
    }catch(error){this.fail(error);}finally{this.setBusy(false);}
  }
  releasePreview(){if(this.previewUrl){this.urls.revokeObjectURL(this.previewUrl);this.previewUrl=null;}this.nodes['saved-image'].removeAttribute('src');}
  async expand(id){
    if(this.busy)return;this.setBusy(true);
    try{
      const entry=await this.store.get(id);if(!entry)throw new Error('This study was removed. Save another combination to refresh the shelf.');
      this.entry=entry;this.releasePreview();const n=this.nodes;this.previewUrl=this.urls.createObjectURL(entry.preview);n['saved-image'].src=this.previewUrl;n['saved-image'].alt=entry.title;
      n['saved-title'].value=entry.title;n['saved-details'].textContent=`${entry.summary.description} · ${entry.summary.events} events · ${entry.summary.done?'Complete':'In progress'}`;
      n['saved-caption'].textContent=`${entry.previewKind==='drawing'?'Flat drawing preview':'Saved view'} · ${new Date(entry.createdAt).toLocaleString()}`;
      n['saved-status'].textContent='';
      n['shelf-dialog'].showModal();
    }catch(error){this.fail(error);}finally{this.setBusy(false);}
  }
  async openSaved(){
    if(this.busy||!this.entry)return;this.setBusy(true);const entry=this.entry;
    try{await this.open(entry.snapshot);this.nodes['shelf-name'].value=entry.title;this.nodes['shelf-dialog'].close();this.status(`Opened “${entry.title}”. Save again to keep a new version.`);}catch(error){this.fail(error);}finally{this.setBusy(false);}
  }
  async rename(){
    if(this.busy||!this.entry)return;const title=this.nodes['saved-title'].value.trim().slice(0,100);if(!title){this.nodes['saved-title'].focus();return;}
    this.setBusy(true);const entry=this.entry;
    try{if(!await this.store.rename(entry.id,title))throw new Error('This saved study is no longer available.');entry.title=title;this.nodes['saved-image'].alt=title;await this.refresh();this.status(`Renamed to “${title}”.`);}catch(error){this.fail(error);}finally{this.setBusy(false);}
  }
  async remove(){
    if(this.busy||!this.entry)return;this.setBusy(true);const entry=this.entry;
    try{await this.store.remove(entry.id);this.removed=entry;this.nodes['shelf-dialog'].close();await this.refresh();this.nodes['shelf-undo'].hidden=false;this.status(`Removed “${entry.title}”.`);}catch(error){this.fail(error);}finally{this.setBusy(false);}
  }
  async undo(){
    if(this.busy||!this.removed)return;this.setBusy(true);
    try{await this.store.save(this.removed);await this.refresh();this.status(`Restored “${this.removed.title}”.`);this.removed=null;this.nodes['shelf-undo'].hidden=true;}catch(error){this.fail(error);}finally{this.setBusy(false);}
  }
}
