import {readFileSync,statSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {Reader} from 'maxmind';
import {recordToEstimate} from './geo-mmdb-record.mjs';
import {isPublicAddress} from './geo-engine.mjs';
import {databaseDate,freshGeoLite} from './geo-date.mjs';
let reader,health={ready:false,reason:'Not loaded'};
function load(){
 if(process.env.DATAKIP_GEOLITE_ENABLED==='false')return null;
 if(reader!==undefined)return reader;
 try{
  const dir=resolve(process.env.DATAKIP_GEOLITE_DIR||'data/geo-secondary'),path=join(dir,'city.mmdb');
  const m=JSON.parse(readFileSync(join(dir,'manifest.json'),'utf8')),bytes=statSync(path).size;
  if(m.source!=='MaxMind GeoLite2 City'||m.bytes!==bytes||bytes<1024||bytes>384*1048576)throw Error('Invalid secondary database');
  const db=new Reader(readFileSync(path));
  if(!/^GeoLite2-City$/i.test(db.metadata?.databaseType||''))throw Error('Unexpected database type');
  const builtAt=databaseDate(db.metadata.buildEpoch);
  if(!freshGeoLite(builtAt))throw Error('Secondary database is stale');
  reader=db;health={ready:true,source:m.source,builtAt,bytes};
 }catch(e){reader=null;health={ready:false,reason:String(e.message).slice(0,140)};}
 return reader;
}
export function secondaryStatus(){
 if(process.env.DATAKIP_GEOLITE_ENABLED==='false')return {ready:false,reason:'Disabled by configuration'};
 load();
 if(health.ready&&!freshGeoLite(health.builtAt)){reader=null;health={ready:false,reason:'Secondary database expired; rebuild and remove old data'};}
 return {...health};
}
export function lookupSecondary(ip){
 if(!secondaryStatus().ready||!isPublicAddress(ip))return null;
 try{const record=reader.get(ip),geo=recordToEstimate(record);if(!geo)return null;
 const radius=record.location?.accuracy_radius;
 return {geo,radiusKm:typeof radius==='number'&&Number.isFinite(radius)&&radius>=0?radius:null};
 }catch{return null;}
}
