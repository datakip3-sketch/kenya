import {authenticated,serverClient} from '../../../lib/supabase';
import {sessionNickname} from '../../../lib/session-nickname.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
export async function GET(req){
 try{
 const user=await authenticated(req);if(!user?.email_confirmed_at)return json({error:'Sign in required'},401);
 const url=new URL(req.url),site=url.searchParams.get('site');if(!site||!/^[a-f0-9-]{36}$/i.test(site))return json({error:'Invalid website'},400);
 const days=url.searchParams.get('days')==='1'?1:7,db=serverClient(),now=Date.now();
 const {data:owned,error}=await db.from('datakip_sites').select('id').eq('id',site).eq('owner_id',user.id).maybeSingle().abortSignal(AbortSignal.timeout(5000));
 if(error)return json({error:'Unable to verify access'},503);if(!owned)return json({error:'Only the website owner can view anonymous session journeys'},403);
 const {data:rows,error:readError,count}=await db.from('datakip_journeys').select('session_hash,first_at,last_at,entry_path,exit_path,pages,pageviews,events,event_counts',{count:'exact'}).eq('site_id',site).gte('last_at',new Date(now-days*86400000).toISOString()).order('last_at',{ascending:false}).limit(100).abortSignal(AbortSignal.timeout(8000));
 if(readError)return json({error:'Unable to load journeys'},503);
 // No session hash, visitor identity, network address, location or exact event times returned.
 const journeys=(rows||[]).map(r=>({nickname:sessionNickname(r.session_hash),entry:r.entry_path,exit:r.exit_path,pages:r.pages,pageviews:r.pageviews,events:r.events,eventCounts:r.event_counts,durationMinutes:r.pageviews+r.events>1?Math.round(Math.max(0,new Date(r.last_at)-new Date(r.first_at))/60000*10)/10:null,ended:now-new Date(r.last_at)>=1800000}));
 return json({journeys,count:count||0,days,configured:(process.env.DATAKIP_AUDIENCE_SECRET||'').length>=32,checkedAt:new Date().toISOString()});
 }catch{return json({error:'Journey report unavailable'},503);}
}
