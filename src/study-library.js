const DATABASE='floral-bookshelf',VERSION=1;

export class StudyLibrary {
  constructor(factory=globalThis.indexedDB,name=DATABASE){this.factory=factory;this.name=name;this.opening=null;}
  open(){
    if(this.opening)return this.opening;
    this.opening=new Promise((resolve,reject)=>{
      if(!this.factory){reject(new Error('Browser storage is unavailable. Allow site storage and try again.'));return;}
      const request=this.factory.open(this.name,VERSION);let blocked=false;
      request.onupgradeneeded=()=>{const db=request.result;for(const name of ['covers','studies'])if(!db.objectStoreNames.contains(name))db.createObjectStore(name,{keyPath:'id'});};
      request.onerror=()=>reject(request.error);
      request.onblocked=()=>{blocked=true;reject(new Error('Close other Floral tabs, then try saving again.'));};
      request.onsuccess=()=>{
        const db=request.result;if(blocked){db.close();return;}
        db.onversionchange=()=>{db.close();this.opening=null;};resolve(db);
      };
    }).catch(error=>{this.opening=null;throw error;});
    return this.opening;
  }
  async transaction(names,mode,work){
    const db=await this.open();return new Promise((resolve,reject)=>{
      const transaction=db.transaction(names,mode);let value;
      transaction.oncomplete=()=>resolve(value);transaction.onabort=()=>reject(transaction.error||new Error('The saved study could not be stored.'));
      transaction.onerror=()=>{}; // The abort event reports the final transaction outcome.
      try{work(transaction,result=>{value=result;});}catch(error){transaction.abort();reject(error);}
    });
  }
  list(){return this.transaction(['covers'],'readonly',(tx,set)=>{
    const request=tx.objectStore('covers').getAll();request.onsuccess=()=>set(request.result.sort((a,b)=>b.createdAt-a.createdAt||b.id.localeCompare(a.id)));
  });}
  get(id){return this.transaction(['covers','studies'],'readonly',(tx,set)=>{
    let cover,study,remaining=2;const finish=()=>{if(--remaining===0)set(cover&&study?{...cover,...study}:null);};
    const a=tx.objectStore('covers').get(id),b=tx.objectStore('studies').get(id);
    a.onsuccess=()=>{cover=a.result;finish();};b.onsuccess=()=>{study=b.result;finish();};
  });}
  save(entry){return this.transaction(['covers','studies'],'readwrite',tx=>{
    const {snapshot,preview,...cover}=entry;
    tx.objectStore('covers').put(cover);tx.objectStore('studies').put({id:entry.id,snapshot,preview});
  });}
  rename(id,title){return this.transaction(['covers'],'readwrite',(tx,set)=>{
    const store=tx.objectStore('covers'),request=store.get(id);
    request.onsuccess=()=>{if(!request.result){set(false);return;}store.put({...request.result,title});set(true);};
  });}
  remove(id){return this.transaction(['covers','studies'],'readwrite',tx=>{tx.objectStore('covers').delete(id);tx.objectStore('studies').delete(id);});}
}
