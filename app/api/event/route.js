import {createHmac} from 'node:crypto';
import {domainMatches} from '../../../lib/tracking-domain.mjs';
import {serverClient} from '../../../lib/supabase';
import {geography} from '../../../lib/geo';
import {safePath} from '../../../lib/safe-path.mjs';
export const runtime='nodejs';
const kinds=new Set(['pageview','phone_click','whatsapp_click','email_click','outbound_click','download','directions_click','goal','form_submit','quote_request','signup','checkout_start','add_to_cart','booking','not_found']);
function response(origin,status=204){return new Response(null,{status,headers:{'Access-Control-Allow-Origin':origin||'null','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Vary':'Origin','Cache-Control':'no-store'}});}
export async function OPTIONS(req){return response(req.headers.get('origin'));}
export async function POST(req){const origin=req.headers.get('origin');let host;try{const u=new URL(origin);if(!['https:','http:'].includes(u.protocol))throw Error();host=u.hostname.toLowerCase();}catch{return response(null,403);}
if(Number(req.headers.get('content-length')||0)>4096)return response(origin,413);
if(req.headers.get('sec-gpc')==='1'||req.headers.get('dnt')==='1'||/bot|crawler|spider|headless/i.test(req.headers.get('user-agent')||''))return response(origin,202);
let p;try{const reader=req.body.getReader();let n=0;const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>4096){await reader.cancel();return response(origin,413);}chunks.push(value);}const b=new Uint8Array(n);let i=0;for(const a of chunks){b.set(a,i);i+=a.length;}p=JSON.parse(new TextDecoder().decode(b));}catch{return response(origin,400);}
if(!p||typeof p.site!=='string'||!/^[a-f0-9-]{36}$/i.test(p.site)||!kinds.has(p.kind))return response(origin,400);
if(!domainMatches(p.domain,host))return response(origin,403);
let source='Direct';try{const h=new URL(p.referrer).hostname.toLowerCase().replace(/^www\./,'');if(h!==host.replace(/^www\./,'')&&h.length<120)source=h;}catch{}
const campaign=typeof p.campaign==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(p.campaign)?p.campaign:'Unknown';
const ua=req.headers.get('user-agent')||'';const device=/ipad|tablet/i.test(ua)?'Tablet':/mobile|android|iphone/i.test(ua)?'Mobile':'Desktop / other';
try{let geo={country:'Unknown',region:'Unknown',town:'Unknown'};try{const resolved=await geography(req.headers);if(resolved?.country&&resolved?.region&&resolved?.town)geo=resolved;}catch{}const db=serverClient();const {data,error}=await db.rpc('datakip_ingest',{p_site:p.site,p_host:host,p_kind:p.kind,p_path:safePath(p.path),p_source:source,p_campaign:campaign,p_country:geo.country,p_region:geo.region,p_town:geo.town,p_device:device});
if(error)return response(origin,503);if(!data)return response(origin,403);
const key=process.env.DATAKIP_AUDIENCE_SECRET;
if(p.kind==='pageview'&&key?.length>=32&&typeof p.visitor==='string'&&typeof p.session==='string'&&/^[a-f0-9-]{36}$/i.test(p.visitor)&&/^[a-f0-9-]{36}$/i.test(p.session)){const hash=(label,value)=>createHmac('sha256',key).update(p.site+':'+label+':'+value).digest('hex');await db.rpc('datakip_audience_ping',{p_site:p.site,p_visitor:hash('v',p.visitor),p_session:hash('s',p.session)});}
return response(origin,204);}catch{return response(origin,503);}}