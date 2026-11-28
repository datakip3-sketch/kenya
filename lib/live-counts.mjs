// Subscribe only to the selected site's RLS-protected aggregate counts.
// Fetch authoritative totals rather than summing possibly duplicated messages.
let sequence=0;
export function watchCounts(db,siteId,refresh,onState=()=>{},options={}){
 const visible=()=>document.visibilityState==='visible';
 let closed=false,channel=null,connected=false,pending=false,running=false,timer=null,poll=null,lastStart=0;
 const fallbackMs=options.fallbackMs||3000;
 function schedule(){
  if(closed)return;pending=true;
  if(running||timer||!visible())return;
  timer=setTimeout(async()=>{
   timer=null;if(closed||!visible())return;
   if(!pending)return;pending=false;running=true;lastStart=Date.now();
   try{await refresh();}catch{}finally{running=false;if(pending)schedule();}
  },Math.max(0,1000-(Date.now()-lastStart)));
 }
 function state(value){if(!closed)onState(value);}
 function onVisibility(){if(visible())schedule();}
 document.addEventListener('visibilitychange',onVisibility);
 try{
  channel=db.channel('dk-counts-'+siteId+'-'+(++sequence))
   .on('postgres_changes',{event:'INSERT',schema:'public',table:'datakip_counts',filter:'site_id=eq.'+siteId},schedule)
   .on('postgres_changes',{event:'UPDATE',schema:'public',table:'datakip_counts',filter:'site_id=eq.'+siteId},schedule)
   .subscribe(status=>{if(closed)return;connected=status==='SUBSCRIBED';state(connected?'live':'polling');if(connected)schedule();});
 }catch{state('polling');}
 // Poll even with a connected socket: SUBSCRIBED does not guarantee each event arrived.
 // Only one request is allowed in flight and hidden tabs do not poll.
 poll=setInterval(()=>{schedule();},fallbackMs);
 schedule();
 return()=>{closed=true;clearTimeout(timer);clearInterval(poll);document.removeEventListener('visibilitychange',onVisibility);if(channel)Promise.resolve(db.removeChannel(channel)).catch(()=>{});};
}
