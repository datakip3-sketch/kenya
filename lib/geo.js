import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {lookupLocal,geoEngineStatus} from './geo-local.mjs';
import {lookupSecondary,secondaryStatus} from './geo-secondary.mjs';
import {combineGeo} from './geo-agreement.mjs';
import {createCountyIndex} from './geo-boundaries.mjs';
import {trustedClientIp,normalizeGeo,unknownGeo,countryCode} from './geo-normalize.mjs';

let dataset=null,countyIndex=null;
try{const idx=createCountyIndex(JSON.parse(readFileSync(join(process.cwd(),'public','kenya-county-boundaries.geojson'),'utf8')));if(idx.count===47)countyIndex=idx;}catch{}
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

function normalized(raw){
 const geo=normalizeGeo(raw,resolveKenyaTown);
 if(geo.country!=='KE'||!countyIndex)return geo;
 const boundary=countyIndex.lookup(raw.longitude,raw.latitude,raw.radiusKm);
 if(!boundary)return geo;
 const county=countyList.find(c=>normalize(c)===normalize(boundary.county));
 if(!county)return geo;
 // A city-name match and coordinate centre are not independent sources.
 // Conflicting simplified boundary labels must not overwrite known towns.
 if(geo.region!=='Unknown'&&normalize(geo.region)!==normalize(county)){
  return boundary.areaContained?{country:'KE',region:'Unknown',town:'Unknown',boundaryConflict:true}:geo;
 }
 // A coordinate-only county requires the estimated accuracy area to fit.
 if(geo.region==='Unknown'&&!boundary.areaContained)return geo;
 return {...geo,region:county,boundaryContained:boundary.areaContained};
}
function edgeGeo(headers,env){
 if(env.TRUST_CLOUDFLARE_GEO!=='true')return null;
 const country=countryCode(headers.get('cf-ipcountry'));
 return country==='Unknown'?null:{country,city:headers.get('cf-ipcity'),region:headers.get('cf-region')};
}
// Only local lookups; trusted headers and existing privacy controls are unchanged.
export async function geography(headers,{env=process.env,lookup=lookupLocal,secondaryLookup=lookupSecondary}={}){
 const edge=edgeGeo(headers,env),ip=trustedClientIp(headers,env);
 let primary=null,secondary=null;
 if(ip){try{primary=await lookup(ip);}catch{}try{secondary=await secondaryLookup(ip);}catch{}}
 return combineGeo({edge,primary,secondary:secondary?.geo,radiusKm:secondary?.radiusKm},normalized).geo;
}
export function geoDiagnostic(headers,env=process.env){
 const engine=geoEngineStatus(),ip=trustedClientIp(headers,env),edge=env.TRUST_CLOUDFLARE_GEO==='true'&&countryCode(headers.get('cf-ipcountry'))!=='Unknown';
 const reason=edge?'Trusted edge country available':!env.DATAKIP_TRUSTED_IP_HEADER?'Trusted IP header not configured':!ip?'Configured header has no usable public IP':!engine.ready?'Local IP database not loaded':!lookupLocal(ip)?'No matching IP range':'Local lookup available';
 const primary=ip?lookupLocal(ip):null,secondary=ip?lookupSecondary(ip):null;
 const agreement=combineGeo({edge:edgeGeo(headers,env),primary,secondary:secondary?.geo,radiusKm:secondary?.radiusKm},normalized);
 return {reason,engine,secondary:secondaryStatus(),agreementReason:agreement.reason,agreementQuality:agreement.quality,estimatedGeo:agreement.geo,boundaryCount:countyIndex?.count||0,kenyaTowns:dataset?.towns?.length||0,cloudflareTrustEnabled:env.TRUST_CLOUDFLARE_GEO==='true',cloudflareCountryHeader:!!headers.get('cf-ipcountry'),cloudflareCityHeader:!!headers.get('cf-ipcity'),cloudflareRegionHeader:!!headers.get('cf-region'),forwardedForPresent:!!headers.get('x-forwarded-for'),realIpPresent:!!headers.get('x-real-ip'),connectingIpPresent:!!headers.get('cf-connecting-ip'),trustedIpHeader:env.DATAKIP_TRUSTED_IP_HEADER||'disabled',usableTrustedIp:!!trustedClientIp(headers,env)};
}
