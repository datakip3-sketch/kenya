// Only notify for committed pageview changes belonging to allowed sites.
// No initial report replay and no visitor identity.
export function pageviewNotifier(allowed){
 const seen=new Map();
 return payload=>{
  const row=payload?.new;
  if(!row||row.kind!=='pageview'||!allowed.has(row.site_id)||!['INSERT','UPDATE'].includes(payload.eventType))return false;
  const count=Number(row.count);
  if(!Number.isSafeInteger(count)||count<=0)return false;
  const prior=Number(payload.old?.count);
  if(payload.eventType==='UPDATE'&&Number.isFinite(prior)&&prior>=count)return false;
  const key=JSON.stringify([row.site_id,row.minute,row.kind,row.path,row.source,row.campaign,row.country,row.region,row.town,row.device]);
  if(seen.has(key)&&seen.get(key)>=count)return false;
  seen.set(key,count);
  if(seen.size>512)seen.delete(seen.keys().next().value);
  return true;
 };
}
