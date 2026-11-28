import {authenticated,serverClient} from '../../../../lib/supabase';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
export async function GET(req){
 try{
 const user=await authenticated(req);if(!user?.email_confirmed_at)return json({error:'Sign in required'},401);
 const site=new URL(req.url).searchParams.get('site');if(!site||!/^[a-f0-9-]{36}$/i.test(site))return json({error:'Invalid site'},400);
 const db=serverClient(),start=Date.now();
 const {data:s,error}=await db.from('datakip_sites').select('id,verified_at').eq('id',site).eq('owner_id',user.id).maybeSingle().abortSignal(AbortSignal.timeout(5000));
 if(error)return json({error:'Database unavailable'},503);if(!s)return json({error:'Site not found'},404);
 const [events,receipts]=await Promise.all([
 db.from('datakip_counts').select('minute,kind').eq('site_id',site).order('minute',{ascending:false}).limit(1).maybeSingle().abortSignal(AbortSignal.timeout(5000)),
 db.from('datakip_event_receipts').select('received_at').eq('site_id',site).order('received_at',{ascending:false}).limit(1).maybeSingle().abortSignal(AbortSignal.timeout(5000))]);
 if(events.error||receipts.error)return json({error:'Event database unavailable'},503);
 return json({ready:true,verified:!!s.verified_at,lastEvent:events.data?.minute||null,lastKind:events.data?.kind||null,lastReliableReceipt:receipts.data?.received_at||null,elapsedMs:Date.now()-start,checkedAt:new Date().toISOString()});
 }catch{return json({error:'Event service unavailable'},503);}
}
