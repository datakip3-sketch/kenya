import {createReadStream,createWriteStream,existsSync,mkdirSync,readFileSync,writeFileSync,renameSync,rmSync,statSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {createGunzip} from 'node:zlib';
import {Readable,Transform} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {Reader} from 'maxmind';
import {databaseDate,freshGeoLite} from '../lib/geo-date.mjs';
const root=resolve('data/geo-secondary'),stage=root+'.building',backup=root+'.previous';
const url='https://raw.githubusercontent.com/wp-statistics/GeoLite2-City/master/GeoLite2-City.mmdb.gz';
const source='MaxMind GeoLite2 City';
function guard(max,hash){let n=0;return new Transform({transform(chunk,_,cb){n+=chunk.length;if(n>max)return cb(Error('Database exceeds size limit'));hash?.update(chunk);cb(null,chunk);}});}
function inspect(path){const bytes=statSync(path).size;if(bytes<1024||bytes>384*1048576)throw Error('Invalid MMDB size');const db=new Reader(readFileSync(path));if(db.metadata.databaseType!=='GeoLite2-City')throw Error('Unexpected MMDB type');const builtAt=databaseDate(db.metadata.buildEpoch);if(!freshGeoLite(builtAt))throw Error('Stale GeoLite2 database');if(!(db.get('8.8.8.8')||db.get('1.1.1.1'))?.country?.iso_code)throw Error('Sample lookup failed');return {bytes,builtAt};}
function existing(){try{const m=JSON.parse(readFileSync(join(root,'manifest.json'),'utf8'));const i=inspect(join(root,'city.mmdb'));return m.source===source&&i.bytes===m.bytes?m:null;}catch{return null;}}
async function main(){
 rmSync(stage,{recursive:true,force:true});rmSync(backup,{recursive:true,force:true});
 if(process.env.DATAKIP_GEOLITE_ENABLED==='false'){rmSync(root,{recursive:true,force:true});console.log('[GeoLite] Disabled');return;}
 const old=existing();
 if(!old)rmSync(root,{recursive:true,force:true});
 if(old&&Date.now()-Date.parse(old.checkedAt)<86400000){console.log('[GeoLite] Fresh local database validated');return;}
 try{
  mkdirSync(stage,{recursive:true});const file=join(stage,'city.mmdb'),gz=join(stage,'source.gz'),hash=createHash('sha256');
  const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(180000)});
  if(!response.ok||!response.body)throw Error('Download HTTP '+response.status);
  await pipeline(Readable.fromWeb(response.body),guard(150*1048576,hash),createWriteStream(gz));
  const sha256=hash.digest('hex');
  await pipeline(createReadStream(gz),createGunzip(),guard(384*1048576),createWriteStream(file));const info=inspect(file);
  writeFileSync(join(stage,'manifest.json'),JSON.stringify({source,license:'CC BY-SA 4.0; GeoLite EULA',sourceUrl:url,sha256,checkedAt:new Date().toISOString(),...info}));rmSync(gz,{force:true});
  if(existsSync(root))renameSync(root,backup);
  try{renameSync(stage,root);}catch(e){if(existsSync(backup))renameSync(backup,root);throw e;}
  rmSync(backup,{recursive:true,force:true});console.log('[GeoLite] Validated '+info.builtAt);
 }catch(e){rmSync(stage,{recursive:true,force:true});console.warn('[GeoLite] '+String(e.message).slice(0,160));if(!old)console.warn('[GeoLite] Secondary unavailable; Kenya detail remains conservative.');}
}
await main();
