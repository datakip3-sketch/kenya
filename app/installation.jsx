'use client';
import {useState,useEffect,useRef} from 'react';
import {Icon} from './panel-shell';
export default function Installation({site,db,script,onVerified}){
 const [diagnostics,SetDiagnostics]=useState([]);const [busy,setBusy]=useState(false),[status,setStatus]=useState(''),[last,setLast]=useState(null),[copied,setCopied]=useState(false);
 const [setup,SetSetup]=useState(null),[pairBusy,PairBusy]=useState(false),[pairMessage,PairMessage]=useState(''),[pairCopied,PairCopied]=useState(false),[platform,Platform]=useState('wordpress');
 const running=useRef(false),alive=useRef(true),latest=useRef(onVerified);latest.current=onVerified;
 useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
 async function check(method='script',automatic=false){
  if(running.current||site.verified_at)return;
  running.current=true;setBusy(true);if(!automatic){setStatus('Checking installation…');SetDiagnostics([]);}
  try{
   const {data}=await db.auth.getSession();if(!data?.session)throw Error('Sign in again before checking installation.');
   const r=await fetch('/api/verify',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+data.session.access_token},body:JSON.stringify({id:site.id,method})});
   const d=await r.json().catch(()=>({}));if(!alive.current)return;
   if(!r.ok){if(!automatic||r.status!==429)setStatus(d.error||'Unable to check installation.');return;}
   SetDiagnostics(Array.isArray(d.diagnostics)?d.diagnostics:[]);if(d.ok){setStatus(d.message||'Installation verified. Traffic collection is now enabled.');latest.current(d);}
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
 async function generateSetup(){
  if(pairBusy)return;PairBusy(true);PairMessage('');PairCopied(false);
  try{const {data}=await db.auth.getSession();if(!data?.session)throw Error('Sign in again before generating a setup code.');
   const r=await fetch('/api/wordpress',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+data.session.access_token},body:JSON.stringify({action:'issue',id:site.id})});
   const d=await r.json().catch(()=>({}));if(!r.ok||!d.code)throw Error(d.error||'Could not generate a setup code.');
   SetSetup(d);
  }catch(e){PairMessage(e.message||'Could not generate a setup code.');}
  finally{PairBusy(false);}
 }
 async function copySetup(){if(!setup?.code)return;try{await navigator.clipboard.writeText(setup.code);PairCopied(true);}catch{PairMessage('Select the setup code and copy it manually.');}}
 return <section className="card panel dk-install tw-shadow-surface"><div className="dk-install-head tw-flex-wrap"><div><h2>Website installation</h2><p className="muted">{site.domain}</p></div><span className={'dk-install-badge '+(site.verified_at?'verified':'pending')}><Icon name={site.verified_at?'check':'clock'} size={16}/>{site.verified_at?'Verified':'Awaiting installation'}</span></div>
 <div className="dk-platform-tabs" role="group" aria-label="Installation method"><button type="button" aria-pressed={platform==='wordpress'} onClick={()=>Platform('wordpress')} className={platform==='wordpress'?'active':''}><Icon name="Settings & install"/> WordPress</button><button type="button" aria-pressed={platform==='manual'} onClick={()=>Platform('manual')} className={platform==='manual'?'active':''}><Icon name="Settings & install"/> Manual HTML</button></div>
 {platform==='wordpress'?<>
 <div className="dk-install-step"><span>1</span><div><h3>Download DataKip Analytics</h3><p>Install the ZIP file from your WordPress dashboard under Plugins → Add New → Upload Plugin, then activate it.</p><a className="dk-wp-download" href="/wordpress/datakip-analytics.zip" download><Icon name="Settings & install" size={18}/> Download WordPress plugin <span>v1.1.0 · ZIP</span></a></div></div>
 <div className="dk-install-step"><span>2</span><div><h3>Connect your WordPress website</h3><p>Generate a temporary setup code for <b>{site.domain}</b>. Paste it into WordPress → Settings → DataKip Analytics, choose your tracking consent mode, and save. Clear any page cache.</p><button className="primary" disabled={pairBusy} onClick={generateSetup}>{pairBusy?'Generating…':setup?'Generate new setup code':'Generate setup code'}</button>{setup&&<div className="dk-wp-pair"><label htmlFor="dk-wp-setup">Your private setup code</label><input id="dk-wp-setup" readOnly value={setup.code} type="text" onFocus={e=>e.target.select()}/><button onClick={copySetup}><Icon name="copy" size={16}/>{pairCopied?'Copied!':'Copy setup code'}</button><p className="muted">Expires {new Date(setup.expires_at).toLocaleString('en-KE',{timeZone:'Africa/Nairobi'})} (Kenya time). Only share with a trusted administrator of this website.</p></div>}{pairMessage&&<p className="dk-install-feedback" role="status">{pairMessage}</p>}</div></div>
 </>:<>
 <div className="dk-install-step"><span>1</span><div><h3>Copy your tracking code</h3><p>Add this exact code before the closing head tag on your website. Install it on all pages you want to measure.</p><pre>{script}</pre><button className="primary" onClick={copy}><Icon name="copy" size={16}/>{copied?'Copied!':'Copy tracking code'}</button></div></div>
 <div className="dk-install-step"><span>2</span><div><h3>Install and publish</h3><p>Publish the code on your website's public HTTPS homepage and all other pages. Clear your website cache if needed. No DNS changes are required for normal installation.</p></div></div>
 </>}
 <div className="dk-install-step"><span>3</span><div><h3>Check installation</h3><p>{site.verified_at?'This domain has been verified '+(site.verification_method==='script'?'by its tracking code.':'using DNS.'):'DataKip automatically checks the homepage while this screen is open. In WordPress, click Confirm website after saving settings. You can also check manually here.'}</p>{!site.verified_at&&<button className="primary" disabled={busy} onClick={()=>check()}><Icon name="check" size={16}/>{busy?'Checking…':'Check installation'}</button>}{status&&<p className="dk-install-feedback" role="status">{status}</p>}{diagnostics.length>0&&<details className="dk-install-fallback" open={!site.verified_at}><summary>Installation check details</summary><ul>{diagnostics.map(x=><li key={x.host}><b>{x.host}</b>: {String(x.code).replaceAll('_',' ')}{x.status?' (HTTP '+x.status+')':''}</li>)}</ul></details>}<p className="muted">If you installed manually, open your public homepage in a private browser window, view its page source and search for your website ID. If you use a cache or script delay plugin, purge the cache and ensure the script can execute after any required consent.</p></div></div>
 <div className="dk-install-step"><span>4</span><div><h3>Tracking activity</h3><p>{site.verified_at?(last?'Last recorded event (Kenya time): '+new Date(last).toLocaleString('en-KE',{timeZone:'Africa/Nairobi',dateStyle:'medium',timeStyle:'short'}):'Waiting for your first recorded event. Visit a tracked page after verification and allow applicable consent.'):'Tracking begins after verification.'}</p><p className="muted">Event timestamps are rounded to the minute. Call and WhatsApp clicks are not confirmed calls or messages.</p></div></div>
 {!site.verified_at&&<details className="dk-install-fallback"><summary>Alternative verification using DNS (optional)</summary><p>Use this if your script is inserted dynamically, your homepage blocks verification, or you cannot publish the script on the homepage.</p><p>TXT record: <code>_datakip.{site.domain}</code></p><pre>datakip-verification={site.verification_token}</pre><button disabled={busy} onClick={()=>check('dns')}>Verify DNS record</button></details>}
 <details className="dk-install-fallback"><summary>Privacy and tracking settings</summary><p>Default tracking is cookieless and respects DNT and GPC. Add the script after applicable consent checks. For opt-in visitor and session measurement, add data-consent="manual" and data-audience="consent" to the script tag. Call window.datakip('consent',true) only after permission is granted, and false when withdrawn. Clickable telephone links use tel: links. No phone numbers or form values are recorded. Location reporting requires trusted proxy metadata.</p></details></section>
}
