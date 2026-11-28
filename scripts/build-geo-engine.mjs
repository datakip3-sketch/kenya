import {createReadStream,createWriteStream,existsSync,mkdirSync,readFileSync,writeFileSync,renameSync,rmSync,statSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {createGunzip} from 'node:zlib';
import {Readable,Transform} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {Reader} from 'maxmind';
import {databaseDate} from '../lib/geo-date.mjs';
const root=resolve('data/geo'),stage=root+'.building',backup=root+'.previous';
const pinned='91f10c9d0e7e521d4adb36f24f3142c6ded64e5c';
const revision=process.env.DATAKIP_GEO_REVISION||'master';
if(revision!=='master'&&!/^[a-f0-9]{40}$/.test(revision))throw Error('DATAKIP_GEO_REVISION must be master or a full Git SHA');
const month=new Date().toISOString().slice(0,7);
const maxCompressed=150*1024*1024,maxExpanded=384*1024*1024;
function validate(file){const bytes=statSync(file).size;if(bytes<1024||bytes>maxExpanded)throw Error('Invalid MMDB size');const reader=new Reader(readFileSync(file));const md=reader.metadata;if(!md||!/city/i.test(md.databaseType||''))throw Error('Expected a city MMDB database');const sample=reader.get('8.8.8.8')||reader.get('1.1.1.1');if(!sample?.country?.iso_code)throw Error('MMDB validation lookup failed');return {bytes,buildEpoch:Number(md.buildEpoch)||null,nodeCount:Number(md.nodeCount)||null};}
function existing(){try{const m=JSON.parse(readFileSync(join(root,'manifest.json'),'utf8'));if(m.format!=='mmdb')return null;validate(join(root,'city.mmdb'));return m;}catch{return null;}}
function guard(max,onChunk=()=>{}){let n=0;return new Transform({transform(chunk,_,cb){n+=chunk.length;if(n>max)return cb(Error('Geo database size limit exceeded'));onChunk(chunk);cb(null,chunk);}});}
async function main(){
 const old=existing(),required=process.env.DATAKIP_GEO_REQUIRED==='true';
 if(process.env.DATAKIP_GEO_DOWNLOAD==='false'){if(required&&!old)throw Error('Required MMDB unavailable');console.log('[GeoEngine] Download disabled');return;}
 if(old?.checkedMonth===month&&old.revisionRequested===revision&&(!process.env.DATAKIP_GEO_SHA256||old.sha256===process.env.DATAKIP_GEO_SHA256.toLowerCase())){console.log('[GeoEngine] Existing MMDB validated');return;}
 mkdirSync(resolve('data'),{recursive:true});
 // First use the upstream mirror. The pinned known revision is a fallback only.
 const revisions=[...new Set([revision,...(revision==='master'&&!process.env.DATAKIP_GEO_SHA256?[pinned]:[])])];
 for(const ref of revisions){
  try{
   rmSync(stage,{recursive:true,force:true});mkdirSync(stage,{recursive:true});
   const url='https://raw.githubusercontent.com/wp-statistics/DbIP-City-lite/'+ref+'/dbip-city-lite.mmdb.gz';
   const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(180000)});if(!r.ok||!r.body)throw Error('Download HTTP '+r.status);
   const hash=createHash('sha256');
   const gzip=join(stage,'source.gz'),file=join(stage,'city.mmdb');
   await pipeline(Readable.fromWeb(r.body),guard(maxCompressed,b=>hash.update(b)),createWriteStream(gzip));
   const sha256=hash.digest('hex');if(process.env.DATAKIP_GEO_SHA256&&sha256!==process.env.DATAKIP_GEO_SHA256.toLowerCase())throw Error('Source checksum mismatch');
   await pipeline(createReadStream(gzip),createGunzip(),guard(maxExpanded),createWriteStream(file));
   const info=validate(file);
   const built=databaseDate(info.buildEpoch);
   writeFileSync(join(stage,'manifest.json'),JSON.stringify({version:2,format:'mmdb',source:'DB-IP City Lite',license:'CC BY 4.0',scope:'global',month:built?.slice(0,7)||'Unknown',checkedMonth:month,revisionRequested:revision,revision:ref,sourceUrl:url,sha256,bytes:info.bytes,nodeCount:info.nodeCount,builtAt:built,installedAt:new Date().toISOString()}));
   rmSync(gzip,{force:true});
   rmSync(backup,{recursive:true,force:true});if(existsSync(root))renameSync(root,backup);
   try{renameSync(stage,root);}catch(e){if(existsSync(backup))renameSync(backup,root);throw e;}
   rmSync(backup,{recursive:true,force:true});console.log('[GeoEngine] MMDB validated and installed: '+(built||'date unavailable'));return;
  }catch(e){console.warn('[GeoEngine] MMDB '+ref+': '+String(e.message).slice(0,180));rmSync(stage,{recursive:true,force:true});}
 }
 if(old){console.warn('[GeoEngine] Keeping previously validated MMDB');return;}
 if(required)throw Error('Required MMDB could not be installed');
 console.warn('[GeoEngine] MMDB unavailable; existing legacy index or trusted edge geography may still work.');
}
await main();
