'use client';
import {useEffect,useRef,useState} from 'react';

const groups=[
 ['Analytics',['Your websites','Overview','Traffic sources','Geography','Pages & content','Devices','Audience & sessions','Core Web Vitals']],
 ['Engagement',['Call clicks','WhatsApp','Events','Conversions','Campaign builder','Lead management']],
 ['Business',['Revenue','Monitoring','Reports']],
 ['Workspace',['Team','Email alerts','Billing','Settings & install']],
 ['Administration',['Platform admin']]
];
const shapes={
 'Your websites':'M3 4h18v16H3z M3 9h18 M7 7h.1 M10 7h.1',
 'Overview':'M3 10 12 3l9 7v10H3z M9 20v-7h6v7',
 'Traffic sources':'M4 18 10 12l4 4 7-9 M15 7h6v6',
 'Geography':'M12 22s7-7.2 7-13a7 7 0 1 0-14 0c0 5.8 7 13 7 13z M12 7a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
 'Pages & content':'M5 3h9l5 5v13H5z M14 3v6h5 M8 13h8 M8 17h6',
 'Devices':'M3 4h18v13H3z M8 21h8 M12 17v4',
 'Audience & sessions':'M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2 M9.5 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M17 4a4 4 0 0 1 0 8 M21 21v-2a4 4 0 0 0-3-3',
 'Core Web Vitals':'M3 12h4l3-7 4 14 3-7h4',
 'Call clicks':'M6 3H3v3c0 8 7 15 15 15h3v-4l-5-2-2 2c-4-2-5-3-7-7l2-2z',
 'WhatsApp':'M21 11a9 9 0 0 1-9 9c-1.6 0-3-.4-4.2-1L3 21l1.5-4.7A9 9 0 1 1 21 11z M8 7c0 5 4 9 9 9 M8 7l2 3 M17 16l-3-2',
 'Events':'M13 2 4 14h7l-1 8 10-13h-8z',
 'Conversions':'M3 4h18l-7 9v5l-4 2v-7z',
 'Campaign builder':'M10 13a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-2 2 M14 11a4 4 0 0 0-6 0l-4 4a4 4 0 0 0 6 6l2-2',
 'Lead management':'M4 7h16v14H4z M8 7V3h8v4 M4 12h16 M10 12v2h4v-2',
 'Revenue':'M3 5h18v14H3z M7 12h.1 M17 12h.1 M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
 'Monitoring':'M3 3h18v18H3z M6 14l3-5 3 7 3-5 3 1',
 'Reports':'M4 20h16 M6 16V9 M12 16V4 M18 16v-5',
 'Team':'M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2 M9.5 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M17 4a4 4 0 0 1 0 8 M21 21v-2a4 4 0 0 0-3-3',
 'Email alerts':'M3 5h18v14H3z M3 6l9 7 9-7',
 'Billing':'M3 5h18v14H3z M3 10h18 M6 15h4',
 'Settings & install':'M8 6 2 12l6 6 M16 6l6 6-6 6 M14 4l-4 16',
 'Platform admin':'M12 2 3 6v6c0 5 4 8 9 10 5-2 9-5 9-10V6z M8 12l3 3 5-6',
 menu:'M3 6h18 M3 12h18 M3 18h18',
 close:'M6 6l12 12 M18 6 6 18',
 left:'m15 6-6 6 6 6',
 right:'m9 6 6 6-6 6',
 search:'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14z M15 15l6 6',
 plus:'M12 5v14 M5 12h14',
 globe:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M3 12h18 M12 3c5 5 5 13 0 18 M12 3c-5 5-5 13 0 18',
 logout:'M10 4H4v16h6 M9 12h12 M17 8l4 4-4 4',
 clock:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 7v5l3 2',
 check:'m5 12 4 4L19 6',
 copy:'M8 8h12v12H8z M16 8V4H4v12h4'
};
export function Icon({name,size=20}){return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={shapes[name]||shapes.Overview}/></svg>}
export function Brand(){return <span className="brand"><svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true"><rect width="40" height="40" rx="11" fill="currentColor"/><path d="M10 27V19h4v8zm8 0V13h4v14zm8 0V8h4v19z" fill="white"/><path d="M9 32h22" stroke="white" strokeWidth="1.7" strokeLinecap="round"/></svg><span>DataKip</span></span>}
export default function PanelShell({tab,setTab,sites,siteId,setSiteId,session,onSignOut,name,setName,domain,setDomain,add,addingSite,openAddRequest,message,clearMessage,children}){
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
 <div className="dk-brand-row"><button className="dk-brand-button" onClick={()=>choose('Your websites')} aria-label="DataKip websites"><Brand/></button><button className="dk-collapse" onClick={collapse} aria-label={collapsed?'Expand sidebar':'Collapse sidebar'} title={collapsed?'Expand sidebar':'Collapse sidebar'}><Icon name={collapsed?'right':'left'} size={17}/></button><button className="dk-mobile-close dk-icon-button" onClick={()=>setMobile(false)} aria-label="Close menu"><Icon name="close"/></button></div>
 <div className="dk-side-scroll"><div className="dk-site-box"><span className="dk-site-logo"><Icon name="globe"/></span><div className="dk-side-site"><small>Current website</small><strong>{selected?.name||'No website yet'}</strong></div></div>
 <nav>{visible.map(([label,items])=><section className="dk-nav-group" key={label}><div className="dk-nav-label">{label}</div>{items.map(n=><button type="button" key={n} className={'dk-nav-link'+(n===tab?' active':'')} aria-current={n===tab?'page':undefined} aria-label={n} title={collapsed?n:undefined} onClick={()=>choose(n)}><Icon name={n}/><span>{n}</span></button>)}</section>)}</nav>
 <div className="dk-sidebar-bottom"><button type="button" className="dk-add-compact" onClick={openAdd} title="Add website" aria-label="Add website"><Icon name="plus"/><span>Add website</span></button></div></div>
 </aside>
 <div className="dk-main"><header className="dk-navbar">
 <button className="dk-icon-button dk-mobile-toggle" onClick={()=>setMobile(true)} aria-label="Open navigation" aria-expanded={mobile}><Icon name="menu" size={23}/></button>
 <div className="dk-search"><Icon name="search"/><input ref={searchRef} aria-label="Search dashboard pages" placeholder="Search pages..." value={query} onFocus={()=>setSearchOpen(true)} onChange={e=>{setQuery(e.target.value);setSearchOpen(true)}} onKeyDown={e=>{if(e.key==='Enter'&&results.length)choose(results[0]);}} onBlur={e=>{if(!e.currentTarget.parentElement.contains(e.relatedTarget))setSearchOpen(false);}}/><kbd>Ctrl K</kbd>{searchOpen&&<div className="dk-search-results" onBlur={e=>{if(!e.currentTarget.parentElement.contains(e.relatedTarget))setSearchOpen(false);}}>{results.length?results.map(n=><button type="button" key={n} onClick={()=>choose(n)}><Icon name={n}/>{n}</button>):<p>No matching pages.</p>}</div>}</div>
 <div className="dk-navbar-right"><div className="dk-site-select"><Icon name="globe" size={18}/><select aria-label="Select website" value={siteId} onChange={e=>selectSite(e.target.value)}>{!siteId&&<option value="">Select website</option>}{sites.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></div><button ref={addTrigger} type="button" className="primary dk-add-top" onClick={openAdd} title="Add website" aria-label="Add website"><Icon name="plus" size={19}/><span>Add website</span></button>
 <div className="dk-profile"><button type="button" className="dk-profile-button" onClick={()=>setProfile(v=>!v)} aria-expanded={profile} aria-label="Account menu"><span className="dk-avatar">{(session.user.email||'U').slice(0,1).toUpperCase()}</span><span className="dk-profile-text"><b>{isAdmin?'Administrator':'My account'}</b><small>{isAdmin?'Super admin':'Workspace'}</small></span></button>{profile&&<div className="dk-profile-menu"><p><b>{session.user.email}</b><small>{isAdmin?'Super administrator':'Customer account'}</small></p><button onClick={()=>choose('Billing')}><Icon name="Billing"/>Billing</button>{isAdmin&&<button onClick={()=>choose('Platform admin')}><Icon name="Platform admin"/>Platform admin</button>}<button onClick={onSignOut}><Icon name="logout"/>Sign out</button></div>}</div></div></header>
 <main className="dk-content" id="main-content"><article>{children}</article></main>
 <footer className="dk-footer"><span>© {new Date().getFullYear()} DataKip · Website analytics</span><span>Design inspired by Sneat · <a href="https://themeselection.com/" target="_blank" rel="noreferrer">ThemeSelection</a></span></footer></div>
 <dialog ref={dialog} className="dk-dialog" onCancel={()=>setAdding(false)} onClose={()=>{setAdding(false);addTrigger.current?.focus();}}><div className="dk-dialog-title"><div><h2>Add a website</h2><p className="muted">Register a domain you own to start collecting analytics.</p></div><button className="dk-icon-button" onClick={()=>setAdding(false)} aria-label="Close"><Icon name="close"/></button></div><form onSubmit={submit}><label>Website name<input required maxLength={120} placeholder="My website" value={name} onChange={e=>setName(e.target.value)}/></label><label>Website domain<input required placeholder="example.co.ke" value={domain} onChange={e=>setDomain(e.target.value)}/></label><p className="muted">After registration, verify ownership and install your unique tracking script.</p>{message&&<p className="dk-form-notice" role="status">{message}</p>}<div className="dk-dialog-actions"><button type="button" disabled={addingSite} onClick={()=>setAdding(false)}>Cancel</button><button className="primary" disabled={addingSite}>{addingSite?'Adding website…':'Add website'}</button></div></form></dialog>
 </div>
}
