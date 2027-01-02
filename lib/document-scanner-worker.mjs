// One scanner-local worker. No persistence, network I/O, or logs.
// Bump immutable worker/engine URL and exact SW precache assets together on changes.
let worker=null,active=null,timer=null,disabled=false,counter=0,started=0,idleTimer=null;
const queue=[];
const cancelError=()=>Error("Scan cancelled");
const unavailable=()=>Error("Scanner worker unavailable");
function release(){
  if(timer){clearInterval(timer);timer=null;}
  if(idleTimer){clearTimeout(idleTimer);idleTimer=null;}
  worker?.terminate();worker=null;
}
function finish(result,error,restart=false){
  if(!active)return;
  const job=active;active=null;
  if(timer){clearInterval(timer);timer=null;}
  if(restart)release();
  if(job.cancelled())job.reject(cancelError());
  else if(error||!result)job.reject(error||unavailable());else job.resolve(result);
  dispatch();
}
function failWorker(){
  disabled=true;
  finish(undefined,unavailable(),true);
  release();
  while(queue.length)queue.shift().reject(unavailable());
}
function setup(){
  if(worker)return true;
  if(disabled||typeof Worker==="undefined"||typeof window==="undefined")return false;
  try{
    worker=new Worker("/scanner-assets/engine-worker-v1.js",{type:"module",name:"bece-scanner-local"});
    worker.onmessage=e=>{
      if(!active||e.data?.id!==active.id)return;
      const r=e.data?.result;
      if(e.data?.ok===true&&r?.blob instanceof Blob&&Number.isInteger(r.width)&&Number.isInteger(r.height)&&r.width>0&&r.height>0&&r.width<=2200&&r.height<=2200)finish(r);
      else finish(undefined,unavailable(),true);
    };
    worker.onerror=e=>{e.preventDefault();failWorker();};
    worker.onmessageerror=()=>failWorker();
    return true;
  }catch{disabled=true;return false;}
}
function dispatch(){
  if(active)return;
  if(idleTimer){clearTimeout(idleTimer);idleTimer=null;}
  while(queue.length){
    const next=queue.shift();
    if(next.cancelled()){next.reject(cancelError());continue;}
    if(!setup()){next.reject(unavailable());continue;}
    active=next;started=Date.now();
    try{worker.postMessage({id:next.id,job:next.job});}
    catch{finish(undefined,unavailable(),true);return;}
    timer=setInterval(()=>{
      if(active?.cancelled()){finish(undefined,cancelError(),true);}
      else if(active&&Date.now()-started>30_000){disabled=true;finish(undefined,unavailable(),true);}
    },40);
    return;
  }
  if(worker)idleTimer=setTimeout(()=>release(),12_000);
}
export function localScannerWorker(job,cancelled=()=>false){
  if(cancelled())return Promise.reject(cancelError());
  if(disabled||typeof Worker==="undefined"||typeof window==="undefined")return Promise.reject(unavailable());
  // Remove obsolete previews; can't keep an unbounded pile of heavy jobs.
  for(let i=queue.length-1;i>=0;i--)if(queue[i].cancelled()){queue[i].reject(cancelError());queue.splice(i,1);}
  if(queue.length>=2)return Promise.reject(unavailable());
  return new Promise((resolve,reject)=>{
    queue.push({id:++counter,job,cancelled,resolve,reject});
    if(active?.cancelled())finish(undefined,cancelError(),true);else dispatch();
  });
}
