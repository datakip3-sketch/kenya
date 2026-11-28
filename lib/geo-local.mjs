import {readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createRangeReader,RANGE_WIDTH} from './geo-engine.mjs';
let local,health={ready:false,reason:'Not loaded'};
function load(){
 if(local!==undefined)return local;
 try{
  const dir=resolve(process.env.DATAKIP_GEO_DATABASE_DIR||'data/geo');
  const m=JSON.parse(readFileSync(join(dir,'manifest.json'),'utf8'));
  if(m.version!==1||m.source!=='DB-IP Lite'||!['kenya','global','country'].includes(m.scope))throw Error('Invalid manifest');
  const ipv4=readFileSync(join(dir,'ipv4.bin')),ipv6=readFileSync(join(dir,'ipv6.bin'));
  if(ipv4.length!==m.counts[4]*RANGE_WIDTH[4]||ipv6.length!==m.counts[6]*RANGE_WIDTH[6])throw Error('Range count mismatch');
  local=createRangeReader({ipv4,ipv6,places:m.places});
  health={ready:true,source:m.source,month:m.month,scope:m.scope,ranges:m.counts[4]+m.counts[6],sourceRows:m.sourceRows};
 }catch{local=null;health={ready:false,reason:'Private geolocation database missing or invalid'};}
 return local;
}
export function lookupLocal(ip){return load()?.lookup(ip)||null;}
export function geoEngineStatus(){load();return {...health};}
