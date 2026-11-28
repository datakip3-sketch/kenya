import {Resolver} from 'node:dns/promises';
import {request} from 'node:https';
import {isIP} from 'node:net';

const TRACKER='https://datakip.co.ke/js/script.js';
const domainPattern=/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
export function publicIPv4(address){
 if(isIP(address)!==4)return false;
 const [a,b,c]=address.split('.').map(Number);
 // Reject private, local, shared, multicast, reserved and special-purpose ranges.
 return !(a===0||a===10||a===127||a>=224||a===169&&b===254||a===172&&b>=16&&b<=31||a===192&&(b===0||b===168||b===88&&c===99)||a===100&&b>=64&&b<=127||a===198&&(b===18||b===19||b===51&&c===100)||a===203&&b===0&&c===113);
}
export function hasTracker(html,id){
 // Do not interpret commented, inert template or escaped markup as a script.
 const active=html.replace(/<!--[\s\S]*?(?:-->|$)/g,'').replace(/<(template|noscript|textarea|title|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'');
 const tags=active.matchAll(/<script\b((?:"[^"]*"|'[^']*'|[^"'<>])*)>[\s\S]*?<\/script\s*>/gi);
 for(const match of tags){
  const attrs=new Map();
  const matches=match[1].matchAll(/(?:^|\s)([^\s=\/"'<>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>]+)))?/g);
  for(const a of matches){const k=a[1].toLowerCase();if(!attrs.has(k))attrs.set(k,a[2]??a[3]??a[4]??'');}
  const src=attrs.get('src');let url;
  try{url=new URL(src?.startsWith('//')?'https:'+src:src);}catch{continue;}
  if(url.origin!=='https://datakip.co.ke'||url.pathname!=='/js/script.js'||url.username||url.password||url.hash)continue;
  if(attrs.get('data-website-id')!==id)continue;
  const type=(attrs.get('type')||'').toLowerCase().trim();
  if(type&&!['text/javascript','application/javascript','module','text/ecmascript','application/ecmascript'].includes(type))continue;
  return true;
 }
 return false;
}
async function fetchHomepage(host){
 const dns=new Resolver({timeout:1800,tries:1});
 const addresses=await dns.resolve4(host);
 if(!addresses.length||addresses.some(ip=>!publicIPv4(ip)))throw Error('Public IPv4 required');
 const ip=addresses[0];
 // Pin the TCP connection to the checked address; TLS still verifies the original hostname.
 return new Promise((resolve,reject)=>{
  let settled=false;let timer;let req;
  function finish(err,value){if(settled)return;settled=true;clearTimeout(timer);if(err)reject(err);else resolve(value);}
  req=request({hostname:host,port:443,path:'/',method:'GET',servername:host,family:4,agent:false,lookup:(_name,options,cb)=>options?.all?cb(null,[{address:ip,family:4}]):cb(null,ip,4),headers:{'User-Agent':'DataKip-Installation-Check/1.0','Accept':'text/html','Accept-Encoding':'identity','Connection':'close'}},res=>{
   // Never follow redirects or download non-HTML content. Try www independently.
   if(res.statusCode!==200||!/^text\/html\b/i.test(String(res.headers['content-type']||''))||!['','identity'].includes(String(res.headers['content-encoding']||'').toLowerCase())){res.destroy();finish(null,null);return;}
   let size=0;const chunks=[];
   res.on('data',chunk=>{size+=chunk.length;if(size>1024*1024){finish(Error('Response exceeds limit'));res.destroy();req.destroy();return;}chunks.push(chunk);});
   res.on('end',()=>finish(null,Buffer.concat(chunks).toString('utf8')));
   res.on('error',err=>finish(err));
  });
  timer=setTimeout(()=>{finish(Error('Check timed out'));req.destroy();},4500);
  req.on('error',err=>finish(err));
  req.end();
 });
}
export async function checkInstallation(domain,id){
 if(!domainPattern.test(domain)||domain.length>253)return {found:false};
 // Apex and www only, no user-provided paths, credentials, ports or redirects.
 const results=await Promise.all([domain,'www.'+domain].map(async host=>{
  try{const html=await fetchHomepage(host);return !!html&&hasTracker(html,id);}catch{return false;}
 }));
 return {found:results.some(Boolean)};
}
