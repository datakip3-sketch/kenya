'use client';
import {useState,useEffect,useRef} from 'react';
import {Icon} from './panel-shell';
import {MetricGrid} from './metric-card';
import {watchCounts} from '../lib/live-counts.mjs';
import {verificationFilename,verificationHtml} from '../lib/verification-file.mjs';
import {nextCheckAt} from '../lib/verification-retry.mjs';
const platforms=[['wordpress','WordPress'],['manual','HTML / Other'],['nextjs','Next.js'],['gtm','Google Tag Manager']];
const localDate=v=>v?new Date(v).toLocaleString('en-KE',{timeZone:'Africa/Nairobi',dateStyle:'medium',timeStyle:'short'}):'—';
function Step({n,title,children}){return <section className="dk-onboard-step"><span className="dk-onboard-number">{n}</span><div><h3>{title}</h3>{children}</div></section>}
export default function Installation({site,db,script,onVerified}){
 const [diagnostics,SetDiagnostics]=useState([]),[busy,B]=useState(false),[status,S]=useState(''),[activity,A]=useState({last:null,pageview:null,loaded:false,error:false}),[copied,C]=useState(''),[platform,P]=useState('wordpress'),[manual,M]=useState(false),[retryAt,RetryAt]=useState(0),[remaining,Remaining]=useState(0),[checkedAt,CheckedAt]=useState(null);
 const [researchGeo,ResearchGeo]=useState(false);
 const [health,Health]=useState(null),[healthBusy,HealthBusy]=useState(false);
 async function checkHealth(){HealthBusy(true);try{const {data}=await db.auth.getSession();const r=await fetch('/api/event/health?site='+encodeURIComponent(site.id),{headers:{Authorization:'Bearer '+data.session.access_token},cache:'no-store'});const d=await r.json();Health(r.ok?d:{error:d.error||'Health check failed'});}catch{Health({error:'Unable to reach event service'});}finally{HealthBusy(false);}}
 const running=useRef(false),alive=useRef(true),latest=useRef(onVerified),nextAttempt=useRef(0),queuedMethod=useRef(null),preferredMethod=useRef('script');latest.current=onVerified;
 useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
 const code=(manual?script.replace('<script defer','<script defer data-consent="manual"'):script).replace('<script defer',researchGeo?'<script defer data-geo-research="true"':'<script defer');
 const nextCode='import Script from "next/script";\n\n<Script strategy="afterInteractive"\n  data-domain="'+site.domain+'"\n  data-website-id="'+site.id+'"\n  '+(manual?'data-consent="manual"\n  ':'')+(researchGeo?'data-geo-research="true"\n  ':'')+'src="https://kenya.hcode.site/js/script.js" />';
 const selectedCode=platform==='nextjs'?nextCode:code;
 async function copy(value,label){try{await navigator.clipboard.writeText(value);C(label);}catch{S('Select the text and copy it manually.');}}
 function downloadVerification(){
  try{
   const html=verificationHtml({id:site.id,domain:site.domain,token:site.verification_token});
   const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));
   const link=document.createElement('a');link.href=url;link.download=verificationFilename(site.id);document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch{S('Unable to generate the verification file. Use the DNS option or reload this page.');}
 }
 function schedule(at){nextAttempt.current=at;if(alive.current){RetryAt(at);Remaining(Math.max(0,Math.ceil((at-Date.now())/1000)));}}
 async function check(method='script',automatic=false){
  if(site.verified_at&&automatic)return;
  if(!automatic)preferredMethod.current=method;
  if(running.current){if(!automatic)queuedMethod.current=method;return;}
  if(Date.now()<nextAttempt.current){if(!automatic){queuedMethod.current=method;S(previous=>previous||'Check queued. DataKip will run it automatically.');}return;}
  queuedMethod.current=null;
  running.current=true;B(true);
  // Keep the last real result visible while another check runs.
  let next=nextCheckAt({status:503});
  try{
   const {data}=await db.auth.getSession();if(!data?.session)throw Error('Sign in again before checking installation.');
   const r=await fetch('/api/verify',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+data.session.access_token},body:JSON.stringify({id:site.id,method,recheck:!!site.verified_at}),cache:'no-store'});
   const d=await r.json().catch(()=>({}));if(!alive.current)return;
   if(r.status===429||d.cooldown){
    next=nextCheckAt({status:r.status===429?429:202,retryAfter:d.retry_after??r.headers.get('Retry-After')});
    S(previous=>previous||'Another check recently ran. DataKip will retry automatically.');
    return;
   }
   next=nextCheckAt({status:r.status});
   if(!r.ok){S(d.error||'Unable to check installation (HTTP '+r.status+').');return;}
   if(Array.isArray(d.diagnostics))SetDiagnostics(d.diagnostics);
   CheckedAt(d.checked_at||new Date().toISOString());
   if(d.ok){S(d.message||'Website verified. Refresh the public website to send a pageview.');if(!site.verified_at)latest.current(d);return;}
   S(d.message||'Waiting for installation.');
  }catch(e){if(alive.current)S(e.message||'Unable to check installation.');next=nextCheckAt({status:503});}
  finally{running.current=false;if(alive.current){B(false);schedule(next);}}
 }
 useEffect(()=>{
  if(site.verified_at)return;
  // Single scheduler, independent of render frequency. Manual and automatic actions
  // share the same retry deadline; a completed request always gets a fresh interval.
  const tick=()=>{if(document.visibilityState==='visible'&&!running.current&&Date.now()>=nextAttempt.current)check(queuedMethod.current||preferredMethod.current,true);};
  const timer=setInterval(tick,1000),initial=setTimeout(tick,1200);
  document.addEventListener('visibilitychange',tick);
  return()=>{clearInterval(timer);clearTimeout(initial);document.removeEventListener('visibilitychange',tick)};
 },[site.id,site.verified_at]);
 useEffect(()=>{
  if(!retryAt){Remaining(0);return;}
  const tick=()=>Remaining(Math.max(0,Math.ceil((retryAt-Date.now())/1000)));
  tick();const t=setInterval(tick,1000);return()=>clearInterval(t);
 },[retryAt,site.verified_at]);
 useEffect(()=>{
  if(!site.verified_at)return;let active=true,loading=false;
  async function load(){
   if(loading||document.visibilityState!=='visible')return;loading=true;
   try{const [any,pv]=await Promise.all([
    db.from('datakip_counts').select('minute').eq('site_id',site.id).order('minute',{ascending:false}).limit(1).maybeSingle(),
    db.from('datakip_counts').select('minute').eq('site_id',site.id).eq('kind','pageview').order('minute',{ascending:false}).limit(1).maybeSingle()
   ]);if(any.error||pv.error)throw Error('Activity unavailable');if(active)A({last:any.data?.minute||null,pageview:pv.data?.minute||null,loaded:true,error:false});}
   catch{if(active)A(prev=>({...prev,error:true,loaded:true}));}finally{loading=false}
  }
  const stop=watchCounts(db,site.id,load,()=>{},{fallbackMs:1000});
  return()=>{active=false;stop();};
 },[db,site.id,site.verified_at]);
 const verified=!!site.verified_at,detected=verified&&site.verification_method==='script',hasPageview=!!activity.pageview;
 const cards=[
 {label:'Domain verification',value:verified?'Verified':'Pending',note:verified?(detected?'Confirmed automatically':'Confirmed by DNS'):busy?'Connecting your website':remaining?'Next check in '+remaining+'s':'Ready to check',icon:'Platform admin',tone:verified?'green':'teal'},
 {label:'Tracking script',value:hasPageview?'Sending data':detected?'Connection found':'Waiting',note:hasPageview?'A pageview was recorded':detected?'Verification is not evidence of browser execution':'Install and publish your tracker',icon:'Settings & install'},
 {label:'First pageview',value:hasPageview?'Received':activity.error?'Unavailable':'Waiting',note:hasPageview?'Latest pageview: '+localDate(activity.pageview):verified?'Visit the public website':'Available after verification',icon:'Pages & content',tone:hasPageview?'green':'teal'}
 ];
 return <div className="dk-onboard tw-grid tw-gap-5">
 <section className="card dk-onboard-hero"><div className="dk-onboard-hero-copy"><span className="dk-page-eyebrow">WEBSITE CONNECTION</span><h2>Connect {site.name}</h2><p>{site.domain} · Install once. Measure activity after verification and applicable consent.</p></div><span className={'dk-install-badge '+(hasPageview?'verified':'pending')}><Icon name={hasPageview?'check':'clock'} size={16}/>{hasPageview?'Receiving pageviews':verified?'Verified · waiting for traffic':'Awaiting installation'}</span></section>
 <MetricGrid items={cards}/>
 <div className="dk-onboard-layout">
 <section className="card panel dk-onboard-card"><h2>Install your tracker</h2><p className="muted">Choose how your website is built. No DNS changes are required for normal installation.</p>
 <div className="dk-platform-tabs" role="group" aria-label="Installation method">{platforms.map(([key,label])=><button key={key} type="button" aria-pressed={platform===key} className={platform===key?'active':''} onClick={()=>{P(key);C('')}}>{label}</button>)}</div>
 {platform==='wordpress'?<>
 <Step n="1" title="Install the WordPress plugin"><p>Upload and activate the ZIP via Plugins → Add New → Upload Plugin.</p><a className="dk-wp-download" href="/wordpress/datakip-analytics.zip" download><Icon name="Settings & install" size={18}/> Download DataKip Analytics <span>v1.5.0 · ZIP</span></a></Step>
 <Step n="2" title="Copy your website ID"><p>In WordPress, go to Settings → DataKip Analytics. Paste this ID, choose the appropriate consent mode, and save.</p><div className="dk-onboard-copy"><code>{site.id}</code><button type="button" onClick={()=>copy(site.id,'id')}><Icon name="copy" size={16}/>{copied==='id'?'Copied':'Copy ID'}</button></div><p className="muted">Save your existing website ID once. Keep only one tracker installation method. Version 1.5.0 supports automatic cookieless tracking.</p></Step>
 </>:<>
 <Step n="1" title="Copy your tracking code"><p>{platform==='nextjs'?'Import Script and add the component to the root layout. Dynamically injected scripts may require optional DNS confirmation.':platform==='gtm'?'Create a Custom HTML tag in Google Tag Manager. Use the appropriate consent-aware trigger and publish the container. Dynamic tags may require optional DNS confirmation.':'Paste the script into the public website header before the closing head tag.'}</p><label className="dk-consent-option"><input type="checkbox" checked={manual} onChange={e=>M(e.target.checked)}/> Wait for explicit consent from my consent manager</label><label className="dk-consent-option"><input type="checkbox" checked={researchGeo} onChange={e=>ResearchGeo(e.target.checked)}/> Enable optional town/county research popup on this research site</label>{researchGeo&&<p className="muted">Visitors can share their location or close without sharing. Exact coordinates stay on their device. Enable only on disclosed research pages.</p>}<pre>{selectedCode}</pre><button type="button" className="primary" onClick={()=>copy(selectedCode,'script')}><Icon name="copy" size={16}/>{copied==='script'?'Copied!':'Copy tracking code'}</button></Step>
 <Step n="2" title="Publish your website"><p>Publish the changes on your public HTTPS homepage and the other pages you want to measure. Clear the website and CDN caches if needed.</p></Step>
 </>}
 <Step n="3" title="Visit your website"><p>Open your website and return here. The dashboard updates as traffic arrives.</p><a href={'https://'+site.domain+'/'} target="_blank" rel="noopener noreferrer" className="dk-visit-link">Open {site.domain} <Icon name="external" size={15}/></a></Step>
 </section>
 <aside className="card panel dk-onboard-card dk-onboard-status"><div className="dk-onboard-status-title"><span className="dk-metric-icon teal"><Icon name="Monitoring" size={22}/></span><div><h2>Connection status</h2><p className="muted">Updates while this page is visible.</p></div></div>
 <div className="dk-status-row"><Icon name="check" size={19}/><div><b>Website registered</b><small>Unique ID assigned</small></div></div>
 <div className={'dk-status-row '+(verified?'complete':'waiting')}><Icon name={verified?'check':'clock'} size={19}/><div><b>Domain verified</b><small>{verified?'Ownership check complete':'Waiting for installation check'}</small></div></div>
 <div className={'dk-status-row '+(hasPageview?'complete':'waiting')}><Icon name={hasPageview?'check':'clock'} size={19}/><div><b>Pageview received</b><small>{activity.error?'Could not load activity; retrying':hasPageview?'Analytics has received traffic':'Waiting for first pageview'}</small></div></div>
 {!verified&&<button className="primary dk-wide" disabled={busy||remaining>0} onClick={()=>check(preferredMethod.current)}><Icon name="refresh" size={17}/>{busy?'Checking…':remaining>0?'Connecting automatically…':'Check connection now'}</button>}
{verified&&<button className="primary dk-wide" disabled={busy||remaining>0} onClick={()=>check("script")}><Icon name="refresh" size={17}/>{busy?"Checking…":remaining>0?"Retry in "+remaining+"s":"Recheck public tracker"}</button>}
{verified&&activity.loaded&&!activity.error&&!hasPageview&&<p className="dk-install-feedback">Verified, but no pageviews received yet. Open a public page in a private window or enable administrator front-end testing if you own the site. Use the tracker status in the troubleshooting section.</p>}
{verified&&<><button type="button" disabled={healthBusy} onClick={checkHealth}>{healthBusy?"Checking…":"Check event API health"}</button>{health&&<div className="dk-install-feedback">{health.error?<p>{health.error}</p>:<><p>Database reachable · {health.elapsedMs} ms</p><p>Last event: {localDate(health.lastEvent)}</p><p>Last retry-safe receipt: {localDate(health.lastReliableReceipt)}</p><p className="muted">A health check does not generate test traffic.</p></>}</div>}</>}
{verified&&<p className="dk-onboard-last"><b>Latest recorded event</b><span>{activity.error?'Unavailable':activity.loaded?localDate(activity.last):'Loading…'}</span></p>}
 {status&&<p className="dk-install-feedback" role="status">{verified?status:"Connecting automatically. If this takes longer than expected, open troubleshooting below."}</p>}{!verified&&status&&<details className="dk-install-fallback"><summary>Troubleshoot connection</summary><p>{status}</p><p>For WordPress, use plugin version 1.5.0 or newer. Keep your website ID and consent settings unchanged.</p></details>}{checkedAt&&<p className="muted" style={{fontSize:11}}>Last completed check: {localDate(checkedAt)}</p>}
 {diagnostics.length>0&&<details className="dk-install-fallback"><summary>Technical diagnostics</summary>{diagnostics.map((x,i)=><p key={x.host+":"+i}><b>{x.host}</b>: {String(x.code).replaceAll('_',' ')}{x.status?' (HTTP '+x.status+')':''}{x.fresh?' · fresh response':''}{x.fresh_code?' · fresh retry: '+String(x.fresh_code).replaceAll('_',' '):''}</p>)}</details>}
 <details className="dk-install-fallback"><summary>Tracking not showing?</summary><p>In WordPress, select Automatic cookieless tracking if permitted for your site, save, and clear caches. To count your own front-end visits, enable the administrator testing option.</p><p>Use only one tracking method. If using the WordPress plugin, remove the manual snippet, clear both WordPress and CDN caches, and open a private browser window. Open the public website, press F12 and use Network to search for datakip. Script.js should load. HTTP 204 from /api/event means the request was accepted; HTTP 403 may mean unverified domain or an invalid origin. In your own browser console, run window.datakip?.('status') to inspect whether the tracker loaded, is waiting for consent, or has sent a request. This is local only and does not grant consent. If the function is absent, check blockers and your page source.</p><p>For Content Security Policy, permit https://kenya.hcode.site in script-src and connect-src, while keeping other restrictions. Browser blockers and consent settings may prevent tracking.</p></details>
 {!verified&&<details className="dk-install-fallback"><summary>Advanced: verify with HTML file</summary><p>If your browser sees the script but the checker receives different HTML, download this unique verification file and upload it to your website's public root using your hosting File Manager or SFTP. Do not change its filename or contents.</p><button type="button" onClick={downloadVerification}><Icon name="copy" size={16}/> Download verification file</button><p>Open <a href={'https://'+site.domain+'/'+verificationFilename(site.id)} target="_blank" rel="noopener noreferrer">{verificationFilename(site.id)}</a> on your website to confirm it is publicly accessible.</p><button type="button" disabled={busy} onClick={()=>check('file')}>Verify HTML file</button><p className="muted">The file confirms domain control only. Leave your normal tracking script installed and reload the regular homepage after verification.</p></details>}
 {!verified&&<details className="dk-install-fallback"><summary>Optional DNS verification</summary><p>Use this if the script is injected dynamically or the public homepage is inaccessible to the checker.</p><p>TXT record: <code>_datakip.{site.domain}</code></p><pre>datakip-verification={site.verification_token}</pre><button disabled={busy} onClick={()=>check('dns')}>Verify DNS record</button></details>}
 <details className="dk-install-fallback"><summary>Privacy and consent</summary><p>Tracking respects DNT and GPC. Use the manual consent option where required, and call window.datakip('consent',true) only after permission; use false when withdrawn. Optional browser/session tracking and anonymous visitor journeys require data-audience="consent" and explicit consent. WordPress: choose manual consent and enable consent-based browser/session measurement, then integrate your consent manager. Journey reports are limited to seven days and approximate exit after inactivity. No phone numbers or form values are collected.</p></details>
 </aside></div></div>
}
