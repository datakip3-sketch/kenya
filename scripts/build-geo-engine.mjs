import {createReadStream,createWriteStream,existsSync,mkdirSync,readFileSync,writeFileSync,openSync,writeSync,closeSync,renameSync,rmSync,statSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {createGunzip} from 'node:zlib';
import {Readable,Transform} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {createInterface} from 'node:readline';
import {createCompiler,RANGE_WIDTH} from '../lib/geo-engine.mjs';
const root=resolve('data/geo'),stage=root+'.building',backup=root+'.previous';
const wanted=process.env.DATAKIP_GEO_SCOPE==='global'?'global':'kenya';
const month=process.env.DATAKIP_GEO_MONTH||new Date().toISOString().slice(0,7);
if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw Error('DATAKIP_GEO_MONTH must be YYYY-MM');
const previous=new Date(month+'-01T00:00:00Z');previous.setUTCMonth(previous.getUTCMonth()-1);
const months=[month,previous.toISOString().slice(0,7)];
function existing(){try{const d=JSON.parse(readFileSync(join(root,'manifest.json'),'utf8'));if(d.version!==1||!Array.isArray(d.places)||!d.places.length)return null;for(const f of [4,6])if(statSync(join(root,'ipv'+f+'.bin')).size!==d.counts[f]*RANGE_WIDTH[f])return null;return d;}catch{return null;}}
async function download(format,m){
 const url='https://download.db-ip.com/free/dbip-'+format+'-lite-'+m+'.csv.gz';
 const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(300000)});
 if(!r.ok||!r.body)throw Error('DB-IP download HTTP '+r.status);
 const hash=createHash('sha256');let size=0;
 await pipeline(Readable.fromWeb(r.body),new Transform({transform(chunk,_,cb){size+=chunk.length;if(size>500*1024*1024)return cb(Error('Compressed DB-IP download exceeds limit'));hash.update(chunk);cb(null,chunk);}}),createWriteStream(join(stage,'source.gz')));
 const sha=hash.digest('hex'),expected=process.env.DATAKIP_GEO_SHA256;
 if(expected&&sha!==expected.toLowerCase())throw Error('DB-IP source checksum mismatch');
 return {url,sha,bytes:size};
}
async function compile(format,m,source){
 const files={},blocks={},positions={4:0,6:0};let expanded=0;
 for(const f of [4,6]){files[f]=openSync(join(stage,'ipv'+f+'.bin'),'w');blocks[f]=Buffer.alloc(64*1024);}
 function writeAll(fd,b){let i=0;while(i<b.length){const n=writeSync(fd,b,i,b.length-i);if(n<=0)throw Error('Could not write GeoEngine index');i+=n;}}
 function flush(f){writeAll(files[f],blocks[f].subarray(0,positions[f]));positions[f]=0;}
 const c=createCompiler({scope:format==='country'?'country':wanted,format,onRange(f,a){if(positions[f]+a.length>blocks[f].length)flush(f);blocks[f].set(a,positions[f]);positions[f]+=a.length;}});
 const input=createReadStream(join(stage,'source.gz')),gzip=createGunzip();
 const guard=new Transform({transform(chunk,_,cb){expanded+=chunk.length;if(expanded>1500*1024*1024)return cb(Error('Expanded DB-IP data exceeds limit'));cb(null,chunk);}});
 const pipe=pipeline(input,gzip,guard);pipe.catch(()=>{});
 try{
  let rows=0;for await(const line of createInterface({input:guard,crlfDelay:Infinity})){if(++rows>20000000)throw Error('Too many source rows');if(line.length>16384)throw Error('Oversized CSV row');c.add(line);}
  await pipe;const result=c.finish();for(const f of [4,6])flush(f);
  if(result.rows<1000||!result.counts[4]||!result.counts[6]||result.places.length<100)throw Error('Database validation failed');
  writeFileSync(join(stage,'manifest.json'),JSON.stringify({version:1,source:'DB-IP Lite',license:'CC BY 4.0',month:m,scope:format==='country'?'country':wanted,format,sourceUrl:source.url,sourceSha256:source.sha,sourceRows:result.rows,counts:result.counts,places:result.places,builtAt:new Date().toISOString()}));
 }finally{input.destroy();gzip.destroy();guard.destroy();for(const f of [4,6])closeSync(files[f]);}
 rmSync(join(stage,'source.gz'),{force:true});
}
async function main(){
 const old=existing();
 if(process.env.DATAKIP_GEO_DOWNLOAD==='false'){console.log('[GeoEngine] Automatic download disabled; existing private data will be packaged if present.');return;}
 if(old?.month===month&&old.scope===wanted){console.log('[GeoEngine] Reusing current database');return;}
 mkdirSync(resolve('data'),{recursive:true});
 for(const format of ['city','country']){
  if(format==='country'&&(old?.format==='city'||process.env.DATAKIP_GEO_SHA256||process.env.DATAKIP_GEO_REQUIRED==='true'))break;
  for(const m of months){
   try{
    rmSync(stage,{recursive:true,force:true});mkdirSync(stage,{recursive:true});
    const source=await download(format,m);await compile(format,m,source);
    rmSync(backup,{recursive:true,force:true});if(existsSync(root))renameSync(root,backup);
    try{renameSync(stage,root);}catch(e){if(existsSync(backup))renameSync(backup,root);throw e;}
    rmSync(backup,{recursive:true,force:true});
    console.log('[GeoEngine] Built '+format+' '+m+' '+(format==='country'?'country':wanted)+' index');return;
   }catch(e){console.warn('[GeoEngine] '+format+' '+m+': '+String(e.message).slice(0,180));rmSync(stage,{recursive:true,force:true});if(process.env.DATAKIP_GEO_SHA256)break;}
  }
 }
 if(old)console.warn('[GeoEngine] Keeping previous verified local database');
 else console.warn('[GeoEngine] No database installed; analytics continue with trusted edge geography or Unknown.');
 if(process.env.DATAKIP_GEO_REQUIRED==='true'&&(!old||old.scope!==wanted))throw Error('Requested GeoEngine database unavailable');
}
await main();
