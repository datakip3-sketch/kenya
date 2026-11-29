'use client';
import {useEffect,useRef,useState} from 'react';

const groups=[
 ['Analytics',['Your websites','Overview','Traffic sources','Geography','Pages & content','Devices','Audience & sessions','Visitor journeys','Core Web Vitals']],
 ['Engagement',['Call clicks','WhatsApp','Events','Conversions','Campaign builder','Lead management']],
 ['Business',['Revenue','Monitoring','Reports']],
 ['Workspace',['Team','Email alerts','Billing','Settings & install']],
 ['Administration',['Platform admin']]
];
import {Icon} from './icons';
import PageviewSound from './pageview-sound';
export {Icon} from './icons';
export function Brand(){return <span className="brand"><svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true"><rect width="40" height="40" rx="11" fill="currentColor"/><path d="M10 27V19h4v8zm8 0V13h4v14zm8 0V8h4v19z" fill="white"/><path d="M9 32h22" stroke="white" strokeWidth="1.7" strokeLinecap="round"/></svg><span>DataKip</span></span>}
export default function PanelShell({db,tab,setTab,sites,siteId,setSiteId,session,onSignOut,name,setName,domain,setDomain,add,addingSite,openAddRequest,message,clearMessage,children}){
 const [collapsed,setCollapsed]=useState(false),[mobile,setMobile]=useState(false),[query,setQuery]=useState(''),[searchOpen,setSearchOpen]=useState(false),[profile,setProfile]=useState(false),[adding,setAdding]=useState(false);
 const dialog=useRef(null),searchRef=useRef(null),addTrigger=useRef(null);
 const isAdmin=session.user.app_metadata?.datakip_role==='admin';
 const visible=groups.map(([label,items])=>[label,items.filter(x=>x!=='Platform admin'||isAdmin)]).filter(x=>x[1].length);
 const results=visible.flatMap(x=>x[1]).filter(x=>x.toLowerCase().includes(query.trim().toLowerCase()));
 const selected=sites.find(x=>x.id===siteId);
 function choose(value){setTab(value);setMobile(false);setSearchOpen(false);setQuery('');setProfile(false);}
 function selectSite(id){setSiteId(id);choose('Overview');}
 function openAdd(){clearMessage();setAdding(true);setMobile(false);setProfile(false);setSearchOpen(false);}
 useEffect(()=>{if(openAddRequest>0)openAdd()},[openAddRequest]);
 useEffect(()=>{try{setCollapsed(localStorage.getItem('datakip.sidebar')==='collapsed');}catch{}},[]);
 function collapse(){setCollapsed(v=>{try{localStorage.setItem('datakip.sidebar',v?'expanded':'collapsed');}catch{}return !v;});}
 useEffect(()=>{if(adding&&!dialog.current?.open)dialog.current?.showModal();else if(!adding&&dialog.current?.open)dialog.current.close();},[adding]);
 useEffect(()=>{function handle(e){if(e.key==='Escape'){setMobile(false);setSearchOpen(false);setProfile(false);setAdding(false);}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!adding){e.preventDefault();searchRef.current?.focus();setSearchOpen(true);}}window.addEventListener('keydown',handle);return()=>window.removeEventListener('keydown',handle);},[adding]);
 useEffect(()=>{if(!mobile)return;const prior=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.body.style.overflow=prior}},[mobile]);
 async function submit(e){e.preventDefault();const ok=await add(e);if(ok)setAdding(false);}
 return <div className={'dk-layout'+(collapsed?' dk-collapsed':'')+(mobile?' dk-mobile-open':'')}>
 {mobile&&<button type="button" className="dk-overlay" aria-label="Close navigation" onClick={()=>setMobile(false)}/>}
 <aside className="dk-sidebar" aria-label="Main navigation">
 <div className="dk-brand-row tw-gap-3"><button className="dk-brand-button" onClick={()=>choose('Your websites')} aria-label="DataKip websites"><Brand/></button><button className="dk-collapse" onClick={collapse} aria-label={collapsed?'Expand sidebar':'Collapse sidebar'} title={collapsed?'Expand sidebar':'Collapse sidebar'}><Icon name={collapsed?'right':'left'} size={17}/></button><button className="dk-mobile-close dk-icon-button" onClick={()=>setMobile(false)} aria-label="Close menu"><Icon name="close"/></button></div>
 <div className="dk-side-scroll"><div className="dk-site-box tw-rounded-xl"><span className="dk-site-logo"><Icon name="globe"/></span><div className="dk-side-site"><small>Current website</small><strong>{selected?.name||'No website yet'}</strong></div></div>
 <nav aria-label="Workspace pages">{visible.map(([label,items])=><section className="dk-nav-group" key={label}><div className="dk-nav-label">{label}</div>{items.map(n=><button type="button" key={n} className={'dk-nav-link'+(n===tab?' active':'')} aria-current={n===tab?'page':undefined} aria-label={n} title={collapsed?n:undefined} onClick={()=>choose(n)}><Icon name={n}/><span>{n}</span></button>)}</section>)}</nav>
 <div className="dk-sidebar-bottom"><button type="button" className="dk-add-compact" onClick={openAdd} title="Add website" aria-label="Add website"><Icon name="plus"/><span>Add website</span></button></div></div>
 </aside>
 <div className="dk-main"><header className="dk-navbar tw-backdrop-blur-md">
 <button className="dk-icon-button dk-mobile-toggle" onClick={()=>setMobile(true)} aria-label="Open navigation" aria-expanded={mobile}><Icon name="menu" size={23}/></button>
 <div className="dk-search"><Icon name="search"/><input ref={searchRef} aria-label="Search dashboard pages" placeholder="Search pages..." value={query} onFocus={()=>setSearchOpen(true)} onChange={e=>{setQuery(e.target.value);setSearchOpen(true)}} onKeyDown={e=>{if(e.key==='Enter'&&results.length)choose(results[0]);}} onBlur={e=>{if(!e.currentTarget.parentElement.contains(e.relatedTarget))setSearchOpen(false);}}/><kbd>Ctrl K</kbd>{searchOpen&&<div className="dk-search-results" onBlur={e=>{if(!e.currentTarget.parentElement.contains(e.relatedTarget))setSearchOpen(false);}}>{results.length?results.map(n=><button type="button" key={n} onClick={()=>choose(n)}><Icon name={n}/>{n}</button>):<p>No matching pages.</p>}</div>}</div>
 <div className="dk-navbar-right"><PageviewSound db={db} sites={sites}/><div className="dk-site-select"><Icon name="globe" size={18}/><select aria-label="Select website" value={siteId} onChange={e=>selectSite(e.target.value)}>{!siteId&&<option value="">Select website</option>}{sites.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></div><button ref={addTrigger} type="button" className="primary dk-add-top" onClick={openAdd} title="Add website" aria-label="Add website"><Icon name="plus" size={19}/><span>Add website</span></button>
 <div className="dk-profile"><button type="button" className="dk-profile-button" onClick={()=>setProfile(v=>!v)} aria-expanded={profile} aria-label="Account menu"><span className="dk-avatar">{(session.user.email||'U').slice(0,1).toUpperCase()}</span><span className="dk-profile-text"><b>{isAdmin?'Administrator':'My account'}</b><small>{isAdmin?'Super admin':'Workspace'}</small></span></button>{profile&&<div className="dk-profile-menu"><p><b>{session.user.email}</b><small>{isAdmin?'Super administrator':'Customer account'}</small></p><button onClick={()=>choose('Billing')}><Icon name="Billing"/>Billing</button>{isAdmin&&<button onClick={()=>choose('Platform admin')}><Icon name="Platform admin"/>Platform admin</button>}<button onClick={onSignOut}><Icon name="logout"/>Sign out</button></div>}</div></div></header>
 <main className="dk-content" id="main-content"><article className="tw-min-w-0 tw-w-full">{children}</article></main>
 <footer className="dk-footer"><span>© {new Date().getFullYear()} DataKip · Website analytics</span><span>Design inspired by Sneat · <a href="https://themeselection.com/" target="_blank" rel="noreferrer">ThemeSelection</a> · Icons: <a href="https://github.com/coreui/coreui-icons" target="_blank" rel="noreferrer">CoreUI</a> (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>) · <a href="https://github.com/simple-icons/simple-icons" target="_blank" rel="noreferrer">Simple Icons</a> · Country flags: <a href="https://github.com/ashleedawg/flags" target="_blank" rel="noreferrer">ashleedawg/flags</a> · <a href="https://db-ip.com/" target="_blank" rel="noreferrer">IP Geolocation by DB-IP</a> (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>) · GeoLite data created by <a href="https://www.maxmind.com/" target="_blank" rel="noreferrer">MaxMind</a> (<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>)</span></footer></div>
 <dialog ref={dialog} aria-label="Add a website" className="dk-dialog tw-rounded-2xl" onCancel={()=>setAdding(false)} onClose={()=>{setAdding(false);addTrigger.current?.focus();}}><div className="dk-dialog-title"><div><h2>Add a website</h2><p className="muted">Register a domain you own to start collecting analytics.</p></div><button className="dk-icon-button" onClick={()=>setAdding(false)} aria-label="Close"><Icon name="close"/></button></div><form onSubmit={submit}><label>Website name<input required maxLength={120} placeholder="My website" value={name} onChange={e=>setName(e.target.value)}/></label><label>Website domain<input required placeholder="example.co.ke" value={domain} onChange={e=>setDomain(e.target.value)}/></label><p className="muted">After registration, install your tracking script or WordPress plugin. DataKip checks the connection automatically.</p>{message&&<p className="dk-form-notice" role="status">{message}</p>}<div className="dk-dialog-actions"><button type="button" disabled={addingSite} onClick={()=>setAdding(false)}>Cancel</button><button className="primary" disabled={addingSite}>{addingSite?'Adding website…':'Add website'}</button></div></form></dialog>
 </div>
}
