'use client';
import {useEffect,useMemo,useState} from 'react';
import {Icon} from './panel-shell';
import {MetricGrid} from './metric-card';
import {watchCounts} from '../lib/live-counts.mjs';
const fmt=v=>Number(v||0).toLocaleString('en-KE');
const eventDate=v=>v?new Date(v).toLocaleString('en-KE',{timeZone:'Africa/Nairobi',dateStyle:'medium',timeStyle:'short'})+' EAT':'No event received';
function Spark({report}){const data=report?.series||[];if(!report)return <div className="ml-spark-placeholder"/>;if(!data.length)return <div className="ml-spark-empty">No traffic yet</div>;const w=260,h=66,max=Math.max(1,...data.map(d=>Number(d.n)));const pts=data.map((d,i)=>[(data.length===1?w/2:i*w/(data.length-1)),h-5-Number(d.n)/max*(h-12)]);return <svg viewBox={'0 0 '+w+' '+h} className="ml-spark" aria-label="Pageview trend" role="img"><path d={'M'+pts.map(p=>p.join(' ')).join(' L')+' L'+pts[pts.length-1][0]+' '+h+' L'+pts[0][0]+' '+h+' Z'} fill="#DEF2F1"/><polyline points={pts.map(p=>p.join(',')).join(' ')} fill="none" stroke="#2B7A78" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>{pts.length===1&&<circle cx={pts[0][0]} cy={pts[0][1]} r="3" fill="#2B7A78"/>}</svg>}
export default function SitesView({sites,db,days,onOpen,onInstall,onAdd}){
 const [q,Q]=useState(''),[page,P]=useState(0),[data,D]=useState({}),[refresh,R]=useState(0);
 const filtered=useMemo(()=>sites.filter(s=>(s.name+' '+s.domain).toLowerCase().includes(q.trim().toLowerCase())),[sites,q]);
 const pageCount=Math.max(1,Math.ceil(filtered.length/9)),index=Math.min(page,pageCount-1),shown=filtered.slice(index*9,index*9+9),key=shown.map(s=>s.id).join(',');
 useEffect(()=>{
  let active=true;D({});
  const list=shown.filter(s=>s.verified_at);
  // Bound cross-site report concurrency to three, including initial loads.
  const queue=[];let inFlight=0;
  function drain(){
   while(active&&inFlight<3&&queue.length){
    const {site,done}=queue.shift();inFlight++;
    (async()=>{try{
     const [report,latest]=await Promise.all([
      db.rpc('datakip_report_v2',{p_site:site.id,p_days:days,p_kind:'pageview'}).abortSignal(AbortSignal.timeout(10000)),
      db.from('datakip_counts').select('minute').eq('site_id',site.id).order('minute',{ascending:false}).limit(1).maybeSingle().abortSignal(AbortSignal.timeout(10000))
     ]);
     if(active)D(old=>({...old,[site.id]:report.error||!report.data?{...(old[site.id]||{failed:true}),stale:true}:{
      ...report.data,lastEvent:latest.error?(old[site.id]?.lastEvent||null):latest.data?.minute||null,eventCheckFailed:!!latest.error,checkedAt:new Date().toISOString(),stale:false
     }}));
    }catch{if(active)D(old=>({...old,[site.id]:{...(old[site.id]||{failed:true}),stale:true}}));}
    finally{inFlight--;done();drain();}})();
   }
  }
  const stop=list.map(site=>watchCounts(db,site.id,()=>new Promise(resolve=>{if(!active){resolve();return;}queue.push({site,done:resolve});drain();}),()=>{},{fallbackMs:list.length<=3?2000:5000,minGapMs:250}));
  return()=>{active=false;stop.forEach(fn=>fn());queue.splice(0).forEach(job=>job.done());};
 },[db,key,days,refresh,shown.map(s=>s.verified_at||'').join(',')]);
 return <div className="ml-sites tw-grid tw-gap-5"><section className="dk-sites-hero tw-relative tw-overflow-hidden tw-rounded-panel tw-p-5 sm:tw-p-7 tw-flex tw-flex-wrap tw-items-center tw-justify-between tw-gap-5"><div className="tw-relative tw-z-10"><span className="dk-hero-kicker"><span className="dk-hero-dot"/> WEBSITE WORKSPACE</span><h2 className="tw-mt-3 tw-mb-2 tw-text-2xl sm:tw-text-3xl tw-font-extrabold">Your websites, in one place.</h2><p className="tw-m-0 tw-max-w-md">Track activity, discover traffic sources and manage your connected websites.</p></div></section><MetricGrid items={[{label:"Registered websites",value:fmt(sites.length),icon:"Your websites",note:"Your workspace"},{label:"Verified websites",value:fmt(sites.filter(s=>s.verified_at).length),icon:"check",tone:"green",note:"Domain verification complete"},{label:"Awaiting installation",value:fmt(sites.filter(s=>!s.verified_at).length),icon:"Settings & install",tone:"orange",note:"Complete setup to receive traffic"}]}/><div className="ml-sites-toolbar"><div><h2>Your websites</h2><p className="muted">{sites.length} registered · {sites.filter(s=>s.verified_at).length} verified · Auto-updating</p></div><div><input aria-label="Search websites" placeholder="Search websites…" value={q} onChange={e=>{Q(e.target.value);P(0)}}/><button onClick={()=>R(x=>x+1)}>Refresh</button><button className="primary" onClick={onAdd}><Icon name="plus" size={18}/> Add website</button></div></div>
 <div className="ml-sites-grid tw-items-stretch">{shown.map(s=>{const r=data[s.id];return <section key={s.id} className="card ml-site-card tw-transition-all tw-duration-200 motion-reduce:tw-transition-none"><button className="ml-site-open tw-flex-1" onClick={()=>onOpen(s.id)}><div className="ml-site-title"><span className="ml-site-mark"><Icon name="globe" size={24}/></span><div><b>{s.name}</b><small>{s.domain}</small></div><Icon name="right" size={18}/></div>{s.verified_at?(r?.failed?<div className="ml-spark-empty">Unable to load report</div>:<Spark report={r}/>):<div className="ml-spark-empty">Install tracker to start</div>}<div className="ml-site-numbers"><div><span>Pageviews</span><b>{r&&!r.failed?fmt(r.totals?.pageviews):'—'}</b></div><div><span>Call clicks</span><b>{r&&!r.failed?fmt(r.totals?.phone):'—'}</b></div><div><span>WhatsApp</span><b>{r&&!r.failed?fmt(r.totals?.whatsapp):'—'}</b></div><div><span>Total events</span><b>{r&&!r.failed?fmt(r.totals?.events):'—'}</b></div></div>{s.verified_at&&<div className="tw-mt-3 tw-text-left tw-text-xs tw-text-muted" role="status"><div>{r?.stale?'Refresh failed · showing last available results':!r?'Checking traffic…':r.eventCheckFailed?'Latest event check unavailable':r.lastEvent?'Latest recorded event: '+eventDate(r.lastEvent):'Verified · waiting for first event'}</div>{r?.checkedAt&&<small>Report checked: {new Date(r.checkedAt).toLocaleTimeString('en-KE',{timeZone:'Africa/Nairobi',hour12:false})} EAT</small>}</div>}</button><div className="ml-site-footer"><span className={'ml-site-status '+(s.verified_at?'verified':'pending')}><span/>{s.verified_at?'Verified':'Awaiting installation'}</span><button onClick={()=>onInstall(s.id)}>Settings & install</button></div></section>})}
 {!shown.length&&<section className="card ml-sites-empty tw-flex tw-flex-col tw-items-center tw-justify-center"><Icon name="globe" size={36}/><h3>{sites.length?'No matching websites':'Add your first website'}</h3><p className="muted">{sites.length?'Try another website name or domain.':'Register your domain and install the tracking script.'}</p>{!sites.length&&<button className="primary" onClick={onAdd}>Add website</button>}</section>}</div>
 {pageCount>1&&<div className="ml-pagination"><button disabled={index===0} onClick={()=>P(index-1)}>Previous</button><span>Page {index+1} of {pageCount}</span><button disabled={index===pageCount-1} onClick={()=>P(index+1)}>Next</button></div>}</div>
}
