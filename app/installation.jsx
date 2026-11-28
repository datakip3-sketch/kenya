'use client';
import {useState,useEffect,useRef} from 'react';
import {Icon} from './panel-shell';
export default function Installation({site,db,script,onVerified}){
 const [busy,setBusy]=useState(false),[status,setStatus]=useState(''),[last,setLast]=useState(null),[copied,setCopied]=useState(false);
 const running=useRef(false),alive=useRef(true),latest=useRef(onVerified);latest.current=onVerified;
 useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
 async function check(method='script',automatic=false){
  if(running.current||site.verified_at)return;
  running.current=true;setBusy(true);if(!automatic)setStatus('Checking installation…');
  try{
   const {data}=await db.auth.getSession();if(!data?.session)throw Error('Sign in again before checking installation.');
   const r=await fetch('/api/verify',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+data.session.access_token},body:JSON.stringify({id:site.id,method})});
   const d=await r.json().catch(()=>({}));if(!alive.current)return;
   if(!r.ok){if(!automatic||r.status!==429)setStatus(d.error||'Unable to check installation.');return;}
   if(d.ok){setStatus('Installation verified. Traffic collection is now enabled.');latest.current(d);}
   else setStatus(d.message||'Waiting for installation.');
  }catch(e){if(alive.current)setStatus(e.message||'Unable to check installation.');}
  finally{running.current=false;if(alive.current)setBusy(false);}
 }
 useEffect(()=>{
  if(site.verified_at)return;
  const timer=setInterval(()=>{if(document.visibilityState==='visible')check('script',true)},60000);
  // Avoid repeated checks on mount; a recently requested check has its own cooldown.
  const initial=setTimeout(()=>check('script',true),1500);
  return()=>{clearInterval(timer);clearTimeout(initial)};
 },[site.id,site.verified_at]);
 useEffect(()=>{
  if(!site.verified_at)return;
  let active=true;async function load(){
   const {data,error}=await db.from('datakip_counts').select('minute').eq('site_id',site.id).order('minute',{ascending:false}).limit(1).maybeSingle();
   if(active&&!error)setLast(data?.minute||null);
  }
  load();const t=setInterval(load,30000);return()=>{active=false;clearInterval(t)};
 },[db,site.id,site.verified_at]);
 async function copy(){try{await navigator.clipboard.writeText(script);setCopied(true);}catch{setStatus('Select the tracking code and copy it manually.');}}
 return <section className="card panel dk-install tw-shadow-surface"><div className="dk-install-head tw-flex-wrap"><div><h2>Website installation</h2><p className="muted">{site.domain}</p></div><span className={'dk-install-badge '+(site.verified_at?'verified':'pending')}><Icon name={site.verified_at?'check':'clock'} size={16}/>{site.verified_at?'Verified':'Awaiting installation'}</span></div>
 <div className="dk-install-step"><span>1</span><div><h3>Copy your tracking code</h3><p>Add this exact code before the closing head tag on your website. Install it on all pages you want to measure.</p><pre>{script}</pre><button className="primary" onClick={copy}><Icon name="copy" size={16}/>{copied?'Copied!':'Copy tracking code'}</button> <a href="/wordpress/datakip-analytics.php" download>WordPress plugin source</a></div></div>
 <div className="dk-install-step"><span>2</span><div><h3>Install and publish</h3><p>Publish the code on your website's public HTTPS homepage and all other pages. Clear your website cache if needed. No DNS changes are required for normal installation.</p></div></div>
 <div className="dk-install-step"><span>3</span><div><h3>Check installation</h3><p>{site.verified_at?'This domain has been verified '+(site.verification_method==='script'?'by its tracking code.':'using DNS.'):'DataKip automatically checks the homepage while this screen is open. You can also check manually.'}</p>{!site.verified_at&&<button className="primary" disabled={busy} onClick={()=>check()}><Icon name="check" size={16}/>{busy?'Checking…':'Check installation'}</button>}{status&&<p className="dk-install-feedback" role="status">{status}</p>}</div></div>
 <div className="dk-install-step"><span>4</span><div><h3>Tracking activity</h3><p>{site.verified_at?(last?'Last recorded event (Kenya time): '+new Date(last).toLocaleString('en-KE',{timeZone:'Africa/Nairobi',dateStyle:'medium',timeStyle:'short'}):'Waiting for your first recorded event. Visit a tracked page after verification and allow applicable consent.'):'Tracking begins after verification.'}</p><p className="muted">Event timestamps are rounded to the minute. Call and WhatsApp clicks are not confirmed calls or messages.</p></div></div>
 {!site.verified_at&&<details className="dk-install-fallback"><summary>Alternative verification using DNS (optional)</summary><p>Use this if your script is inserted dynamically, your homepage blocks verification, or you cannot publish the script on the homepage.</p><p>TXT record: <code>_datakip.{site.domain}</code></p><pre>datakip-verification={site.verification_token}</pre><button disabled={busy} onClick={()=>check('dns')}>Verify DNS record</button></details>}
 <details className="dk-install-fallback"><summary>Privacy and tracking settings</summary><p>Default tracking is cookieless and respects DNT and GPC. Add the script after applicable consent checks. For opt-in visitor and session measurement, add data-consent="manual" and data-audience="consent" to the script tag. Call window.datakip('consent',true) only after permission is granted, and false when withdrawn. Clickable telephone links use tel: links. No phone numbers or form values are recorded. Location reporting requires trusted proxy metadata.</p></details></section>
}
