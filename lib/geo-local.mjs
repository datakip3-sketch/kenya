import {readFileSync,statSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {Reader} from 'maxmind';
import {createRangeReader,RANGE_WIDTH,isPublicAddress} from './geo-engine.mjs';
import {recordToEstimate} from './geo-mmdb-record.mjs';
import {databaseDate} from './geo-date.mjs';
let local,health={ready:false,reason:'Not loaded'};
function load(){
 if(local!==undefined)return local;
 try{
  const dir=resolve(process.env.DATAKIP_GEO_DATABASE_DIR||'data/geo');
  const m=JSON.parse(readFileSync(join(dir,'manifest.json'),'utf8'));
  if(m.version===2&&m.format==='mmdb'&&m.source==='DB-IP City Lite'){
   const path=join(dir,'city.mmdb');const bytes=statSync(path).size;if(bytes!==m.bytes||bytes>384*1024*1024||bytes<1024)throw Error('MMDB size mismatch');
   const reader=new Reader(readFileSync(path));if(!/city/i.test(reader.metadata?.databaseType||''))throw Error('Expected city database');
   local={lookup(ip){try{return isPublicAddress(ip)?recordToEstimate(reader.get(ip)):null;}catch{return null;}}};
   health={ready:true,source:m.source,month:databaseDate(reader.metadata.buildEpoch)?.slice(0,7)||'Unknown',scope:'global',format:'MMDB',bytes,revision:m.revision};
  }else{
   if(m.version!==1||m.source!=='DB-IP Lite'||!['kenya','global','country'].includes(m.scope))throw Error('Invalid manifest');
   const ipv4=readFileSync(join(dir,'ipv4.bin')),ipv6=readFileSync(join(dir,'ipv6.bin'));
   if(ipv4.length!==m.counts[4]*RANGE_WIDTH[4]||ipv6.length!==m.counts[6]*RANGE_WIDTH[6])throw Error('Range count mismatch');
   local=createRangeReader({ipv4,ipv6,places:m.places});health={ready:true,source:m.source,month:m.month,scope:m.scope,format:'Legacy range index',ranges:m.counts[4]+m.counts[6]};
  }
 }catch{local=null;health={ready:false,reason:'Private geolocation database missing or invalid'};}
 return local;
}
export function lookupLocal(ip){return load()?.lookup(ip)||null;}
export function geoEngineStatus(){load();return {...health};}
