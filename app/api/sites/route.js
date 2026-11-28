import {authenticated,serverClient,ServerConfigError} from '../../../lib/supabase';
import {boundedText} from '../../../lib/integrations';
import {json} from '../../../lib/access';
import {planLimits} from '../../../lib/plans';
export async function POST(req){
try{
 const u=await authenticated(req);if(!u)return json({error:'Your session could not be verified. Sign out and sign in again.'},401);
 if(!u.email_confirmed_at)return json({error:'Verify your email address before adding a website.'},403);
 let d;try{d=JSON.parse(await boundedText(req,1024))}catch{return json({error:'Invalid request'},400)}
 const name=typeof d?.name==='string'?d.name.trim():'',domain=typeof d?.domain==='string'?d.domain.trim().toLowerCase():'';
 if(!name||name.length>120||domain.length>253||!/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain))return json({error:'Invalid website details'},400);
 const p=planLimits();const admin=u.app_metadata?.datakip_role==='admin';const db=serverClient();
 const {data,error,status}=await db.rpc('datakip_create_site',{p_owner:u.id,p_name:name,p_domain:domain,p_free_limit:admin?0:p.free,p_pro_limit:admin?0:p.pro});
 if(error||!data){
  console.error('datakip_create_site failed',error?.code||'no_data',status);
  if(status===401||status===403||error?.code==='42501'||/invalid api key/i.test(error?.message||''))return json({error:'Supabase rejected the private server key. Check SUPABASE_SERVICE_ROLE_KEY in HCode.'},503);
  return json({error:'Unable to create website. Check the server connection and database permissions.'},503);
 }
 return data.error?json(data,409):json(data,201);
}catch(error){
 console.error('Website creation API failed',error?.name||'Error');
 if(error instanceof ServerConfigError)return json({error:error.message},503);
 return json({error:'Website creation service is unavailable. Check the server configuration.'},503);
}
}
