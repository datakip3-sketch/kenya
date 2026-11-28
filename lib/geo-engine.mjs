import {isIP} from 'node:net';
export const RANGE_WIDTH={4:12,6:36};
export function parseAddress(value){
 const ip=String(value||'').trim();if(ip.includes('%'))return null;
 const family=isIP(ip);if(!family)return null;
 const v4=s=>s.split('.').reduce((n,b)=>(n<<8n)|BigInt(b),0n);
 if(family===4)return {family:4,n:v4(ip)};
 let x=ip.toLowerCase();
 if(x.includes('.')){const i=x.lastIndexOf(':');const n=v4(x.slice(i+1));x=x.slice(0,i+1)+(n>>16n).toString(16)+':'+(n&65535n).toString(16);}
 const halves=x.split('::');const left=halves[0]?halves[0].split(':'):[],right=halves[1]?halves[1].split(':'):[];
 const words=halves.length===2?[...left,...Array(8-left.length-right.length).fill('0'),...right]:left;
 const n=words.reduce((v,w)=>(v<<16n)|BigInt('0x'+w),0n);
 return {family:6,n};
}
export function lookupAddress(value){const p=parseAddress(value);return p?.family===6&&p.n>>32n===65535n?{family:4,n:p.n&0xffffffffn}:p;}
export function isPublicAddress(value){
 const p=lookupAddress(value);if(!p)return false;
 if(p.family===4){const a=Number(p.n>>24n),b=Number(p.n>>16n&255n),c=Number(p.n>>8n&255n);return !(a===0||a===10||a===127||a>=224||a===169&&b===254||a===172&&b>=16&&b<=31||a===192&&(b===168||b===0||b===88&&c===99)||a===100&&b>=64&&b<=127||a===198&&(b===18||b===19||b===51&&c===100)||a===203&&b===0&&c===113);}
 return p.n>>125n===1n && p.n>>96n!==0x20010db8n;
}
function writeNum(view,offset,family,n){if(family===4)view.setUint32(offset,Number(n));else{view.setBigUint64(offset,n>>64n);view.setBigUint64(offset+8,n&0xffffffffffffffffn);}}
function readNum(view,offset,family){return family===4?BigInt(view.getUint32(offset)):(view.getBigUint64(offset)<<64n)|view.getBigUint64(offset+8);}
export function encodeRange(family,start,end,id){
 const a=new Uint8Array(RANGE_WIDTH[family]),v=new DataView(a.buffer),bytes=family===4?4:16;
 writeNum(v,0,family,start);writeNum(v,bytes,family,end);v.setUint32(bytes*2,id);return a;
}
export function createRangeReader({ipv4,ipv6,places}){
 if(!Array.isArray(places)||!places.length)throw Error('GeoEngine place dictionary is missing');
 const buffers={4:ipv4,6:ipv6},views={};for(const f of [4,6]){
  const a=buffers[f];if(!(a instanceof Uint8Array)||a.byteLength%RANGE_WIDTH[f])throw Error('Invalid GeoEngine range index');
  views[f]=new DataView(a.buffer,a.byteOffset,a.byteLength);
 }
 return {lookup(ip){
  const p=lookupAddress(ip);if(!p||!isPublicAddress(ip))return null;
  const f=p.family,v=views[f],width=RANGE_WIDTH[f],bytes=f===4?4:16;
  let low=0,high=v.byteLength/width-1;
  while(low<=high){const mid=Math.floor((low+high)/2),off=mid*width,start=readNum(v,off,f),end=readNum(v,off+bytes,f);
   if(p.n<start)high=mid-1;else if(p.n>end)low=mid+1;else return places[v.getUint32(off+2*bytes)]||null;
  }return null;
 }};
}
export function parseCsvLine(line){
 let fields=[],part='',quoted=false,after=false;
 for(let i=0;i<line.length;i++){const c=line[i];
  if(quoted){if(c==='"'){if(line[i+1]==='"'){part+='"';i++;}else{quoted=false;after=true;}}else part+=c;}
  else if(c===','){fields.push(part);part='';after=false;}
  else if(c==='"'&&!part&&!after)quoted=true;
  else if(after)throw Error('Invalid CSV field');
  else part+=c;
 }if(quoted)throw Error('Unclosed CSV quote');fields.push(part);return fields;
}
export function createCompiler({scope='kenya',format='city',onRange}){
 if(!['kenya','global','country'].includes(scope)||!['city','country'].includes(format))throw Error('Invalid GeoEngine compile mode');
 const places=[],ids=new Map(),pending={},last={},counts={4:0,6:0};let rows=0,finished=false;
 function flush(f){const p=pending[f];if(!p)return;onRange(f,encodeRange(f,p.start,p.end,p.id));counts[f]++;delete pending[f];}
 function add(line){
  if(finished)throw Error('Compiler already finished');if(!line.trim())return;
  const fields=parseCsvLine(line);if(fields.length!==(format==='city'?8:3))throw Error('Unexpected DB-IP CSV field count');
  const a=parseAddress(fields[0]),b=parseAddress(fields[1]);if(!a||!b||a.family!==b.family||a.n>b.n)throw Error('Invalid IP range');
  const f=a.family;if(last[f]!==undefined&&a.n<=last[f])throw Error('Unsorted or overlapping IP ranges');last[f]=b.n;rows++;
  const country=fields[format==='city'?3:2].trim().toUpperCase();if(!/^[A-Z]{2}$/.test(country)||['ZZ','XX'].includes(country))return;
  const detail=format==='city'&&(scope==='global'||scope==='kenya'&&country==='KE');
  const place={country,region:detail?fields[4].slice(0,80):'',city:detail?fields[5].slice(0,80):''};
  const key=JSON.stringify(place);let id=ids.get(key);if(id===undefined){id=places.length;ids.set(key,id);places.push(place);}
  const p=pending[f];if(p&&p.id===id&&p.end+1n===a.n)p.end=b.n;else{flush(f);pending[f]={start:a.n,end:b.n,id};}
 }
 return {add,finish(){if(finished)throw Error('Compiler already finished');finished=true;flush(4);flush(6);return {places,rows,counts};}};
}
