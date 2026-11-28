import {readFileSync} from 'node:fs';
import {join} from 'node:path';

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
 return {region:reported||(!dataset&&starter)||'Unknown',town};
}
export function geography(headers){if(process.env.TRUST_CLOUDFLARE_GEO!=='true')return {country:'Unknown',region:'Unknown',town:'Unknown'};const c=(headers.get('cf-ipcountry')||'').toUpperCase();const country=/^[A-Z]{2}$/.test(c)&&!['XX','T1'].includes(c)?c:'Unknown';const clean=v=>String(v||'').replace(/[^\p{L}\p{M} .’'-]/gu,'').trim().slice(0,80)||'Unknown';const town=clean(headers.get('cf-ipcity'));const region=clean(headers.get('cf-region'));if(country!=='KE')return {country,region,town};return {country,...resolveKenyaTown(town,region)};}