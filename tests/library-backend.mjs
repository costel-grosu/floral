// Minimal asynchronous IndexedDB test double. Transactions clone their stores
// and publish only on completion, including injected write failures.
export function memoryIndexedDB(){
  const databases=new Map();const factory={failure:null};
  factory.open=name=>{
    const request={};queueMicrotask(()=>{
      const fresh=!databases.has(name),stores=databases.get(name)||new Map();databases.set(name,stores);
      const db={objectStoreNames:{contains:n=>stores.has(n)},createObjectStore(n){stores.set(n,new Map());},close(){},
        transaction(names,mode){
          const working=new Map(names.map(n=>[n,new Map(stores.get(n))]));let pending=0,ended=false;
          const tx={error:null,abort(){if(ended)return;ended=true;tx.onabort?.();},
            objectStore(n){
              if(!working.has(n))throw new Error('Store is outside this transaction');
              const requestFor=(action,key,value)=>{
                const request={};pending++;const copy=value===undefined?undefined:structuredClone(value);
                queueMicrotask(()=>{
                  if(ended)return;
                  if(factory.failure&&action==='put'&&n==='studies'){tx.error=factory.failure;factory.failure=null;request.error=tx.error;request.onerror?.();tx.onerror?.();tx.abort();return;}
                  const store=working.get(n);
                  if(action==='get')request.result=structuredClone(store.get(key));
                  if(action==='getAll')request.result=structuredClone([...store.values()]);
                  if(action==='put'){store.set(copy.id,copy);request.result=copy.id;}
                  if(action==='delete')store.delete(key);
                  request.onsuccess?.();pending--;queueMicrotask(complete);
                });return request;
              };
              return {get:id=>requestFor('get',id),getAll:()=>requestFor('getAll'),put:value=>requestFor('put',null,value),delete:id=>requestFor('delete',id)};
            }
          };
          const complete=()=>{if(ended||pending)return;ended=true;if(mode==='readwrite')for(const [n,data] of working)stores.set(n,data);tx.oncomplete?.();};
          queueMicrotask(complete);return tx;
        }};
      request.result=db;if(fresh)request.onupgradeneeded?.();request.onsuccess?.();
    });return request;
  };
  return factory;
}
