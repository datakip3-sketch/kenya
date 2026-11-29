// Build-time downloads only. No visitor coordinates are sent to the data providers.
import {readFileSync,writeFileSync,existsSync,renameSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {unzipSync,strFromU8} from 'fflate';
import {build} from 'esbuild';
import {countyForPoint} from '../lib/research-geo.mjs';
const dir=resolve('public'),out=resolve(dir,'datakip-research-geography.json');
const norm=s=>String(s||'').normalize('NFKD').toLowerCase().replace(/county$/i,'').replace(/[^a-z0-9]/g,'');
async function download(url,max=30*1024*1024){const r=await fetch(url,{signal:AbortSignal.timeout(90000)});if(!r.ok||!r.body)throw Error('Dataset HTTP '+r.status);const chunks=[];let n=0;for await(const chunk of r.body){n+=chunk.length;if(n>max)throw Error('Dataset too large');chunks.push(chunk);}return Buffer.concat(chunks);}
async function run(){
 mkdirSync(resolve(dir,'js'),{recursive:true});
 await build({entryPoints:['lib/research-geo-browser.mjs'],outfile:resolve(dir,'js/research-geo.js'),bundle:true,minify:true,platform:'browser',format:'iife',target:'es2020',legalComments:'eof'});
 if(process.env.DATAKIP_RESEARCH_GEO_DOWNLOAD==='false')return;
 const existing=JSON.parse(readFileSync(resolve(dir,'kenya-geography.json'),'utf8'));
 const canonical=new Map(existing.counties.map(n=>[norm(n),n]));
 const meta=JSON.parse(await download('https://www.geoboundaries.org/api/current/gbOpen/KEN/ADM1/'));
 const url=new URL(meta.simplifiedGeometryGeoJSON);
 if(url.protocol!=='https:'||!['github.com','raw.githubusercontent.com','www.geoboundaries.org','geoboundaries.org'].includes(url.hostname))throw Error('Unexpected boundary provider');
 const raw=JSON.parse(await download(url.href));
 const boundaries={type:'FeatureCollection',features:raw.features.map(f=>({type:'Feature',geometry:f.geometry,properties:{county:canonical.get(norm(f.properties.shapeName))}}))};
 if(boundaries.features.length!==47||boundaries.features.some(f=>!f.properties.county)||new Set(boundaries.features.map(f=>f.properties.county)).size!==47)throw Error('Expected 47 matched county boundaries');
 const zipped=await download('https://download.geonames.org/export/dump/KE.zip');
 const entries=unzipSync(new Uint8Array(zipped),{filter:f=>f.name==='KE.txt'&&f.originalSize<80*1024*1024});
 if(!entries['KE.txt'])throw Error('GeoNames Kenya file unavailable');
 const towns=[];
 for(const line of strFromU8(entries['KE.txt']).split('\n')){
  const a=line.split('\t'),name=a[1],lat=Number(a[4]),lon=Number(a[5]),population=Number(a[14]);
  // Coarse analytics: omit small settlements; never label a visitor with a village.
  if(a[6]!=='P'||a[8]!=='KE'||!name||name.length>80||!Number.isFinite(population)||population<10000||!Number.isFinite(lat)||!Number.isFinite(lon))continue;
  const county=countyForPoint([lon,lat],boundaries);if(county)towns.push({name,lat,lon,county});
 }
 if(towns.length<20)throw Error('Too few usable towns');
 const result={version:1,boundaries,towns,attribution:{towns:'GeoNames, CC BY 4.0 — https://www.geonames.org/',boundaries:'geoBoundaries — https://www.geoboundaries.org/',boundarySource:meta.boundarySource,boundaryLicense:meta.boundaryLicense,boundaryId:meta.boundaryID}};
 writeFileSync(out+'.tmp',JSON.stringify(result));renameSync(out+'.tmp',out);
 console.log('[ResearchGeo] Validated 47 counties and '+towns.length+' larger towns');
}
try{await run();}catch(e){console.warn('[ResearchGeo] '+e.message+'; '+(existsSync(out)?'retaining local dataset':'optional location feature unavailable'));if(process.env.DATAKIP_RESEARCH_GEO_REQUIRED==='true')throw e;}
