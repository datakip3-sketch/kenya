// Server cooldown is shared across browser tabs and deployment instances.
export const COOLDOWN_MS=30000;
export const AUTO_INTERVAL_MS=35000;
export function retryAfterSeconds(last,now=Date.now()){
 const t=Date.parse(last||'');
 return Number.isFinite(t)?Math.max(1,Math.min(30,Math.ceil((t+COOLDOWN_MS-now)/1000))):30;
}
export function nextCheckAt({status=200,retryAfter,now=Date.now()}={}){
 if(status===202||status===429){
  const seconds=Number(retryAfter);
  return now+(Number.isFinite(seconds)&&seconds>0?Math.min(60,seconds)+2:35)*1000;
 }
 return now+(status>=500?60000:AUTO_INTERVAL_MS);
}
