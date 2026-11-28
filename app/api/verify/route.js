import {resolveTxt} from 'node:dns/promises';
import {COOLDOWN_MS,retryAfterSeconds} from '../../../lib/verification-retry.mjs';
import {authenticated,serverClient} from '../../../lib/supabase';
import {boundedText,validSite} from '../../../lib/integrations';
import {checkInstallation,installationMessage,checkVerificationFile,checkWordPressInstallation} from '../../../lib/check-installation.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
export async function POST(req){
 try{
  const user=await authenticated(req);if(!user||!user.email_confirmed_at)return json({error:'Verified sign-in required.'},401);
  let input;try{input=JSON.parse(await boundedText(req,1024));}catch{return json({error:'Invalid request.'},400);}
  const {id,method='script',recheck=false}=input||{};if(!validSite(id)||!['script','dns','file'].includes(method))return json({error:'Invalid site or verification method.'},400);
  const db=serverClient();const {data:s,error:readError}=await db.from('datakip_sites').select('id,domain,verification_token,verified_at,verification_method').eq('id',id).eq('owner_id',user.id).maybeSingle();
  if(readError)return json({error:'Could not load website.'},503);
  if(!s)return json({error:'Site not found.'},404);
  if(s.verified_at&&recheck===true){
   // Read-only public installation diagnosis, without revoking an existing verified domain.
   const now=new Date(),cutoff=new Date(now.getTime()-COOLDOWN_MS).toISOString();
   const {data:claimed,error:claimError}=await db.from('datakip_sites').update({last_install_check_at:now.toISOString()}).eq('id',id).eq('owner_id',user.id).or('last_install_check_at.is.null,last_install_check_at.lt.'+cutoff).select('id').maybeSingle();
   if(claimError)return json({error:'Could not start installation check.'},503);
   if(!claimed)return Response.json({ok:false,cooldown:true,retry_after:Math.ceil(COOLDOWN_MS/1000)},{status:429,headers:{'Cache-Control':'no-store','Retry-After':String(Math.ceil(COOLDOWN_MS/1000))}});
   const [homepage,wordpress]=await Promise.all([checkInstallation(s.domain,s.id),checkWordPressInstallation(s.domain,s.id)]);
   const diagnostics=[...homepage.diagnostics,...wordpress.diagnostics];
   const executable=homepage.diagnostics.some(x=>x.code==='script_found');
   const message=executable?'Tracker markup found in the public homepage. A real browser pageview is still required to confirm delivery.':homepage.found?'Tracker appears delayed or consent-managed. Check that it executes when permitted.':wordpress.found?'WordPress connection found, but executable tracker markup was not confirmed on the public homepage. Check the active theme, cache and plugin settings.':'Tracker markup could not be confirmed. Check the public page source and caches. A blocked server-side check does not prove that the tracker is missing.';
   return json({ok:true,verified_at:s.verified_at,method:s.verification_method||'dns',executable,wordpress_connected:wordpress.found,diagnostics,message,checked_at:new Date().toISOString()});
  }
  if(s.verified_at)return json({ok:true,verified_at:s.verified_at,method:s.verification_method||'dns'});
  const now=new Date(),cutoff=new Date(now.getTime()-COOLDOWN_MS).toISOString();
  // Atomically claim a cooldown, including across multiple server instances.
  const {data:claimed,error:claimError}=await db.from('datakip_sites').update({last_install_check_at:now.toISOString()}).eq('id',id).eq('owner_id',user.id).is('verified_at',null).or('last_install_check_at.is.null,last_install_check_at.lt.'+cutoff).select('id').maybeSingle();
  if(claimError)return json({error:'Could not start verification.'},503);
  if(!claimed){
   const {data:current,error}=await db.from('datakip_sites').select('verified_at,verification_method,last_install_check_at').eq('id',id).eq('owner_id',user.id).maybeSingle();
   if(error||!current)return json({error:'Could not read verification status.'},503);
   if(current.verified_at)return json({ok:true,verified_at:current.verified_at,method:current.verification_method||'dns'});
   const seconds=retryAfterSeconds(current.last_install_check_at);
   return Response.json({ok:false,pending:true,cooldown:true,retry_after:seconds,message:'A verification check is already scheduled or recently ran. The dashboard will retry automatically.'},{status:202,headers:{'Cache-Control':'no-store','Retry-After':String(seconds)}});
  }
  let found=false,result=null;
  if(method==='dns'){
   try{const rows=await resolveTxt('_datakip.'+s.domain);found=rows.some(row=>row.join('')==='datakip-verification='+s.verification_token);}catch{}
  }else if(method==='file'){
   result=await checkVerificationFile(s.domain,s.id,s.verification_token);found=result.found;
  }else{
   const [homepage,wordpress]=await Promise.all([checkInstallation(s.domain,s.id),checkWordPressInstallation(s.domain,s.id)]);
   result={found:homepage.found||wordpress.found,diagnostics:[...homepage.diagnostics,...wordpress.diagnostics]};found=result.found;
  }
  if(!found)return json({ok:false,pending:true,message:method==='dns'?'DNS TXT record not found.':method==='file'?'Verification file could not be confirmed. Upload the exact downloaded HTML file to the public website root and check that its HTTPS URL opens without redirecting.':installationMessage(result),diagnostics:result?.diagnostics||[],checked_at:new Date().toISOString()},200);
  const verifiedAt=new Date().toISOString();
  const {data:updated,error}=await db.from('datakip_sites').update({verified_at:verifiedAt,verification_method:method==='file'?'script':method}).eq('id',id).eq('owner_id',user.id).is('verified_at',null).select('verified_at,verification_method').maybeSingle();
  if(error)return json({error:'Could not save verification.'},503);
  if(!updated){const {data:current,error:refreshError}=await db.from('datakip_sites').select('verified_at,verification_method').eq('id',id).eq('owner_id',user.id).maybeSingle();if(refreshError||!current?.verified_at)return json({error:'Could not confirm website.'},503);return json({ok:true,verified_at:current.verified_at,method:current.verification_method||'dns'});}
  return json({ok:true,verified_at:updated.verified_at,method:updated.verification_method,message:method==='file'?'Domain verified using the public verification file. Visit your regular website to send a pageview.':result?.diagnostics.some(x=>x.code==='wordpress_connected')?'WordPress connected. Waiting for your first pageview.':result?installationMessage(result):'Domain verified using DNS.',diagnostics:result?.diagnostics||[],checked_at:new Date().toISOString()});
 }catch{return json({error:'Verification service is unavailable. Please try again.'},503);}
}
