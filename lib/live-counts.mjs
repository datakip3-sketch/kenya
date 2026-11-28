// Realtime messages invalidate authoritative reports, never increment local totals.
// Isolated events refresh immediately; bursts coalesce to avoid duplicate requests.
let sequence=0;
export function watchCounts(db,siteId,refresh,onState=()=>{},options={}){
 const visible=()=>document.visibilityState==='visible';
 let closed=false,channel=null,pending=false,running=false,timer=null,poll=null,lastStart=-Infinity;
 const fallbackMs=options.fallbackMs??1000, minGap=options.minGapMs??150;let subscribed=false;
 function flush(){
  if(closed||running||!pending||!visible())return;
  const delay=Math.max(0,minGap-(Date.now()-lastStart));
  if(delay>0){if(timer===null)timer=setTimeout(()=>{timer=null;flush();},delay);return;}
  if(timer!==null){clearTimeout(timer);timer=null;}
  pending=false;running=true;lastStart=Date.now();
  // Start the request synchronously on the first notification; no debounce.
  (async()=>{try{await refresh();}catch{}finally{running=false;flush();}})();
 }
 function schedule(){if(closed)return;pending=true;flush();}
 function state(value){if(!closed)onState(value);}
 function onVisibility(){if(visible())schedule();}
 document.addEventListener('visibilitychange',onVisibility);
 const browser=typeof window==='undefined'?null:window;
 browser?.addEventListener('focus',onVisibility);browser?.addEventListener('online',onVisibility);
 try{
  channel=db.channel('dk-counts-'+siteId+'-'+(++sequence))
   .on('postgres_changes',{event:'INSERT',schema:'public',table:'datakip_counts',filter:'site_id=eq.'+siteId},schedule)
   .on('postgres_changes',{event:'UPDATE',schema:'public',table:'datakip_counts',filter:'site_id=eq.'+siteId},schedule)
   .subscribe(status=>{if(closed)return;subscribed=status==='SUBSCRIBED';state(subscribed?'live':'polling');if(status==='SUBSCRIBED')schedule();});
 }catch{state('polling');}
 // Even connected sockets may miss events. Poll visible views only.
 let lastBackup=Date.now();poll=setInterval(()=>{if(!visible())return;const interval=subscribed?Math.max(fallbackMs,5000):fallbackMs;if(Date.now()-lastBackup>=interval){lastBackup=Date.now();schedule();}},fallbackMs);
 schedule();
 return()=>{closed=true;clearTimeout(timer);clearInterval(poll);document.removeEventListener('visibilitychange',onVisibility);browser?.removeEventListener('focus',onVisibility);browser?.removeEventListener('online',onVisibility);if(channel)Promise.resolve(db.removeChannel(channel)).catch(()=>{});};
}
