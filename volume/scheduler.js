export function demandLoop({update=()=>{},render,request=callback=>globalThis.requestAnimationFrame(callback),cancel=id=>globalThis.cancelAnimationFrame(id)}){
  let pending=null,disposed=false;
  const invalidate=()=>{if(disposed||pending!==null)return;pending=request(()=>{pending=null;if(disposed)return;update();render();});};
  return {invalidate,get pending(){return pending;},dispose(){disposed=true;if(pending!==null)cancel(pending);pending=null;}};
}
