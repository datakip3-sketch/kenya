import {createHmac} from 'node:crypto';
import {domainMatches} from './tracking-domain.mjs';
import {serverClient} from './supabase';
import {geography} from './geo';
import {safePath} from './safe-path.mjs';
import {journeyPath} from './journey-path.mjs';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {validateResearchGeo} from './research-geo.mjs';
let researchDataset=null;
try{researchDataset=JSON.parse(readFileSync(join(process.cwd(),'public','datakip-research-geography.json'),'utf8'));}catch{}

const kinds=new Set(['pageview','phone_click','whatsapp_click','email_click','outbound_click','download','directions_click','goal','form_submit','quote_request','signup','checkout_start','add_to_cart','booking','not_found','welcome_popup_closed']);
function response(origin,status=204,reason=''){return new Response(null,{status,headers:{'X-DataKip-Result':reason,'Access-Control-Expose-Headers':'X-DataKip-Result','Access-Control-Allow-Origin':origin||'null','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Vary':'Origin','Cache-Control':'no-store'}});}
export async function OPTIONS(req){return response(req.headers.get('origin'));}
export async function handleEvent(req,reliable=false){const origin=req.headers.get('origin');let host;try{const u=new URL(origin);if(!['https:','http:'].includes(u.protocol))throw Error();host=u.hostname.toLowerCase();}catch{return response(null,403,'origin');}
if(Number(req.headers.get('content-length')||0)>4096)return response(origin,413,'too-large');
if(req.headers.get('sec-gpc')==='1'||req.headers.get('dnt')==='1'||/bot|crawler|spider|headless/i.test(req.headers.get('user-agent')||''))return response(origin,202,'privacy-or-bot');
let p;try{const reader=req.body.getReader();let n=0;const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>4096){await reader.cancel();return response(origin,413);}chunks.push(value);}const b=new Uint8Array(n);let i=0;for(const a of chunks){b.set(a,i);i+=a.length;}p=JSON.parse(new TextDecoder().decode(b));}catch{return response(origin,400,'invalid-event');}
if(!p||typeof p.site!=='string'||!/^[a-f0-9-]{36}$/i.test(p.site)||!kinds.has(p.kind))return response(origin,400,'invalid-event');
if(!domainMatches(p.domain,host))return response(origin,403,'domain-mismatch');
if(reliable&&(typeof p.event_id!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(p.event_id)))return response(origin,400,'invalid-event-id');
let source='Direct';try{const h=new URL(p.referrer).hostname.toLowerCase().replace(/^www\./,'');if(h!==host.replace(/^www\./,'')&&h.length<120)source=h;}catch{}
const campaign=typeof p.campaign==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(p.campaign)?p.campaign:'Unknown';
const ua=req.headers.get('user-agent')||'';const device=/ipad|tablet/i.test(ua)?'Tablet':/mobile|android|iphone/i.test(ua)?'Mobile':'Desktop / other';
try{const researchGeo=validateResearchGeo(p.research_geo,researchDataset);let geo=researchGeo||{country:'Unknown',region:'Unknown',town:'Unknown'};if(!researchGeo)try{const resolved=await geography(req.headers);if(resolved?.country&&resolved?.region&&resolved?.town)geo=resolved;}catch{}const db=serverClient();const secret=process.env.DATAKIP_AUDIENCE_SECRET;const journey=!researchGeo&&reliable&&secret?.length>=32&&p.journey_consent===true&&typeof p.journey_session==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(p.journey_session)?createHmac('sha256',secret).update(p.site+':journey:'+p.journey_session).digest('hex'):null;const {data,error}=await db.rpc(journey?'datakip_ingest_journey':reliable?'datakip_ingest_once':'datakip_ingest',{...(reliable?{p_event:p.event_id}:{}),...(journey?{p_session:journey,p_journey_path:journeyPath(safePath(p.path))}:{}),p_site:p.site,p_host:host,p_kind:p.kind,p_path:safePath(p.path),p_source:source,p_campaign:campaign,p_country:geo.country,p_region:geo.region,p_town:geo.town,p_device:device}).abortSignal(AbortSignal.timeout(8000));
if(error){console.warn('[DataKip] ingest RPC failed',error.code||'unknown');return response(origin,503,'database-unavailable');}if(reliable&&data==='duplicate')return response(origin,204,'duplicate');if(reliable?data!=='accepted':!data)return response(origin,403,'site-or-rate-rejected');
const key=process.env.DATAKIP_AUDIENCE_SECRET;
if(!researchGeo&&p.kind==='pageview'&&key?.length>=32&&typeof p.visitor==='string'&&typeof p.session==='string'&&/^[a-f0-9-]{36}$/i.test(p.visitor)&&/^[a-f0-9-]{36}$/i.test(p.session)){const hash=(label,value)=>createHmac('sha256',key).update(p.site+':'+label+':'+value).digest('hex');try{await db.rpc('datakip_audience_ping',{p_site:p.site,p_visitor:hash('v',p.visitor),p_session:hash('s',p.session)}).abortSignal(AbortSignal.timeout(3000));}catch{}}
return response(origin,204,'accepted');}catch{console.warn('[DataKip] event handler unavailable');return response(origin,503,'server-unavailable');}}