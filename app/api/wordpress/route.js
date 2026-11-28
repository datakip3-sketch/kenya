import {authenticated,serverClient,privateKey} from '../../../lib/supabase';
import {boundedText,validSite} from '../../../lib/integrations';
import {issuePairing,readPairing} from '../../../lib/wordpress-pairing.mjs';
import {COOLDOWN_MS,retryAfterSeconds} from '../../../lib/verification-retry.mjs';
import {checkInstallation,installationMessage} from '../../../lib/check-installation.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
function canonical(value){return typeof value==='string'?value.trim().toLowerCase().replace(/^www\./,'').replace(/\.$/,''):'';}
export async function POST(req){
 try{
  let input;try{input=JSON.parse(await boundedText(req,2048));}catch{return json({error:'Invalid request.'},400);}
  if(!input||!['issue','check'].includes(input.action))return json({error:'Invalid action.'},400);
  if(input.action==='issue'){
   const user=await authenticated(req);if(!user||!user.email_confirmed_at)return json({error:'Verified sign-in required.'},401);
   if(!validSite(input.id))return json({error:'Invalid website ID.'},400);
   const db=serverClient();const {data:s,error}=await db.from('datakip_sites').select('id').eq('id',input.id).eq('owner_id',user.id).maybeSingle();
   if(error)return json({error:'Could not load website.'},503);
   if(!s)return json({error:'Website not found.'},404);
   return json(issuePairing(s.id,privateKey()));
  }
  const pair=readPairing(input.code,privateKey());
  if(!pair)return json({error:'Setup code is invalid or expired. Generate a new code in DataKip.'},401);
  const db=serverClient();const {data:s,error}=await db.from('datakip_sites').select('id,domain,verified_at,verification_method').eq('id',pair.id).maybeSingle();
  if(error)return json({error:'Could not load website.'},503);
  if(!s)return json({error:'Website not found.'},404);
  if(canonical(input.domain)!==canonical(s.domain))return json({error:'WordPress domain does not match the website registered in DataKip.'},403);
  if(s.verified_at)return json({ok:true,verified_at:s.verified_at,method:s.verification_method||'dns',already_verified:true});
  const now=new Date(),cutoff=new Date(now.getTime()-COOLDOWN_MS).toISOString();
  const {data:claimed,error:claimError}=await db.from('datakip_sites').update({last_install_check_at:now.toISOString()}).eq('id',s.id).is('verified_at',null).or('last_install_check_at.is.null,last_install_check_at.lt.'+cutoff).select('id').maybeSingle();
  if(claimError)return json({error:'Could not start verification.'},503);
  if(!claimed){
   const {data:current,error}=await db.from('datakip_sites').select('verified_at,verification_method,last_install_check_at').eq('id',s.id).maybeSingle();
   if(error||!current)return json({error:'Could not read verification status.'},503);
   if(current.verified_at)return json({ok:true,verified_at:current.verified_at,method:current.verification_method||'dns',already_verified:true});
   const seconds=retryAfterSeconds(current.last_install_check_at);
   return Response.json({ok:false,pending:true,cooldown:true,retry_after:seconds,message:'A check recently ran. Use the DataKip dashboard to see the result and automatic retry.'},{status:202,headers:{'Cache-Control':'no-store','Retry-After':String(seconds)}});
  }
  const result=await checkInstallation(s.domain,s.id);const {found}=result;
  if(!found)return json({ok:false,pending:true,message:installationMessage(result),diagnostics:result.diagnostics});
  const verifiedAt=new Date().toISOString();
  const {data:updated,error:writeError}=await db.from('datakip_sites').update({verified_at:verifiedAt,verification_method:'script'}).eq('id',s.id).is('verified_at',null).select('verified_at,verification_method').maybeSingle();
  if(writeError)return json({error:'Could not save verification.'},503);
  if(!updated){const {data:current,error:refreshError}=await db.from('datakip_sites').select('verified_at,verification_method').eq('id',s.id).maybeSingle();if(refreshError||!current?.verified_at)return json({error:'Unable to confirm website.'},503);return json({ok:true,verified_at:current.verified_at,method:current.verification_method||'dns'});}
  return json({ok:true,verified_at:updated.verified_at,method:updated.verification_method,message:installationMessage(result),diagnostics:result.diagnostics});
 }catch{return json({error:'WordPress connection service unavailable. Try again.'},503);}
}
