import {isPublicAddress} from './geo-engine.mjs';
export const unknownGeo=()=>({country:'Unknown',region:'Unknown',town:'Unknown'});
export function countryCode(v){const c=String(v||'').trim().toUpperCase();return /^[A-Z]{2}$/.test(c)&&!['XX','ZZ'].includes(c)?c:'Unknown';}
export function cleanPlace(v){return String(v||'').replace(/[^\p{L}\p{M} .’'-]/gu,'').trim().slice(0,80)||'Unknown';}
export function trustedClientIp(headers,env=process.env){
 const name=String(env.DATAKIP_TRUSTED_IP_HEADER||'').toLowerCase().trim();
 if(!['x-real-ip','x-forwarded-for','cf-connecting-ip','true-client-ip'].includes(name))return null;
 const raw=headers.get(name)||'';if(raw.length>1024)return null;
 const parts=raw.split(',').map(s=>s.trim());
 let ip;
 if(name==='x-forwarded-for'){
  const hops=Number(env.DATAKIP_TRUSTED_PROXY_HOPS||'0');
  if(!Number.isInteger(hops)||hops<1||hops>10||parts.length<hops)return null;
  ip=parts[parts.length-hops];
 }else{if(parts.length!==1)return null;ip=parts[0];}
 if(!isPublicAddress(ip))return null;
 return ip;
}
export function normalizeGeo(raw,resolveKenyaTown){
 const country=countryCode(raw?.country);if(country==='Unknown')return unknownGeo();
 const town=cleanPlace(raw?.city),region=cleanPlace(raw?.region);
 if(country==='KE')return {country,...resolveKenyaTown(town,region)};
 return {country,region,town};
}
