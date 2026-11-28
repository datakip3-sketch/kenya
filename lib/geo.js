import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {lookupLocal,geoEngineStatus} from './geo-local.mjs';
import {trustedClientIp,normalizeGeo,unknownGeo,countryCode} from './geo-normalize.mjs';

let dataset=null;
try {
 const d=JSON.parse(readFileSync(join(process.cwd(),'public','kenya-geography.json'),'utf8'));
 if(d.schemaVersion===1 && Array.isArray(d.towns) && Array.isArray(d.counties)) dataset=d;
} catch { /* Starter geographic lookup remains available until the reference file is installed. */ }
export const counties='Mombasa|Kwale|Kilifi|Tana River|Lamu|Taita Taveta|Garissa|Wajir|Mandera|Marsabit|Isiolo|Meru|Tharaka Nithi|Embu|Kitui|Machakos|Makueni|Nyandarua|Nyeri|Kirinyaga|Murang’a|Kiambu|Turkana|West Pokot|Samburu|Trans Nzoia|Uasin Gishu|Elgeyo Marakwet|Nandi|Baringo|Laikipia|Nakuru|Narok|Kajiado|Kericho|Bomet|Kakamega|Vihiga|Bungoma|Busia|Siaya|Kisumu|Homa Bay|Migori|Kisii|Nyamira|Nairobi'.split('|');
const normalize=s=>String(s||'').normalize('NFKD').toLowerCase().replace(/\s+county\s*$/,'').replace(/[^a-z0-9]/g,'');
const townCounty={nairobi:'Nairobi',thika:'Kiambu',ruiru:'Kiambu',kikuyu:'Kiambu',limuru:'Kiambu',kiambu:'Kiambu',kitengela:'Kajiado',ngong:'Kajiado',ongatarongai:'Kajiado',naivasha:'Nakuru',nakuru:'Nakuru',gilgil:'Nakuru',molo:'Nakuru',athiriver:'Machakos',machakos:'Machakos',mombasa:'Mombasa',kisumu:'Kisumu',eldoret:'Uasin Gishu',narok:'Narok',kilgoris:'Narok',nyeri:'Nyeri',nanyuki:'Laikipia',malindi:'Kilifi',kitale:'Trans Nzoia',kericho:'Kericho',embu:'Embu',meru:'Meru',kisii:'Kisii',bungoma:'Bungoma',kakamega:'Kakamega',busia:'Busia'};
const countyList=dataset?.counties||counties;
const townIndex=new Map();
for(const t of dataset?.towns||[]){
 const key=normalize(t.name); if(!key)continue;
 if(!townIndex.has(key))townIndex.set(key,[]);
 townIndex.get(key).push(t);
}
export function resolveKenyaTown(town,region){
 const reported=countyList.find(x=>normalize(x)===normalize(region));
 const key=normalize(town);
 const rows=townIndex.get(key)||[];
 if(rows.length){
   const matches=reported?rows.filter(t=>t.county===reported):rows;
   const candidates=[...new Set(matches.map(t=>t.county))];
   if(candidates.length===1&&candidates[0])return {region:candidates[0],town:matches[0].name};
   if(reported&&!matches.length)return {region:reported,town:'Unknown'};
   return {region:reported||'Unknown',town:matches[0]?.name||town};
 }
 const starter=Object.hasOwn(townCounty,key)?townCounty[key]:null;
 return {region:reported||starter||'Unknown',town};
}

// DataKip's local city database is private and no external request is made per event.
export async function geography(headers,{env=process.env,lookup=lookupLocal}={}){
 let edge=null;
 if(env.TRUST_CLOUDFLARE_GEO==='true'){
  const country=countryCode(headers.get('cf-ipcountry'));
  if(country!=='Unknown')edge={country,city:headers.get('cf-ipcity'),region:headers.get('cf-region')};
 }
 if(edge?.city&&edge?.region)return normalizeGeo(edge,resolveKenyaTown);
 const ip=trustedClientIp(headers,env);
 let local=null;
 if(ip){try{local=await lookup(ip);}catch{}}
 if(edge){
  // Do not mix geographic metadata from conflicting countries.
  if(local&&countryCode(local.country)===edge.country)return normalizeGeo({country:edge.country,city:edge.city||local.city,region:edge.region||local.region},resolveKenyaTown);
  return normalizeGeo(edge,resolveKenyaTown);
 }
 return local?normalizeGeo(local,resolveKenyaTown):unknownGeo();
}
export function geoDiagnostic(headers,env=process.env){
 const engine=geoEngineStatus(),ip=trustedClientIp(headers,env),edge=env.TRUST_CLOUDFLARE_GEO==='true'&&countryCode(headers.get('cf-ipcountry'))!=='Unknown';
 const reason=edge?'Trusted edge country available':!env.DATAKIP_TRUSTED_IP_HEADER?'Trusted IP header not configured':!ip?'Configured header has no usable public IP':!engine.ready?'Local IP database not loaded':!lookupLocal(ip)?'No matching IP range':'Local lookup available';
 return {reason,engine,kenyaTowns:dataset?.towns?.length||0,cloudflareTrustEnabled:env.TRUST_CLOUDFLARE_GEO==='true',cloudflareCountryHeader:!!headers.get('cf-ipcountry'),cloudflareCityHeader:!!headers.get('cf-ipcity'),cloudflareRegionHeader:!!headers.get('cf-region'),forwardedForPresent:!!headers.get('x-forwarded-for'),realIpPresent:!!headers.get('x-real-ip'),connectingIpPresent:!!headers.get('cf-connecting-ip'),trustedIpHeader:env.DATAKIP_TRUSTED_IP_HEADER||'disabled',usableTrustedIp:!!trustedClientIp(headers,env)};
}
