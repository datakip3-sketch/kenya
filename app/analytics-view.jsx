'use client';
import {chartPath} from '../lib/smooth-chart.mjs';
import {useEffect,useId,useMemo,useRef,useState} from 'react';
import {Icon,SourceIcon,DeviceIcon,BrandIcon} from './icons';
import {CountyFlag} from './county-flag';
import {CountryFlag} from './country-flag';
import {CountyMap,ReportTools} from './modules';

import {MetricGrid} from './metric-card';
const fmt=v=>Number(v||0).toLocaleString('en-KE');
const names={pageview:'Pageviews',phone_click:'Call clicks',whatsapp_click:'WhatsApp clicks',all:'All recorded events',email_click:'Email clicks',outbound_click:'Outbound clicks',download:'Downloads',directions_click:'Directions clicks',goal:'Custom goals',form_submit:'Form submissions',quote_request:'Quote requests',signup:'Signups',checkout_start:'Checkout starts',add_to_cart:'Add to cart',booking:'Bookings',not_found:'404 events',welcome_popup_closed:'Welcome popup closed'};
const dims={source:'Referrers',campaign:'Campaigns',country:'Countries',region:'Regions',county:'Kenya counties',town:'Towns / cities',page:'Pages',device:'Devices',kind:'Event types'};
const filterable=new Set(['source','country','county','region','town','page']);
const glyph={source:'Traffic sources',campaign:'Campaign builder',country:'globe',region:'Geography',county:'Geography',town:'Geography',page:'Pages & content',device:'Devices',kind:'Events'};
const groups=[['Acquisition',['source','campaign']],['Locations',['country','county','region','town']],['Pages visited',['page']],['Technology',['device']]];
const tabGroups={
 'Overview':groups,'Traffic sources':[['Acquisition',['source','campaign']],['Landing activity',['page']],['Audience location',['country','county','region','town']]],
 'Geography':[['Location breakdown',['country','county','region','town']],['Traffic sources',['source']],['Page activity',['page']]],
 'Pages & content':[['Pages visited',['page']],['Acquisition',['source','campaign']],['Device mix',['device']]],
 'Devices':[['Device breakdown',['device']],['Content',['page']],['Acquisition',['source']]],
 'Call clicks':[['Where calls were clicked',['county','region','town','country']],['Referring sites',['source']],['Pages with call clicks',['page']],['Devices',['device']]],
 'WhatsApp':[['Where links were clicked',['county','region','town','country']],['Referring sites',['source']],['Pages with WhatsApp clicks',['page']],['Devices',['device']]],
 'Events':[['Event breakdown',['kind']],...groups],'Conversions':[['Recorded event types',['kind']],...groups],'Reports':[['Recorded event types',['kind']],...groups]
};
function label(dim,value){
 if(dim==='kind')return names[value]||String(value).replaceAll('_',' ');
 if(dim==='country'&&/^[A-Z]{2}$/.test(value)&&value!=='ZZ'){try{return new Intl.DisplayNames(['en'],{type:'region'}).of(value)||value;}catch{}}
 if(['country','region','county','town'].includes(dim)&&(!value||value==='Unknown'))return 'Uncertain / unavailable';
 return value||'Unknown';
}
function Label({dim,value,kenya=false}){return <span className="ml-label"><span className="ml-row-icon">{dim==='country'?<CountryFlag code={value}/>:dim==='county'||dim==='region'&&kenya?<CountyFlag name={value} size={15}/>:dim==='source'?<SourceIcon value={value}/>:dim==='device'?<DeviceIcon value={value}/>:<Icon name={glyph[dim]||'Events'} size={15}/>}</span><span title={label(dim,value)}>{label(dim,value)}</span></span>}
function Breakdown({title,dimensions,report,kind,filters,onPick,loading}){
 const [dim,setDim]=useState(dimensions[0]),[expanded,setExpanded]=useState(false),[query,Q]=useState(''),[ascending,A]=useState(false);
 const dialog=useRef(null);const actual=dimensions.includes(dim)?dim:dimensions[0];
 const rows=(actual==='county'?report?.kenya:report?.breakdowns?.[actual])||[];
 const sorted=useMemo(()=>[...rows].sort((a,b)=>(ascending?1:-1)*(Number(a.n)-Number(b.n))||String(a.label).localeCompare(String(b.label))),[rows,ascending]);
 const max=Math.max(1,...rows.map(r=>Number(r.n))),total=Number(report?.selected_total||0);
 const filtered=sorted.filter(r=>label(actual,r.label).toLowerCase().includes(query.trim().toLowerCase())||String(r.label).toLowerCase().includes(query.trim().toLowerCase()));
 function choose(value){if(!filterable.has(actual))return;onPick(actual,value);setExpanded(false);}
 useEffect(()=>{if(expanded&&!dialog.current?.open)dialog.current?.showModal();else if(!expanded&&dialog.current?.open)dialog.current.close()},[expanded]);
 const metric=names[kind]||kind;
 return <section className="card ml-breakdown tw-shadow-surface">
 <div className="ml-panel-head"><div><h3>{title}</h3><span className="ml-subtitle">{metric} by {dims[actual].toLowerCase()}</span></div><button className="ml-sort" onClick={()=>A(!ascending)} title={ascending?'Sort highest first':'Sort lowest first'}>{ascending?'Lowest':'Highest'} <Icon name={ascending?'up':'down'} size={13}/></button></div>
 <div className="ml-tabs" aria-label={title+' breakdown'}>{dimensions.map(k=><button key={k} aria-pressed={actual===k} className={actual===k?'active':''} onClick={()=>{setDim(k);Q('')}}>{dims[k]}</button>)}</div>
 <div className="ml-column-head"><span>{dims[actual]}</span><span>{actual==='page'&&kind==='pageview'?'Pageviews':'Count'}</span><span>Share</span></div>
 <div className="ml-rows tw-min-w-0">{!report?<div className="ml-skeleton tw-animate-pulse motion-reduce:tw-animate-none"><i/><i/><i/><i/></div>:!rows.length?<div className="ml-empty"><Icon name={glyph[actual]||'Reports'} size={26}/><b>No data for this period</b><small>Results will appear when activity is recorded.</small></div>:sorted.slice(0,8).map((r,i)=>{
 const content=<><span className="ml-row-bar" style={{width:(Number(r.n)/max*100)+'%'}}/><Label dim={actual} value={r.label} kenya={filters.country==='KE'}/><b>{fmt(r.n)}</b><small>{total>0?(Number(r.n)/total*100).toFixed(1)+'%':'—'}</small></>;
 const key=String(r.label)+'-'+i;return filterable.has(actual)?<button key={key} type="button" className={'ml-data-row'+(filters[actual]===r.label?' selected':'')} onClick={()=>choose(r.label)} title="Filter by this value">{content}</button>:<div className="ml-data-row" key={key}>{content}</div>;
 })}</div>
 <div className="ml-panel-foot"><span>{rows.length?rows.length+' ranked results'+(rows.length===50?' (top 50)':''):loading?'Loading…':'No results'}</span><button type="button" disabled={!rows.length} onClick={()=>{Q('');setExpanded(true)}}>View details <Icon name="right" size={15}/></button></div>
 <dialog ref={dialog} className="dk-dialog ml-details tw-rounded-2xl" onClose={()=>setExpanded(false)} onCancel={()=>setExpanded(false)}><div className="dk-dialog-title"><div><h2>{title}</h2><p className="muted">{dims[actual]} · {metric}</p></div><button className="dk-icon-button" onClick={()=>setExpanded(false)} aria-label="Close details"><Icon name="close"/></button></div><input aria-label="Search results" value={query} onChange={e=>Q(e.target.value)} placeholder={'Search '+dims[actual].toLowerCase()+'…'}/><div className="tablewrap ml-detail-table"><table><thead><tr><th>{dims[actual]}</th><th>{actual==='page'&&kind==='pageview'?'Pageviews':'Count'}</th><th>Share</th></tr></thead><tbody>{filtered.map((r,i)=><tr key={String(r.label)+'-'+i}><td>{filterable.has(actual)?<button className="ml-table-filter" onClick={()=>choose(r.label)}><Label dim={actual} value={r.label} kenya={filters.country==='KE'}/></button>:<Label dim={actual} value={r.label} kenya={filters.country==='KE'}/>}</td><td>{fmt(r.n)}</td><td>{total>0?(Number(r.n)/total*100).toFixed(1)+'%':'—'}</td></tr>)}</tbody></table>{!filtered.length&&<p className="muted">No matching results.</p>}</div><p className="muted">Shows up to the 50 highest-ranked values returned by the report.</p></dialog></section>
}
function dayKey(date){return new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Nairobi',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date).reduce((o,p)=>({...o,[p.type]:p.value}),{});}
function dayString(date){const p=dayKey(date);return p.year+'-'+p.month+'-'+p.day;}
function chartData(report,days,hourly){
 if(!report)return [];
 if(hourly){const by=new Map((report.hourly||[]).map(x=>[Number(x.hour),Number(x.n)]));return Array.from({length:24},(_,i)=>({label:String(i).padStart(2,'0')+':00',short:String(i).padStart(2,'0')+':00',value:by.get(i)||0}));}
 const by=new Map((report.series||[]).map(x=>[x.day,Number(x.n)]));const now=Date.now();
 // Rolling windows may include partial first and last local calendar dates.
 return Array.from({length:days+1},(_,i)=>{const key=dayString(new Date(now-(days-i)*86400000));return {label:key,short:key.slice(5),value:by.get(key)||0}});
}
function Timeline({report,days,kind,loading}){
 const [hourly,H]=useState(false),[hover,S]=useState(null),[mode,M]=useState('line');const id=useId().replaceAll(':','');
 const points=useMemo(()=>chartData(report,days,hourly),[report,days,hourly]);
 const W=880,HEIGHT=260,left=58,right=18,top=20,bottom=35,plotW=W-left-right,plotH=HEIGHT-top-bottom;
 const max=Math.max(1,...points.map(p=>p.value)),step=Math.max(1,Math.ceil(max/4)),upper=step*4;
 const x=i=>left+(points.length<=1?plotW/2:i*plotW/(points.length-1));const y=v=>top+plotH-v/upper*plotH;
 const line=chartPath(points.map((p,i)=>[x(i),y(p.value)]),true);
 const area=points.length?line+' L'+x(points.length-1)+' '+(top+plotH)+' L'+x(0)+' '+(top+plotH)+' Z':'';
 const active=hover===null?null:points[Math.min(hover,points.length-1)];
 const activeIndex=active?Math.min(hover,points.length-1):null;
 function pointer(e){if(!points.length)return;const r=e.currentTarget.getBoundingClientRect(),raw=(e.clientX-r.left)/r.width*W;S(Math.max(0,Math.min(points.length-1,Math.round((raw-left)/plotW*(points.length-1)))));}
 return <div className="ml-chart"><div className="ml-chart-head tw-flex-wrap"><div><h3>{names[kind]||kind} over time</h3><p className="muted">{hourly?'Hour of day, combined across the selected period':'Daily totals · Africa/Nairobi'}{loading?' · Updating…':''}</p></div><div className="ml-chart-controls"><div className="ml-tabs"><button className={!hourly?'active':''} aria-pressed={!hourly} onClick={()=>{H(false);S(null)}}>Daily</button><button className={hourly?'active':''} aria-pressed={hourly} onClick={()=>{H(true);S(null)}}>Hourly</button></div><div className="ml-tabs"><button className={mode==='line'?'active':''} aria-pressed={mode==='line'} onClick={()=>M('line')}>Line</button><button className={mode==='bar'?'active':''} aria-pressed={mode==='bar'} onClick={()=>M('bar')}>Bars</button></div></div></div>
 {!report?<div className="ml-chart-skeleton tw-animate-pulse motion-reduce:tw-animate-none" aria-label="Loading chart"/>:<div className="ml-chart-stage"><svg viewBox={'0 0 '+W+' '+HEIGHT} preserveAspectRatio="xMidYMid meet" role="img" aria-label={(names[kind]||kind)+' trend'} tabIndex={0} onPointerMove={pointer} onPointerLeave={()=>S(null)} onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();S(v=>Math.max(0,Math.min(points.length-1,(v??0)+(e.key==='ArrowRight'?1:-1))))}}}>
 <defs><linearGradient id={'ml-'+id} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2B7A78" stopOpacity=".17"/><stop offset="100%" stopColor="#2B7A78" stopOpacity=".015"/></linearGradient></defs>
 {[0,1,2,3,4].map(i=><g key={i}><line x1={left} x2={W-right} y1={y(i*step)} y2={y(i*step)} stroke="#DEF2F1" strokeDasharray={i?'4 4':undefined}/><text x={left-12} y={y(i*step)+4} textAnchor="end" fill="#51696b" fontSize="11">{fmt(i*step)}</text></g>)}
 {mode==='line'?<><path d={area} fill={'url(#ml-'+id+')'}/><path d={line} fill="none" stroke="#2B7A78" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round"/></>:points.map((p,i)=><rect key={p.label} x={x(i)-Math.min(13,plotW/Math.max(2,points.length)*.32)} y={y(p.value)} width={Math.min(26,plotW/Math.max(2,points.length)*.64)} height={Math.max(0,top+plotH-y(p.value))} rx="3" fill="#2B7A78" opacity=".8"/>)}
 {points.map((p,i)=>(i===0||i===points.length-1||i%Math.ceil(points.length/7)===0)&&<text key={p.label} x={x(i)} y={HEIGHT-12} textAnchor={i===0?'start':i===points.length-1?'end':'middle'} fill="#51696b" fontSize="11">{p.short}</text>)}
 {active&&<g><line x1={x(activeIndex)} x2={x(activeIndex)} y1={top} y2={top+plotH} stroke="#3AAFA9" strokeDasharray="4 4"/><circle cx={x(activeIndex)} cy={y(active.value)} r="5" fill="#2B7A78" stroke="white" strokeWidth="2"/></g>}
 </svg>{active&&<div className="ml-chart-tip" role="status"><b>{active.label}</b><span>{names[kind]||kind}: <strong>{fmt(active.value)}</strong></span></div>}{!points.some(p=>p.value>0)&&<div className="ml-zero-chart">No recorded activity for this period</div>}</div>}</div>
}
const metricIcons={pageviews:'Pages & content',phone:'Call clicks',whatsapp:'WhatsApp',events:'Events',recent:'clock'};
const kpis=[['Pageviews','pageviews','pageview','purple'],['Call clicks','phone','phone_click','green'],['WhatsApp clicks','whatsapp','whatsapp_click','teal'],['Pageviews · last 5 min','recent',null,'blue']];
const activityNames={pageview:'Page view',phone_click:'Call click',whatsapp_click:'WhatsApp click'};
const activityIcons={pageview:'Pages & content',phone_click:'Call clicks',whatsapp_click:'WhatsApp'};
const activityTime=new Intl.DateTimeFormat('en-KE',{timeZone:'Africa/Nairobi',hour:'2-digit',minute:'2-digit',hour12:true});
const activityDate=new Intl.DateTimeFormat('en-KE',{timeZone:'Africa/Nairobi',day:'numeric',month:'short',year:'numeric'});
const platforms=['Android','iOS','Windows','macOS','Linux','ChromeOS','Unknown'];
const platformBrands={Android:'android',iOS:'apple',Windows:'windows',macOS:'apple',Linux:'linux',ChromeOS:'googlechrome'};
function OverviewSummary({report,onMetric}){
 const details=report?.overview_details,events=details?.events||[],os=details?.platforms||[];
 const eventTotal=events.reduce((a,r)=>a+Number(r.n||0),0),osTotal=os.reduce((a,r)=>a+Number(r.n||0),0);
 const status=report?.overview_details_error?'Details unavailable. Refresh to retry.':!details?'Loading details…':null;
 return <div className="ml-breakdowns dk-overview-summary">
 <section className="card ml-breakdown"><div className="ml-panel-head"><div><h3>Events</h3><span className="ml-subtitle">Non-pageview interactions · selected period</span></div><Icon name="Events" size={20}/></div>
 <strong className="dk-overview-total">{details?fmt(eventTotal):'—'}</strong>
 {status?<p className="muted">{status}</p>:!events.length?<p className="muted">No events recorded.</p>:<div className="dk-overview-list">{events.map(r=><button key={r.label} className="dk-overview-row" type="button" onClick={()=>onMetric(r.label)}><span><Icon name={activityIcons[r.label]||'Events'} size={17}/>{names[r.label]||label('kind',r.label)}</span><b>{fmt(r.n)}</b></button>)}</div>}
 </section>
 <section className="card ml-breakdown"><div className="ml-panel-head"><div><h3>Device types</h3><span className="ml-subtitle">Operating systems · pageviews</span></div><Icon name="Devices" size={20}/></div>
 <strong className="dk-overview-total">{details?fmt(osTotal):'—'}</strong>
 {status?<p className="muted">{status}</p>:<div className="dk-overview-list">{platforms.map(osName=>{const n=Number(os.find(r=>r.label===osName)?.n||0),pct=osTotal?n/osTotal*100:0;return <div key={osName} className="dk-overview-row dk-platform-row"><span>{platformBrands[osName]?<BrandIcon name={platformBrands[osName]} size={17}/>:<Icon name="Devices" size={17}/>} {osName==='Unknown'?'Unknown / older data':osName}</span><div className="dk-platform-bar" aria-hidden="true"><i style={{width:pct+'%'}}/></div><b>{fmt(n)}</b><small>{pct.toFixed(1)}%</small></div>})}</div>}
 </section></div>
}
function RecentActivity({report,tab}){
 const fixed={'Pages & content':'pageview','Call clicks':'phone_click','WhatsApp':'whatsapp_click'}[tab]||'all';
 const [chosen,setChosen]=useState('all'),[expanded,setExpanded]=useState(false);
 const kind=fixed==='all'?chosen:fixed;
 const rows=(report?.overview_details?.recent||[]).filter(r=>kind==='all'||r.kind===kind);
 const total=expanded?rows:rows.slice(0,8);
 return <section className="card ml-breakdown dk-recent-activity"><div className="ml-panel-head"><div><h3>Recent activity</h3><span className="ml-subtitle">Recorded time · East Africa Time (EAT) · one-minute totals</span></div><Icon name="clock" size={20}/></div>
 {fixed==='all'&&<div className="ml-tabs" aria-label="Activity type">{[['all','All'],['pageview','Page views'],['phone_click','Calls'],['whatsapp_click','WhatsApp']].map(([k,t])=><button key={k} type="button" className={kind===k?'active':''} aria-pressed={kind===k} onClick={()=>{setChosen(k);setExpanded(false)}}>{t}</button>)}</div>}
 {report?.overview_details_error?<p className="muted">Activity unavailable. Refresh to retry.</p>:!report?.overview_details?<p className="muted">Loading activity…</p>:!rows.length?<p className="muted">No recorded activity for this period.</p>:<div className="tablewrap dk-activity-table"><table><thead><tr><th>Event</th><th>Recorded date & time</th><th>Count</th></tr></thead><tbody>{total.map(r=>{const date=new Date(r.minute);return <tr key={r.minute+'-'+r.kind}><td><span className="dk-activity-label"><Icon name={activityIcons[r.kind]} size={18}/>{activityNames[r.kind]}</span></td><td><time dateTime={date.toISOString()}><b>{activityTime.format(date)}</b><small>{activityDate.format(date)} · EAT</small></time></td><td><b>{fmt(r.n)}</b></td></tr>})}</tbody></table></div>}
 {rows.length>8&&<div className="ml-panel-foot"><span>{total.length} of {rows.length} recent minute groups</span><button type="button" onClick={()=>setExpanded(!expanded)}>{expanded?'Show less':'View more'}</button></div>}
 </section>
}
export default function AnalyticsView({site,tab,report,days,kind,filters,setFilters,loading,setTab,onMetric,onRefresh,liveState,lastReportAt}){
 const totals=report?.totals||{},prev=Number(report?.previous||0),current=Number(report?.selected_total||0);
 const pct=report&&prev>0?(current-prev)/prev*100:null;
 const group=tabGroups[tab]||groups;
 function pick(key,value){if(key==='county'){setFilters(f=>({...f,country:'KE',region:value,town:undefined}));return;}setFilters(f=>({...f,[key]:value,...(key==='country'?{region:undefined,town:undefined}:key==='region'?{town:undefined}:{})}));}
 function remove(key){setFilters(f=>Object.fromEntries(Object.entries(f).filter(([k])=>k!==key&&!(key==='country'&&['region','town'].includes(k))&&!(key==='region'&&k==='town'))));}
 return <div className="ml-analytics tw-min-w-0">
 {!site.verified_at&&<div className="ml-setup-banner"><span className="ml-setup-icon"><Icon name="Settings & install" size={24}/></span><div><b>Finish connecting {site.name}</b><p>Install the unique tracking script to start receiving analytics.</p></div><button className="primary" onClick={()=>setTab('Settings & install')}>Install tracker <Icon name="right" size={16}/></button></div>}
 {(tab==='Call clicks'||tab==='WhatsApp'||tab==='Conversions')&&<p className="ml-info"><Icon name={tab} size={18}/>{tab==='Call clicks'?'Counts genuine telephone-link clicks, not calls or call duration. Locations are estimates.':tab==='WhatsApp'?'Counts WhatsApp link clicks, not confirmed conversations.':'Recorded interaction counts, not a sequential visitor funnel or confirmed sales.'}</p>}
 <div className="ml-report-bar"><div className="ml-period-summary"><span className={"dk-live-status "+(liveState==="live"?"connected":"")}><span className="dk-live-dot"/>{liveState==="live"?"Live · 5s backup":"Auto-refresh · 1s"}</span>{report?'Selected period: '+fmt(current)+' '+(names[kind]||kind).toLowerCase():'Loading report'}{pct!==null&&<span className={'ml-change '+(pct>=0?'up':'down')}>{pct>=0?'↑':'↓'} {Math.abs(pct).toFixed(1)}% vs previous period</span>}</div><button onClick={onRefresh} disabled={loading} className="ml-refresh" title="Refresh report"><Icon name="refresh" size={16}/>{loading?'Refreshing':'Refresh'}</button>{lastReportAt&&<small className="dk-live-updated">Updated {new Date(lastReportAt).toLocaleTimeString('en-KE',{timeZone:'Africa/Nairobi',hour12:false})} EAT</small>}</div>
 {site.verified_at&&report&&!Object.values(filters).some(Boolean)&&Number(totals.pageviews||0)===0&&Number(totals.events||0)===0&&<div className="ml-setup-banner"><span className="ml-setup-icon"><Icon name="Monitoring" size={24}/></span><div><b>No recorded activity in this period</b><p>Verification alone does not prove that the browser tracker is sending data. Check installation or select a longer report period.</p></div><button onClick={()=>setTab("Settings & install")}>Check tracking</button></div>}
 <div className="ml-filter-row">{Object.entries(filters).filter(([,v])=>v).map(([k,v])=><button key={k} className="ml-filter" onClick={()=>remove(k)} title={'Remove '+k+' filter'}><span>{dims[k]||k}:</span><b>{k==='country'?<span className="dk-filter-county"><CountryFlag code={v} size={14}/>{label(k,v)}</span>:k==='region'&&filters.country==='KE'?<span className="dk-filter-county"><CountyFlag name={v} size={14}/>{label(k,v)}</span>:label(k,v)}</b><Icon name="close" size={14}/></button>)}{Object.values(filters).some(Boolean)&&<button className="ml-clear" onClick={()=>setFilters({})}>Clear all</button>}</div>
 <MetricGrid items={kpis.map(([title,key,metric,tone])=>({label:title,value:report?fmt(totals[key]):'—',icon:metricIcons[key],tone,selected:metric===kind,change:metric===kind?pct:null,note:metric===kind&&pct!==null?'vs previous period':key==='recent'?'Last five minutes':'Selected period',onClick:metric?()=>onMetric(metric):undefined}))}/>
 {tab==='Pages & content'&&report&&<section className="card panel"><h3>Pageview summary</h3><p><b>{fmt(totals.pageviews)} total pageviews</b> · {report.breakdowns?.page?.length===50?'50 top-ranked pages shown':fmt(report.breakdowns?.page?.length)+' different pages viewed'}</p><p className="muted">Every recorded page load or route visit counts, including repeat visits. These are aggregate page counts, not individual browsing histories. Use View details for the ranked URL list.</p></section>}
 <section className="card ml-overview tw-shadow-surface"><Timeline report={report} days={days} kind={kind} loading={loading}/></section>
 {tab==='Overview'&&<OverviewSummary report={report} onMetric={onMetric}/>}
 {['Overview','Pages & content','Call clicks','WhatsApp','Events'].includes(tab)&&<RecentActivity key={site.id+tab} report={report} tab={tab}/>}
 {tab==='Devices'&&<OverviewSummary report={report} onMetric={()=>setTab('Events')}/>}
 <div className="ml-breakdowns tw-items-stretch">{group.map(([title,dimensions])=><Breakdown key={tab+title} title={title} dimensions={dimensions} report={report} kind={kind} filters={filters} loading={loading} onPick={pick}/>)}</div>
 {(tab==='Geography'||tab==='Call clicks'||tab==='WhatsApp')&&<CountyMap rows={report?.kenya||[]} onSelect={region=>setFilters(f=>({...f,country:'KE',region,town:undefined}))}/>}
 {tab==='Conversions'&&<section className="card panel ml-conversion"><h3>Contact interaction rate</h3><strong>{report&&Number(totals.pageviews)>0?((Number(totals.phone||0)+Number(totals.whatsapp||0))/Number(totals.pageviews)*100).toFixed(1)+'%':'—'}</strong><p className="muted">Telephone and WhatsApp clicks per 100 pageviews. This is not a count of unique users or confirmed enquiries.</p></section>}
 <div className="ml-export"><ReportTools site={site} report={report} days={days} kind={kind} filters={filters} clear={()=>setFilters({})}/></div>
 <p className="foot">Africa/Nairobi · Aggregate counts · Countries, counties and towns are approximate network estimates; uncertain / unavailable may indicate conflicting or missing data · Consent-based audience statistics are available separately.</p>
 </div>
}
